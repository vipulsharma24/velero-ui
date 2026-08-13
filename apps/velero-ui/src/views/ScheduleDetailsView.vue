<script setup lang="ts">
import {
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { generateScheduleYaml } from '../utils/yamlGenerator';

interface ScheduleDetail {
  name: string;
  namespace: string;
  schedule: string;
  paused: boolean;
  createdAt?: string;
  lastBackupName?: string;
  lastBackupTime?: string;
  lastBackupStatus?: string;
  nextBackupTime?: string;
  kind: string;
  template: {
    includedNamespaces: string[];
    excludedNamespaces: string[];
    storageLocation?: string;
    ttl?: string;
    snapshotVolumes?: boolean;
    defaultVolumesToFsBackup?: boolean;
    volumeSnapshotLocations: string[];
  };
}

const route = useRoute();
const router = useRouter();

const schedule = ref<ScheduleDetail | null>(null);
const loading = ref(true);
const error = ref('');
const lastUpdated = ref<Date | null>(null);
const deleting = ref(false);
const showDeleteModal = ref(false);
const showYaml = ref(false);
const yamlContent = ref('');
const copyFeedback = ref('');
const expandedSections = ref({
  template: false,
  namespaces: false,
  lastBackup: false,
});

let pollingTimer: ReturnType<typeof setInterval> | null = null;

function formatDate(value?: string) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString();
}

function formatLastUpdated() {
  if (!lastUpdated.value) {
    return '';
  }

  return lastUpdated.value.toLocaleTimeString();
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
}

async function loadSchedule(showLoading = false) {
  if (showLoading) {
    loading.value = true;
  }

  error.value = '';

  try {
    const name = encodeURIComponent(
      route.params.name as string,
    );

    const response = await fetch(
      `/api/schedules/${name}`,
      {
        cache: 'no-store',
      },
    );

    if (!response.ok) {
      throw new Error(
        `API returned ${response.status}`,
      );
    }

    schedule.value = await response.json();
    lastUpdated.value = new Date();
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to load schedule';

    stopPolling();
  } finally {
    loading.value = false;
  }
}

function startPolling() {
  stopPolling();

  pollingTimer = setInterval(() => {
    loadSchedule(false);
  }, 5000);
}

function goBack() {
  stopPolling();

  router.push('/schedules');
}

async function viewYaml() {
  try {
    if (!schedule.value) return;
    
    yamlContent.value = generateScheduleYaml(schedule.value);
    showYaml.value = true;
  } catch (err) {
    yamlContent.value = JSON.stringify(schedule.value, null, 2);
    showYaml.value = true;
  }
}

async function copyYaml() {
  try {
    await navigator.clipboard.writeText(yamlContent.value);
    copyFeedback.value = '✓ Copied!';
    setTimeout(() => {
      copyFeedback.value = '';
    }, 2000);
  } catch (error) {
    console.error('Failed to copy:', error);
  }
}

function downloadYaml() {
  try {
    const filename = schedule.value ? `${schedule.value.name}.yaml` : 'schedule.yaml';
    const blob = new Blob([yamlContent.value], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Failed to download:', error);
  }
}

async function deleteSchedule() {
  if (!schedule.value) return;

  deleting.value = true;
  error.value = '';

  try {
    const name = encodeURIComponent(schedule.value.name);
    const response = await fetch(`/api/schedules/${name}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error('Failed to delete schedule');
    }

    showDeleteModal.value = false;
    await router.push('/schedules');
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to delete schedule';
  } finally {
    deleting.value = false;
  }
}

onMounted(async () => {
  await loadSchedule(true);
  startPolling();
});

onBeforeUnmount(() => {
  stopPolling();
});
</script>

<template>
  <main class="details" :class="{ 'yaml-visible': showYaml }">
    <div class="details-container">
      <div class="content-wrapper">
        <!-- Main Content -->
        <div class="main-content">
          <div
            v-if="loading"
            class="state"
          >
            Loading schedule details...
          </div>

          <div
            v-else-if="error"
            class="error"
          >
            Failed to load schedule: {{ error }}
          </div>

          <template v-else-if="schedule">
            <!-- Header -->
            <header class="detail-header">
              <div class="header-left">
                <button
                  class="back-button"
                  :disabled="loading"
                  @click="goBack"
                >
                  ← Back
                </button>
                <div class="title-section">
                  <h1>{{ schedule.name }}</h1>
                  <div class="meta">
                    <span
                      class="status"
                      :class="schedule.paused ? 'paused' : 'active'"
                    >
                      {{ schedule.paused ? '⏸ Paused' : '▶ Active' }}
                    </span>

                    <span class="created-time">
                      Created {{ formatDate(schedule.createdAt) }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="header-right">
                <button
                  class="btn btn-primary"
                  :disabled="loading"
                  @click="viewYaml"
                >
                  { } YAML
                </button>

                <button
                  class="btn btn-danger"
                  :disabled="loading"
                  @click="showDeleteModal = true"
                >
                  🗑 Delete
                </button>
              </div>
            </header>

            <!-- Quick Stats Grid -->
            <section class="quick-stats">
              <div class="stat-card">
                <span class="stat-label">Cron Expression</span>
                <strong class="stat-value cron-expr">{{ schedule.schedule }}</strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Created</span>
                <strong class="stat-value">{{ formatDate(schedule.createdAt) }}</strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Next Backup</span>
                <strong class="stat-value">{{ formatDate(schedule.nextBackupTime) }}</strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Last Updated</span>
                <strong class="stat-value">{{ lastUpdated ? formatLastUpdated() : '-' }}</strong>
              </div>
            </section>

            <!-- Details Section -->
            <section class="details-grid">
              <div class="grid-column">
                <div class="grid-section">
                  <h3 class="section-title">Schedule Info</h3>
                  <div class="info-group">
                    <div class="info-row">
                      <span class="info-label">Status</span>
                      <strong class="info-value">
                        {{ schedule.paused ? 'Paused' : 'Active' }}
                      </strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Namespace</span>
                      <strong class="info-value">{{ schedule.namespace }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Kind</span>
                      <strong class="info-value">{{ schedule.kind }}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div class="grid-column">
                <div class="grid-section">
                  <h3 class="section-title">Backup Template</h3>
                  <div class="info-group">
                    <div class="info-row">
                      <span class="info-label">Storage Location</span>
                      <strong class="info-value">{{ schedule.template.storageLocation || '-' }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">TTL</span>
                      <strong class="info-value">{{ schedule.template.ttl || '-' }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Snapshot Volumes</span>
                      <strong class="info-value">
                        {{ schedule.template.snapshotVolumes ? 'Enabled' : 'Disabled' }}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- Last Backup Section -->
            <section
              v-if="schedule.lastBackupName"
              class="collapsible-section"
            >
              <button
                class="collapsible-header"
                @click="expandedSections.lastBackup = !expandedSections.lastBackup"
              >
                <span class="toggle-arrow" :class="{ expanded: expandedSections.lastBackup }">▶</span>
                <span>Last Backup</span>
              </button>

              <div v-if="expandedSections.lastBackup" class="collapsible-content">
                <div class="info-group">
                  <div class="info-row">
                    <span class="info-label">Backup Name</span>
                    <strong class="info-value">{{ schedule.lastBackupName }}</strong>
                  </div>
                  <div class="info-row">
                    <span class="info-label">Status</span>
                    <strong
                      class="info-value"
                      :class="'status-' + (schedule.lastBackupStatus?.toLowerCase() ?? 'unknown')"
                    >
                      {{ schedule.lastBackupStatus || '-' }}
                    </strong>
                  </div>
                  <div class="info-row">
                    <span class="info-label">Time</span>
                    <strong class="info-value">{{ formatDate(schedule.lastBackupTime) }}</strong>
                  </div>
                </div>
              </div>
            </section>

            <!-- Namespaces Section -->
            <section
              v-if="schedule.template.includedNamespaces.length > 0 || schedule.template.excludedNamespaces.length > 0"
              class="collapsible-section"
            >
              <button
                class="collapsible-header"
                @click="expandedSections.namespaces = !expandedSections.namespaces"
              >
                <span class="toggle-arrow" :class="{ expanded: expandedSections.namespaces }">▶</span>
                <span>Namespaces</span>
              </button>

              <div v-if="expandedSections.namespaces" class="collapsible-content">
                <div v-if="schedule.template.includedNamespaces.length > 0" class="info-group">
                  <span class="section-subtitle">Included</span>
                  <div class="chip-list">
                    <span
                      v-for="ns in schedule.template.includedNamespaces"
                      :key="ns"
                      class="chip"
                    >
                      {{ ns }}
                    </span>
                  </div>
                </div>

                <div v-if="schedule.template.excludedNamespaces.length > 0" class="info-group">
                  <span class="section-subtitle">Excluded</span>
                  <div class="chip-list">
                    <span
                      v-for="ns in schedule.template.excludedNamespaces"
                      :key="ns"
                      class="chip chip-excluded"
                    >
                      {{ ns }}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <!-- Advanced Options Section -->
            <section class="collapsible-section">
              <button
                class="collapsible-header"
                @click="expandedSections.template = !expandedSections.template"
              >
                <span class="toggle-arrow" :class="{ expanded: expandedSections.template }">▶</span>
                <span>Advanced Options</span>
              </button>

              <div v-if="expandedSections.template" class="collapsible-content">
                <div class="info-group">
                  <div class="info-row">
                    <span class="info-label">Filesystem Backup</span>
                    <strong class="info-value">
                      {{ schedule.template.defaultVolumesToFsBackup ? 'Enabled' : 'Disabled' }}
                    </strong>
                  </div>
                  <div
                    v-if="schedule.template.volumeSnapshotLocations.length > 0"
                    class="info-row"
                  >
                    <span class="info-label">Volume Snapshot Locations</span>
                    <div class="chip-list">
                      <span
                        v-for="loc in schedule.template.volumeSnapshotLocations"
                        :key="loc"
                        class="chip"
                      >
                        {{ loc }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

          </template>
        </div>

        <!-- YAML Panel -->
        <div v-if="showYaml" class="yaml-panel">
          <div class="yaml-header">
            <h3>YAML</h3>
            <button class="yaml-close" @click="showYaml = false">×</button>
          </div>

          <div class="yaml-toolbar">
            <button
              class="yaml-tool-btn"
              @click="copyYaml"
              :title="copyFeedback || 'Copy YAML'"
            >
              {{ copyFeedback || '📋 Copy' }}
            </button>

            <button
              class="yaml-tool-btn"
              @click="downloadYaml"
              title="Download YAML"
            >
              ⬇ Download
            </button>
          </div>

          <pre class="yaml-code"><code>{{ yamlContent }}</code></pre>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div
      v-if="showDeleteModal"
      class="modal-backdrop"
      @click.self="showDeleteModal = false"
    >
      <div class="modal">
        <div class="modal-header">
          <div>
            <h2>Delete Schedule</h2>
            <p>This action cannot be undone.</p>
          </div>

          <button
            type="button"
            class="modal-close"
            :disabled="deleting"
            @click="showDeleteModal = false"
          >
            ×
          </button>
        </div>

        <div class="modal-content">
          <p>
            Are you sure you want to delete schedule
            <strong>{{ schedule?.name }}</strong>?
          </p>

          <p class="warning">
            This will permanently remove the schedule from the cluster. Future backups
            will not be created.
          </p>

          <div
            v-if="error"
            class="error"
          >
            {{ error }}
          </div>
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="secondary"
            :disabled="deleting"
            @click="showDeleteModal = false"
          >
            Cancel
          </button>

          <button
            type="button"
            class="danger"
            :disabled="deleting"
            @click="deleteSchedule"
          >
            {{ deleting ? 'Deleting...' : 'Delete Schedule' }}
          </button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.details {
  width: 100%;
  height: 100vh;
  display: flex;
  background: #f8fafc;
  color: #0f172a;
  overflow: hidden;
}

.details-container {
  width: 100%;
  height: 100%;
  display: flex;
}

.content-wrapper {
  display: flex;
  width: 100%;
  height: 100%;
}

.main-content {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem;
  min-width: 0;
}

.yaml-panel {
  width: 35%;
  background: #1e293b;
  border-left: 1px solid #334155;
  display: flex;
  flex-direction: column;
  color: #e2e8f0;
  overflow: hidden;
}

.yaml-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border-bottom: 1px solid #334155;
  flex-shrink: 0;
}

.yaml-header h3 {
  margin: 0;
  font-size: 1rem;
}

.yaml-close {
  background: none;
  border: none;
  color: #e2e8f0;
  font-size: 1.5rem;
  cursor: pointer;
  padding: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.yaml-close:hover {
  color: #94a3b8;
}

.yaml-toolbar {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #334155;
  flex-shrink: 0;
}

.yaml-tool-btn {
  padding: 0.4rem 0.8rem;
  border: 1px solid #475569;
  background: transparent;
  color: #e2e8f0;
  border-radius: 4px;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.2s;
}

.yaml-tool-btn:hover {
  background: #334155;
  border-color: #64748b;
}

.yaml-code {
  flex: 1;
  overflow: auto;
  margin: 0;
  padding: 1rem;
  font-size: 11px;
  font-family: 'Monaco', 'Courier New', monospace;
  color: #e2e8f0;
  background: #0f172a;
  white-space: pre-wrap;
  word-wrap: break-word;
  tab-size: 2;
}

.yaml-code code {
  margin: 0;
  padding: 0;
  font-family: inherit;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1.5rem;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e2e8f0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex: 1;
  min-width: 0;
}

.back-button {
  padding: 0.5rem 0.8rem;
  border: 1px solid #e2e8f0;
  background: white;
  color: #0f172a;
  border-radius: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
  white-space: nowrap;
}

.back-button:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.back-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.title-section {
  min-width: 0;
}

.title-section h1 {
  margin: 0;
  font-size: 1.5rem;
  word-break: break-word;
}

.meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.5rem;
  flex-wrap: wrap;
  font-size: 0.85rem;
}

.created-time {
  color: #64748b;
  font-size: 0.8rem;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
  justify-content: flex-end;
}

.eyebrow {
  margin: 0;
  color: #64748b;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.status {
  border-radius: 999px;
  padding: 0.35rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
}

.status.active {
  background: #dcfce7;
  color: #166534;
}

.status.paused {
  background: #f1f5f9;
  color: #64748b;
}

.quick-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.stat-card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
}

.stat-label {
  font-size: 0.8rem;
  color: #64748b;
  margin-bottom: 0.5rem;
}

.stat-value {
  font-size: 1.2rem;
  color: #0f172a;
  word-break: break-word;
}

.stat-value.cron-expr {
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 0.95rem;
  background: #f8fafc;
  padding: 0.5rem;
  border-radius: 0.3rem;
}

.details-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.5rem;
  margin-bottom: 1.5rem;
}

.grid-column {
  display: flex;
  flex-direction: column;
}

.grid-section {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1rem;
}

.section-title {
  margin: 0 0 1rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: #0f172a;
}

.info-group {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.info-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.info-label {
  font-size: 0.8rem;
  color: #64748b;
  font-weight: 500;
}

.info-value {
  font-size: 0.9rem;
  color: #0f172a;
  word-break: break-word;
}

.status-completed {
  color: #166534;
}

.status-failed {
  color: #991b1b;
}

.status-inprogress,
.status-in_progress {
  color: #92400e;
}

.status-unknown {
  color: #64748b;
}

.collapsible-section {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
  overflow: hidden;
}

.collapsible-header {
  width: 100%;
  padding: 1rem;
  border: none;
  background: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-weight: 600;
  font-size: 0.95rem;
  color: #0f172a;
  transition: background 0.2s;
}

.collapsible-header:hover {
  background: #f8fafc;
}

.toggle-arrow {
  display: inline-block;
  transition: transform 0.2s;
}

.toggle-arrow.expanded {
  transform: rotate(90deg);
}

.collapsible-content {
  padding: 0 1rem 1rem;
  border-top: 1px solid #e2e8f0;
}

.section-subtitle {
  display: block;
  font-size: 0.8rem;
  color: #64748b;
  font-weight: 500;
  margin-bottom: 0.5rem;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip {
  display: inline-block;
  padding: 0.4rem 0.8rem;
  background: #e0f2fe;
  color: #0369a1;
  border-radius: 999px;
  font-size: 0.8rem;
}

.chip-excluded {
  background: #fee2e2;
  color: #991b1b;
}

.action-buttons {
  display: flex;
  gap: 0.75rem;
  margin-top: 1.5rem;
  flex-wrap: wrap;
}

.btn {
  padding: 0.6rem 1rem;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background: #2563eb;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.btn-secondary {
  background: white;
  color: #0f172a;
  border: 1px solid #e2e8f0;
}

.btn-secondary:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.btn-danger {
  background: #dc2626;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: #b91c1c;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.state,
.error {
  padding: 2rem;
  text-align: center;
}

.error {
  border-radius: 0.5rem;
  background: #fee2e2;
  color: #991b1b;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: rgba(15, 23, 42, 0.45);
}

.modal {
  width: min(500px, 100%);
  background: #ffffff;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.2);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.1rem;
}

.modal-header p {
  margin: 0.5rem 0 0;
  font-size: 0.85rem;
  color: #64748b;
}

.modal-close {
  padding: 0;
  border: 0;
  background: transparent;
  color: #64748b;
  font-size: 1.75rem;
  line-height: 1;
  cursor: pointer;
}

.modal-content {
  padding: 1.5rem;
}

.modal-content p {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
}

.warning {
  color: #9a3412;
  background: #fef3c7;
  padding: 0.75rem;
  border-radius: 0.4rem;
  font-size: 0.85rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1.25rem 1.5rem;
  border-top: 1px solid #e2e8f0;
}

.secondary,
.danger {
  padding: 0.6rem 1.2rem;
  border-radius: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  border: 0;
}

.secondary {
  background: #ffffff;
  color: #334155;
  border: 1px solid #cbd5e1;
}

.secondary:hover:not(:disabled) {
  background: #f8fafc;
}

.danger {
  background: #dc2626;
  color: #ffffff;
}

.danger:hover:not(:disabled) {
  background: #b91c1c;
}

@media (max-width: 1200px) {
  .details {
    flex-direction: column;
  }

  .yaml-panel {
    width: 100%;
    height: 40%;
    border-left: none;
    border-top: 1px solid #334155;
  }

  .main-content {
    height: 60%;
  }

  .details-grid {
    grid-template-columns: 1fr;
  }

  .quick-stats {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .main-content {
    padding: 1rem;
  }

  .detail-header {
    flex-direction: column;
    align-items: stretch;
  }

  .header-left {
    flex-direction: column;
    align-items: flex-start;
  }

  .header-right {
    justify-content: flex-start;
    width: 100%;
  }

  .quick-stats {
    grid-template-columns: 1fr;
  }

  .btn {
    flex: 1;
    min-width: 0;
  }
}
</style>
