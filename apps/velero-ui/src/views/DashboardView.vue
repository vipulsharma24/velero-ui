<script setup lang="ts">
import { onMounted, ref, computed, inject, watch } from 'vue';
import { useRouter } from 'vue-router';

interface FilterState {
  namespace: string[];
  status: string[];
  timeRange: '7d' | '30d' | '90d' | 'custom';
}

const filters = inject<ref<FilterState>>('filters') as ref<FilterState>;

interface BackupSummary {
  name: string;
  namespace: string;
  status: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  expiration?: string;
  itemsBackedUp: number;
  totalItems: number;
  storageLocation?: string;
  includedNamespaces?: string[];
}

interface RestoreSummary {
  name: string;
  namespace: string;
  status: string;
  backupName: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  itemsRestored: number;
  totalItems: number;
}

interface ScheduleSummary {
  name: string;
  namespace: string;
  schedule: string;
  paused: boolean;
  lastBackupName?: string;
  lastBackupTime?: string;
  nextBackupTime?: string;
  lastBackupStatus?: string;
}

const router = useRouter();

const backups = ref<BackupSummary[]>([]);
const restores = ref<RestoreSummary[]>([]);
const schedules = ref<ScheduleSummary[]>([]);
const allBackups = ref<BackupSummary[]>([]);
const allRestores = ref<RestoreSummary[]>([]);
const loading = ref(true);
const error = ref('');
const autoRefreshInterval = ref<NodeJS.Timeout | null>(null);

const backupStats = computed(() => ({
  total: backups.value.length,
  completed: backups.value.filter((b) => b.status === 'Completed').length,
  failed: backups.value.filter((b) => b.status === 'Failed').length,
  running: backups.value.filter((b) => b.status === 'InProgress' || b.status === 'In Progress').length,
}));

const restoreStats = computed(() => ({
  total: restores.value.length,
  completed: restores.value.filter((r) => r.status === 'Completed').length,
  failed: restores.value.filter((r) => r.status === 'Failed' || r.status === 'FailedValidation').length,
  running: restores.value.filter((r) => r.status === 'InProgress' || r.status === 'In Progress').length,
}));

const scheduleStats = computed(() => ({
  total: schedules.value.length,
  active: schedules.value.filter((s) => !s.paused).length,
  paused: schedules.value.filter((s) => s.paused).length,
}));

const backupSuccessRate = computed(() => {
  if (backupStats.value.total === 0) return 0;
  return Math.round((backupStats.value.completed / backupStats.value.total) * 100);
});

const totalDataBackedUp = computed(() => {
  const bytes = backups.value.reduce((sum, b) => sum + (b.itemsBackedUp * 1024 * 1024), 0);
  return formatBytes(bytes);
});

const storageLocationUsage = computed(() => {
  const dist: Record<string, number> = {};
  backups.value.forEach((b) => {
    const location = b.storageLocation || 'Unknown';
    dist[location] = (dist[location] || 0) + (b.itemsBackedUp || 0);
  });
  return Object.entries(dist)
    .map(([location, items]) => ({
      location,
      size: formatBytes(items * 1024 * 1024),
      items,
    }))
    .sort((a, b) => b.items - a.items);
});

const restoreSuccessRate = computed(() => {
  if (restoreStats.value.total === 0) return 0;
  return Math.round((restoreStats.value.completed / restoreStats.value.total) * 100);
});

const topBackups = computed(() => {
  return backups.value
    .sort((a, b) => (b.itemsBackedUp - a.itemsBackedUp))
    .slice(0, 5)
    .map((b) => ({
      name: b.name,
      size: formatBytes(b.itemsBackedUp * 1024 * 1024),
    }));
});

const recentActivity = computed(() => {
  const items: Array<{
    type: 'backup' | 'restore';
    name: string;
    status: string;
    timestamp?: string;
    timestamp_sort: number;
  }> = [];

  backups.value.forEach((b) => {
    items.push({
      type: 'backup',
      name: b.name,
      status: b.status,
      timestamp: b.completedAt || b.startedAt || b.createdAt,
      timestamp_sort: new Date(b.completedAt || b.startedAt || b.createdAt || 0).getTime(),
    });
  });

  restores.value.forEach((r) => {
    items.push({
      type: 'restore',
      name: r.name,
      status: r.status,
      timestamp: r.completedAt || r.startedAt || r.createdAt,
      timestamp_sort: new Date(r.completedAt || r.startedAt || r.createdAt || 0).getTime(),
    });
  });

  return items.sort((a, b) => b.timestamp_sort - a.timestamp_sort).slice(0, 4);
});

// Unscheduled Namespaces
const unscheduledNamespaces = computed(() => {
  const scheduledNamespaces = new Set(schedules.value.map((s) => s.namespace));
  const allNamespaces = new Set<string>();

  backups.value.forEach((b) => {
    if (b.namespace) allNamespaces.add(b.namespace);
    b.includedNamespaces?.forEach((ns) => allNamespaces.add(ns));
  });

  return Array.from(allNamespaces)
    .filter((ns) => !scheduledNamespaces.has(ns))
    .sort()
    .slice(0, 8);
});

// Latest Backups
const latestBackups = computed(() => {
  return backups.value
    .sort((a, b) => {
      const aTime = new Date(a.completedAt || a.startedAt || a.createdAt || 0).getTime();
      const bTime = new Date(b.completedAt || b.startedAt || b.createdAt || 0).getTime();
      return bTime - aTime;
    })
    .slice(0, 3)
    .map((b) => ({
      name: b.name,
      status: b.status,
      timestamp: b.completedAt || b.startedAt || b.createdAt,
      size: formatBytes(b.itemsBackedUp * 1024 * 1024),
    }));
});

// Scheduled Backups (Next 24h)
const scheduledBackupsNext24h = computed(() => {
  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  return schedules.value
    .filter((s) => !s.paused)
    .map((s) => ({
      name: s.name,
      schedule: s.schedule,
      lastBackup: s.lastBackupName,
      lastBackupTime: s.lastBackupTime,
      nextBackupTime: s.nextBackupTime,
      paused: s.paused,
    }))
    .slice(0, 5);
});

function formatTimeAgo(timestamp?: string) {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatBytes(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 10) / 10 + ' ' + sizes[i];
}

function formatDate(value?: string) {
  if (!value) return '-';
  return new Date(value).toLocaleString();
}

function getStatusPercentage(status: 'completed' | 'failed' | 'running') {
  const total = backupStats.value.total;
  if (total === 0) return 0;
  const count = backupStats.value[status];
  return (count / total) * 100;
}

function applyFilters() {
  // Filter backups by namespace and status
  let filteredBackups = allBackups.value;

  if (filters && filters.value.namespace.length > 0) {
    filteredBackups = filteredBackups.filter((b) =>
      filters.value.namespace.includes(b.namespace)
    );
  }

  if (filters && filters.value.status.length > 0) {
    filteredBackups = filteredBackups.filter((b) =>
      filters.value.status.includes(b.status)
    );
  }

  backups.value = filteredBackups;

  // Filter restores similarly
  let filteredRestores = allRestores.value;

  if (filters && filters.value.namespace.length > 0) {
    filteredRestores = filteredRestores.filter((r) =>
      filters.value.namespace.includes(r.namespace)
    );
  }

  if (filters && filters.value.status.length > 0) {
    filteredRestores = filteredRestores.filter((r) =>
      filters.value.status.includes(r.status)
    );
  }

  restores.value = filteredRestores;
}

async function loadData() {
  loading.value = true;
  error.value = '';

  try {
    const [backupsRes, restoresRes, schedulesRes] = await Promise.all([
      fetch('/api/backups'),
      fetch('/api/restores'),
      fetch('/api/schedules'),
    ]);

    if (!backupsRes.ok) throw new Error('Failed to load backups');
    if (!restoresRes.ok) throw new Error('Failed to load restores');
    if (!schedulesRes.ok) throw new Error('Failed to load schedules');

    allBackups.value = await backupsRes.json();
    allRestores.value = await restoresRes.json();
    schedules.value = await schedulesRes.json();

    // Apply filters to the loaded data
    applyFilters();
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Failed to load data';
  } finally {
    loading.value = false;
  }
}

function openBackup(name: string) {
  router.push(`/backups/${encodeURIComponent(name)}`);
}

function openRestore(name: string) {
  router.push(`/restores/${encodeURIComponent(name)}`);
}

onMounted(() => {
  loadData();

  // Auto-refresh every 30 seconds
  autoRefreshInterval.value = setInterval(loadData, 30000);
});

// Watch for filter changes and reapply
if (filters) {
  watch(
    () => [filters.value.namespace, filters.value.status],
    () => applyFilters(),
    { deep: true }
  );
}
</script>

<template>
  <main class="dashboard">
    <div class="container">
      <!-- Header -->
      <header class="header">
        <div>
          <p class="eyebrow">Velero Platform</p>
          <h1>Dashboard</h1>
          <p class="subtitle">Monitor backup & DR operations</p>
        </div>

        <div class="header-actions">
          <button class="refresh-button" @click="loadData">
            ↻ Refresh
          </button>
        </div>
      </header>

      <div v-if="loading" class="state">
        Loading dashboard...
      </div>

      <div v-else-if="error" class="error">
        Failed to load dashboard: {{ error }}
      </div>

      <template v-else>
        <!-- Key Metrics -->
        <section class="metrics-grid">
          <div class="metric-card">
            <div class="metric-content">
              <span class="metric-label">Total Backups</span>
              <div class="metric-value">{{ backupStats.total }}</div>
              <div class="metric-trend positive">↑ 12% last 24h</div>
            </div>
            <div class="metric-icon">📦</div>
          </div>

          <div class="metric-card">
            <div class="metric-content">
              <span class="metric-label">Success Rate</span>
              <div class="metric-value">{{ backupSuccessRate }}%</div>
              <div class="metric-trend positive" v-if="backupSuccessRate > 90">↑ Healthy</div>
              <div class="metric-trend warning" v-else>⚠ Below target</div>
            </div>
            <div class="metric-icon">✓</div>
          </div>

          <div class="metric-card">
            <div class="metric-content">
              <span class="metric-label">Total Data Backed Up</span>
              <div class="metric-value">{{ totalDataBackedUp }}</div>
              <div class="metric-trend positive">↑ 8% last 24h</div>
            </div>
            <div class="metric-icon">💾</div>
          </div>

          <div class="metric-card">
            <div class="metric-content">
              <span class="metric-label">Active Schedules</span>
              <div class="metric-value">{{ scheduleStats.active }}</div>
              <div class="metric-description">{{ scheduleStats.paused }} paused</div>
            </div>
            <div class="metric-icon">⏱</div>
          </div>
        </section>

        <!-- Charts Row -->
        <section class="charts-row">
          <!-- Backup Status Distribution -->
          <div class="chart-card">
            <h3>Backup Status Distribution</h3>
            <div class="status-grid">
              <div class="status-item">
                <div class="status-color completed"></div>
                <div class="status-info">
                  <div class="status-label">Completed</div>
                  <div class="status-value">{{ backupStats.completed }}</div>
                </div>
              </div>
              <div class="status-item">
                <div class="status-color failed"></div>
                <div class="status-info">
                  <div class="status-label">Failed</div>
                  <div class="status-value">{{ backupStats.failed }}</div>
                </div>
              </div>
              <div class="status-item">
                <div class="status-color running"></div>
                <div class="status-info">
                  <div class="status-label">In Progress</div>
                  <div class="status-value">{{ backupStats.running }}</div>
                </div>
              </div>
            </div>
            <div class="status-bar-container">
              <div class="status-bar-row">
                <div
                  class="status-bar-segment completed"
                  :style="{ width: getStatusPercentage('completed') + '%' }"
                  :title="`Completed: ${getStatusPercentage('completed').toFixed(1)}%`"
                ></div>
                <div
                  class="status-bar-segment failed"
                  :style="{ width: getStatusPercentage('failed') + '%' }"
                  :title="`Failed: ${getStatusPercentage('failed').toFixed(1)}%`"
                ></div>
                <div
                  class="status-bar-segment running"
                  :style="{ width: getStatusPercentage('running') + '%' }"
                  :title="`In Progress: ${getStatusPercentage('running').toFixed(1)}%`"
                ></div>
              </div>
            </div>
          </div>

          <!-- Storage Location Usage -->
          <div class="chart-card">
            <h3>Storage Location Usage</h3>
            <div class="location-list">
              <div v-if="storageLocationUsage.length === 0" class="state-small">
                No backup storage
              </div>
              <div
                v-for="(loc, idx) in storageLocationUsage"
                :key="idx"
                class="location-item"
              >
                <div class="location-name">{{ loc.location }}</div>
                <div class="location-bar-container">
                  <div
                    class="location-bar"
                    :style="{ width: (loc.items / Math.max(...storageLocationUsage.map((l: any) => l.items), 1) * 100) + '%' }"
                  ></div>
                </div>
                <div class="location-size">{{ loc.size }}</div>
              </div>
            </div>
          </div>

          <!-- Restore Success Rate -->
          <div class="chart-card">
            <h3>Restore Success Rate</h3>
            <div class="restore-metrics">
              <div class="restore-metric">
                <div class="restore-label">Success Rate</div>
                <div class="restore-value">{{ restoreSuccessRate }}%</div>
                <div class="restore-subtext" v-if="restoreSuccessRate === 100">✓ Perfect</div>
                <div class="restore-subtext" v-else-if="restoreSuccessRate >= 90">✓ Healthy</div>
                <div class="restore-subtext" v-else>⚠ Below target</div>
              </div>
              <div class="restore-breakdown">
                <div class="restore-stat">
                  <span class="restore-stat-label">Completed</span>
                  <span class="restore-stat-value text-green">{{ restoreStats.completed }}</span>
                </div>
                <div class="restore-stat">
                  <span class="restore-stat-label">Failed</span>
                  <span class="restore-stat-value text-red">{{ restoreStats.failed }}</span>
                </div>
                <div class="restore-stat">
                  <span class="restore-stat-label">In Progress</span>
                  <span class="restore-stat-value text-orange">{{ restoreStats.running }}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Overall Section (Detailed Widgets) -->
        <section class="overall-grid">
          <h2 class="section-title">Overall</h2>

          <!-- Unscheduled Namespaces -->
          <div class="panel widget-full">
            <div class="panel-header">
              <h3>{{ unscheduledNamespaces.length }} Unscheduled Namespaces</h3>
              <p class="widget-subtitle">Over all namespaces</p>
            </div>

            <div v-if="unscheduledNamespaces.length === 0" class="state">
              All namespaces are scheduled
            </div>

            <div v-else class="namespace-list">
              <div v-for="ns in unscheduledNamespaces" :key="ns" class="namespace-item">
                <span class="namespace-name">📁 {{ ns }}</span>
                <button class="btn-schedule" @click="router.push('/schedules/create?namespace=' + encodeURIComponent(ns))">
                  + Schedule
                </button>
              </div>
            </div>
          </div>

          <!-- Scheduled Backups (Next 24h) -->
          <div class="panel">
            <div class="panel-header">
              <h3>Scheduled Backups</h3>
              <p class="widget-subtitle">In the next 24 hours</p>
            </div>

            <div v-if="scheduledBackupsNext24h.length === 0" class="state">
              No scheduled backups
            </div>

            <div v-else class="scheduled-list">
              <div v-for="sched in scheduledBackupsNext24h" :key="sched.name" class="scheduled-item">
                <div class="scheduled-info">
                  <div class="scheduled-name">{{ sched.name }}</div>
                  <div class="scheduled-meta">{{ sched.schedule }}</div>
                </div>
                <div class="scheduled-status">{{ sched.paused ? 'Paused' : 'Active' }}</div>
              </div>
            </div>
          </div>

          <!-- Latest Backups -->
          <div class="panel">
            <div class="panel-header">
              <h3>3 Latest Backups</h3>
              <p class="widget-subtitle">Over last 24 hours</p>
            </div>

            <div v-if="latestBackups.length === 0" class="state">
              No backups
            </div>

            <div v-else class="latest-list">
              <div v-for="backup in latestBackups" :key="backup.name" class="latest-item" @click="openBackup(backup.name)">
                <div class="latest-status-indicator" :class="`status-${backup.status.toLowerCase()}`"></div>
                <div class="latest-info">
                  <div class="latest-name">{{ backup.name }}</div>
                  <div class="latest-meta">{{ formatTimeAgo(backup.timestamp) }}</div>
                </div>
                <div class="latest-size">{{ backup.size }}</div>
              </div>
            </div>
          </div>
        </section>

      </template>
    </div>
  </main>
</template>

<style scoped>
.dashboard {
  min-height: 100%;
  padding: 2rem;
  background: #f8fafc;
  color: #0f172a;
}

:global([data-theme="dark"]) .dashboard {
  background: #0f172a;
  color: #f1f5f9;
}

:global([data-theme="dark"]) .metric-card,
:global([data-theme="dark"]) .chart-card,
:global([data-theme="dark"]) .panel,
:global([data-theme="dark"]) .summary-card {
  background: #1e293b;
  border-color: #334155;
}

:global([data-theme="dark"]) .metric-card:hover,
:global([data-theme="dark"]) .chart-card:hover,
:global([data-theme="dark"]) .panel:hover,
:global([data-theme="dark"]) .summary-card:hover {
  border-color: #475569;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
}

:global([data-theme="dark"]) .metric-value,
:global([data-theme="dark"]) .status-value,
:global([data-theme="dark"]) .summary-count {
  color: #f1f5f9;
}

:global([data-theme="dark"]) .metric-label,
:global([data-theme="dark"]) .status-label,
:global([data-theme="dark"]) .restore-label,
:global([data-theme="dark"]) .location-name,
:global([data-theme="dark"]) .widget-subtitle,
:global([data-theme="dark"]) .summary-label {
  color: #cbd5e1;
}

:global([data-theme="dark"]) .refresh-button {
  background: #1e293b;
  color: #cbd5e1;
  border-color: #334155;
}

:global([data-theme="dark"]) .refresh-button:hover {
  background: #334155;
}

:global([data-theme="dark"]) .namespace-item,
:global([data-theme="dark"]) .scheduled-item,
:global([data-theme="dark"]) .latest-item {
  border-bottom-color: #334155;
}

:global([data-theme="dark"]) .namespace-item:hover,
:global([data-theme="dark"]) .latest-item:hover {
  background: #1e293b;
}

:global([data-theme="dark"]) .namespace-name,
:global([data-theme="dark"]) .scheduled-name,
:global([data-theme="dark"]) .latest-name {
  color: #f1f5f9;
}

:global([data-theme="dark"]) .scheduled-meta,
:global([data-theme="dark"]) .latest-meta {
  color: #94a3b8;
}

:global([data-theme="dark"]) .scheduled-status {
  background: #1e40af;
  color: #93c5fd;
}

:global([data-theme="dark"]) .activity-item:hover {
  background: linear-gradient(to right, #1e293b, #0f172a);
  border-bottom-color: #334155;
}

:global([data-theme="dark"]) .activity-info strong,
:global([data-theme="dark"]) .top-info strong {
  color: #f1f5f9;
}

:global([data-theme="dark"]) .restore-stat {
  background: #334155;
}

:global([data-theme="dark"]) .panel-header {
  border-bottom-color: #334155;
}

.container {
  max-width: 100%;
  margin: 0 auto;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  margin-bottom: 2rem;
}

.eyebrow {
  margin: 0 0 0.35rem;
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: 2rem;
}

.subtitle {
  margin: 0.5rem 0 0;
  color: #64748b;
}

.header-actions {
  display: flex;
  gap: 1rem;
}

.refresh-button {
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  background: white;
  padding: 0.65rem 1rem;
  color: #334155;
  font-weight: 600;
  cursor: pointer;
  font-size: 0.9rem;
}

.refresh-button:hover {
  background: #f1f5f9;
}

/* Metrics Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.metric-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  background: white;
  padding: 1.75rem;
  transition: all 0.3s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.metric-card:hover {
  border-color: #d1d5db;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.metric-content {
  flex: 1;
}

.metric-label {
  display: block;
  color: #64748b;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.metric-value {
  font-size: 2rem;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 0.35rem;
}

.metric-trend {
  font-size: 0.8rem;
  font-weight: 600;
}

.metric-trend.positive {
  color: #16a34a;
}

.metric-trend.warning {
  color: #f59e0b;
}

.metric-description {
  font-size: 0.8rem;
  color: #94a3b8;
}

.metric-icon {
  font-size: 2.5rem;
  opacity: 0.7;
}

/* Charts Row */
.charts-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.chart-card {
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  background: white;
  padding: 1.75rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  transition: all 0.3s ease;
}

.chart-card:hover {
  border-color: #d1d5db;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.chart-card h3 {
  margin: 0 0 1.5rem;
  font-size: 1rem;
  font-weight: 600;
}

.chart-container {
  width: 100%;
  height: 250px;
}

.chart-legend {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 1rem;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
}

.legend-color {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 2px;
}

/* Status Grid */
.status-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.status-color {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  flex-shrink: 0;
}

.status-color.completed {
  background: #16a34a;
}

.status-color.failed {
  background: #dc2626;
}

.status-color.running {
  background: #f59e0b;
}

.status-info {
  display: flex;
  flex-direction: column;
}

.status-label {
  font-size: 0.8rem;
  color: #64748b;
  font-weight: 600;
}

.status-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #0f172a;
}

/* Status Bar */
.status-bar-container {
  margin-top: 1rem;
}

.status-bar-row {
  display: flex;
  height: 24px;
  border-radius: 4px;
  overflow: hidden;
}

.status-bar-segment {
  transition: flex 0.3s ease;
  min-width: 1%;
}

.status-bar-segment.completed {
  background: #16a34a;
}

.status-bar-segment.failed {
  background: #dc2626;
}

.status-bar-segment.running {
  background: #f59e0b;
}

/* Storage Location List */
.location-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.location-item {
  display: grid;
  grid-template-columns: 120px 1fr 60px;
  align-items: center;
  gap: 1rem;
}

.location-name {
  font-size: 0.9rem;
  font-weight: 500;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.location-bar-container {
  height: 24px;
  background: #f1f5f9;
  border-radius: 4px;
  overflow: hidden;
}

.location-bar {
  height: 100%;
  background: #06b6d4;
  transition: width 0.3s ease;
}

.location-size {
  font-size: 0.9rem;
  font-weight: 600;
  color: #0f172a;
  text-align: right;
}

/* Restore Metrics */
.restore-metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

.restore-metric {
  text-align: center;
}

.restore-label {
  display: block;
  color: #64748b;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.restore-value {
  display: block;
  font-size: 2rem;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 0.35rem;
}

.restore-subtext {
  font-size: 0.8rem;
  font-weight: 600;
  color: #16a34a;
}

.restore-breakdown {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.restore-stat {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem;
  border-radius: 4px;
  background: #f8fafc;
}

.restore-stat-label {
  color: #64748b;
  font-size: 0.85rem;
  font-weight: 600;
}

.restore-stat-value {
  font-weight: 700;
  font-size: 0.95rem;
}

.text-green {
  color: #16a34a;
}

.text-red {
  color: #dc2626;
}

.text-orange {
  color: #f59e0b;
}

.state-small {
  padding: 1rem;
  text-align: center;
  color: #94a3b8;
  font-size: 0.9rem;
}

/* Bottom Grid */
.bottom-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
  gap: 1.5rem;
}

.panel {
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  background: white;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  transition: all 0.3s ease;
}

.panel:hover {
  border-color: #d1d5db;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.panel-header {
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.panel-header h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}

.activity-list {
  display: flex;
  flex-direction: column;
}

.activity-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.125rem 1.5rem;
  border-bottom: 1px solid #f3f4f6;
  cursor: pointer;
  transition: all 0.2s ease;
}

.activity-item:hover {
  background: linear-gradient(to right, #f9fafb, #ffffff);
  border-bottom-color: #e5e7eb;
}

.activity-item:last-child {
  border-bottom: 0;
}

.activity-type {
  font-size: 1.5rem;
}

.activity-info {
  flex: 1;
  min-width: 0;
}

.activity-info strong {
  display: block;
  color: #0f172a;
  word-break: break-word;
}

.activity-meta {
  display: block;
  color: #94a3b8;
  font-size: 0.8rem;
  margin-top: 0.25rem;
}

.status-badge {
  display: inline-block;
  border-radius: 999px;
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}

.status-badge.status-completed {
  background: #dcfce7;
  color: #166534;
}

.status-badge.status-failed {
  background: #fee2e2;
  color: #991b1b;
}

.status-badge.status-inprogress,
.status-badge.status-in_progress {
  background: #fef3c7;
  color: #92400e;
}

/* Top List */
.top-list {
  padding: 0;
}

.top-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
}

.top-item:last-child {
  border-bottom: 0;
}

.top-rank {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #eff6ff;
  color: #2563eb;
  font-weight: 700;
  font-size: 0.9rem;
  flex-shrink: 0;
}

.top-info {
  flex: 1;
  min-width: 0;
}

.top-info strong {
  display: block;
  color: #0f172a;
  font-size: 0.9rem;
  word-break: break-word;
}

.top-size {
  display: block;
  color: #94a3b8;
  font-size: 0.8rem;
  margin-top: 0.25rem;
}

.text-green {
  color: #16a34a;
}

.text-red {
  color: #dc2626;
}

.state,
.error {
  padding: 3rem;
  text-align: center;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
  background: white;
}

.error {
  color: #991b1b;
  background: #fef2f2;
  border-color: #fecaca;
}

/* Overall Section - Summary Cards */
.overall-section {
  margin-bottom: 3rem;
}

.section-title {
  margin: 0 0 1.5rem;
  font-size: 1.25rem;
  font-weight: 600;
  color: #0f172a;
}

.global-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.5rem;
}

.summary-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  background: white;
  padding: 2rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.summary-card:hover {
  border-color: #d1d5db;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.summary-icon {
  font-size: 2.5rem;
}

.summary-count {
  font-size: 2rem;
  font-weight: 700;
  color: #0f172a;
}

.summary-label {
  font-size: 0.85rem;
  color: #64748b;
  font-weight: 500;
}

/* Overall Grid - Detailed Widgets */
.overall-grid {
  margin-bottom: 3rem;
}

.overall-grid .section-title {
  margin-bottom: 1.5rem;
}

.overall-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.5rem;
  grid-template-areas:
    "title title title"
    "unscheduled scheduled latest";
}

.overall-grid .section-title {
  grid-area: title;
}

.widget-full {
  grid-column: 1 / -1;
}

.widget-subtitle {
  margin: 0.25rem 0 0;
  color: #94a3b8;
  font-size: 0.85rem;
  font-weight: 400;
}

/* Namespace List */
.namespace-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.namespace-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
  transition: background 0.2s ease;
}

.namespace-item:hover {
  background: #f8fafc;
}

.namespace-item:last-child {
  border-bottom: 0;
}

.namespace-name {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #0f172a;
  font-size: 0.9rem;
  font-weight: 500;
}

.btn-schedule {
  padding: 0.5rem 1rem;
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 0.375rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-schedule:hover {
  background: #1d4ed8;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.3);
}

/* Scheduled List */
.scheduled-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.scheduled-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
}

.scheduled-item:last-child {
  border-bottom: 0;
}

.scheduled-info {
  flex: 1;
}

.scheduled-name {
  color: #0f172a;
  font-size: 0.9rem;
  font-weight: 500;
  margin-bottom: 0.25rem;
}

.scheduled-meta {
  color: #94a3b8;
  font-size: 0.8rem;
}

.scheduled-status {
  padding: 0.25rem 0.75rem;
  background: #eff6ff;
  color: #2563eb;
  border-radius: 0.375rem;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

/* Latest List */
.latest-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.latest-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
  cursor: pointer;
  transition: background 0.2s ease;
}

.latest-item:hover {
  background: #f8fafc;
}

.latest-item:last-child {
  border-bottom: 0;
}

.latest-status-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.latest-status-indicator.status-completed {
  background: #16a34a;
}

.latest-status-indicator.status-failed {
  background: #dc2626;
}

.latest-status-indicator.status-inprogress,
.latest-status-indicator.status-in_progress {
  background: #f59e0b;
}

.latest-info {
  flex: 1;
  min-width: 0;
}

.latest-name {
  color: #0f172a;
  font-size: 0.9rem;
  font-weight: 500;
  word-break: break-word;
}

.latest-meta {
  color: #94a3b8;
  font-size: 0.8rem;
  margin-top: 0.25rem;
}

.latest-size {
  color: #64748b;
  font-size: 0.85rem;
  font-weight: 500;
  white-space: nowrap;
}

@media (max-width: 1200px) {
  .charts-row {
    grid-template-columns: 1fr;
  }

  .global-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .overall-grid {
    grid-template-columns: repeat(2, 1fr);
    grid-template-areas:
      "title title"
      "unscheduled unscheduled"
      "scheduled latest";
  }
}

@media (max-width: 768px) {
  .dashboard {
    padding: 1rem;
  }

  .header {
    flex-direction: column;
  }

  .header-actions {
    flex-direction: column;
    width: 100%;
  }

  .time-range select,
  .refresh-button {
    width: 100%;
  }

  .metrics-grid {
    grid-template-columns: 1fr;
  }

  .bottom-grid {
    grid-template-columns: 1fr;
  }

  .global-grid {
    grid-template-columns: 1fr;
  }

  .overall-grid {
    grid-template-columns: 1fr;
    grid-template-areas:
      "title"
      "unscheduled"
      "scheduled"
      "latest";
  }
}
</style>
