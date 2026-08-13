<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { generateBackupYaml } from '../utils/yamlGenerator';

interface BackupDetail {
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
  kind: string;
  includedNamespaces: string[];
  excludedNamespaces: string[];
  ttl?: string;
  formatVersion?: string;
  version?: number;
  volumeSnapshotLocations: string[];
  snapshotVolumes?: boolean;
  defaultVolumesToFsBackup?: boolean;
}

const route = useRoute();
const router = useRouter();
const backupName = route.params.name as string;

const backup = ref<BackupDetail | null>(null);
const loading = ref(true);
const error = ref('');
const lastUpdated = ref<Date | null>(null);
const deleting = ref(false);
const showDeleteModal = ref(false);
const showYaml = ref(false);
const yamlContent = ref('');
const copyFeedback = ref('');
const expandedSections = ref({
  namespaces: false,
  resources: false,
  advanced: false,
});

const showRestoreModal = ref(false);
const restoreName = ref('');
const logs = ref<Array<{ time: string; level: string; message: string }>>([]);
const loadingLogs = ref(false);
const selectedNamespaces = ref<string[]>([]);
const allNamespaces = ref<string[]>([]);

let pollingTimer: ReturnType<typeof setInterval> | null = null;

const terminalStatuses = [
  'Completed',
  'Failed',
  'PartiallyFailed',
  'Deleting',
];

const isTerminal = computed(() => {
  if (!backup.value) {
    return false;
  }

  return terminalStatuses.includes(backup.value.status);
});

const progressPercentage = computed(() => {
  if (!backup.value) {
    return 0;
  }

  const total = backup.value.totalItems;
  const completed = backup.value.itemsBackedUp;

  if (!total || total <= 0) {
    return backup.value.status === 'Completed' ? 100 : 0;
  }

  return Math.min(
    100,
    Math.round((completed / total) * 100),
  );
});

const isRunning = computed(() => {
  if (!backup.value) {
    return false;
  }

  return !isTerminal.value;
});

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

async function loadBackup(showLoading = false) {
  if (showLoading) {
    loading.value = true;
  }

  error.value = '';

  try {
    const name = encodeURIComponent(
      route.params.name as string,
    );

    const response = await fetch(
      `/api/backups/${name}`,
      {
        cache: 'no-store',
      },
    );

    if (!response.ok) {
      throw new Error(
        `API returned ${response.status}`,
      );
    }

    backup.value = await response.json();
    lastUpdated.value = new Date();

    // Set available namespaces from backup
    if (backup.value.includedNamespaces && backup.value.includedNamespaces.length > 0) {
      allNamespaces.value = backup.value.includedNamespaces;
      selectedNamespaces.value = backup.value.includedNamespaces;
    }

    if (isTerminal.value) {
      stopPolling();
    }
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to load backup';

    stopPolling();
  } finally {
    loading.value = false;
  }
}

async function loadLogs() {
  loadingLogs.value = true;

  try {
    const name = encodeURIComponent(backupName);
    const response = await fetch(`/api/backups/${name}/logs`);

    if (response.ok) {
      const data = await response.json();
      logs.value = Array.isArray(data) ? data : [];
    }
  } catch (err) {
    console.error('Failed to load logs:', err);
  } finally {
    loadingLogs.value = false;
  }
}

async function createRestore() {
  if (!backup.value || !restoreName.value.trim()) {
    return;
  }

  try {
    const restoreData = {
      name: restoreName.value,
      backupName: backup.value.name,
      namespace: 'velero',
      includedNamespaces: selectedNamespaces.value.length > 0 ? selectedNamespaces.value : ['*'],
      restoreVolumes: true,
    };

    const response = await fetch('/api/restores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(restoreData),
    });

    if (!response.ok) {
      throw new Error('Failed to create restore');
    }

    showRestoreModal.value = false;
    restoreName.value = '';
    router.push(`/restores/${encodeURIComponent(restoreName.value)}`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to create restore';
  }
}

function startPolling() {
  stopPolling();

  pollingTimer = setInterval(() => {
    if (isTerminal.value) {
      stopPolling();
      return;
    }

    loadBackup(false);
  }, 3000);
}

function goBack() {
  stopPolling();

  router.push('/dashboard');
}

function openVerification() {
  router.push(`/backups/${encodeURIComponent(backupName)}/verify`);
}

async function viewYaml() {
  try {
    if (!backup.value) return;
    
    yamlContent.value = generateBackupYaml(backup.value);
    showYaml.value = true;
  } catch (err) {
    yamlContent.value = JSON.stringify(backup.value, null, 2);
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
    const filename = backup.value ? `${backup.value.name}.yaml` : 'backup.yaml';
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

async function deleteBackup() {
  if (!backup.value) return;

  deleting.value = true;
  error.value = '';

  try {
    const name = encodeURIComponent(backup.value.name);
    const response = await fetch(`/api/backups/${name}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error('Failed to delete backup');
    }

    showDeleteModal.value = false;
    await router.push('/dashboard');
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to delete backup';
  } finally {
    deleting.value = false;
  }
}

onMounted(async () => {
  await loadBackup(true);
  await loadLogs();

  if (backup.value && !isTerminal.value) {
    startPolling();
  }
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
            Loading backup details...
          </div>

          <div
            v-else-if="error"
            class="error"
          >
            Failed to load backup: {{ error }}
          </div>

          <template v-else-if="backup">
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
                  <h1>{{ backup.name }}</h1>
                  <div class="meta">
                    <span
                      class="status"
                      :class="backup.status.toLowerCase()"
                    >
                      {{ backup.status }}
                    </span>

                    <span
                      v-if="isRunning"
                      class="polling-indicator"
                    >
                      ● Live
                    </span>

                    <span class="created-time">
                      Created {{ formatDate(backup.createdAt) }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="header-right">
                <button
                  class="btn btn-restore"
                  :disabled="loading"
                  @click="showRestoreModal = true"
                >
                  ↩ Restore
                </button>

                <button
                  class="btn btn-primary"
                  :disabled="loading"
                  @click="openVerification"
                >
                  🔍 Verify
                </button>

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
                <span class="stat-label">Items Backed Up</span>
                <strong class="stat-value">
                  {{ backup.itemsBackedUp }}/{{ backup.totalItems }}
                </strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Storage Location</span>
                <strong class="stat-value">{{ backup.storageLocation || '-' }}</strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Format Version</span>
                <strong class="stat-value">{{ backup.formatVersion || '-' }}</strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Velero Version</span>
                <strong class="stat-value">{{ backup.version ?? '-' }}</strong>
              </div>
            </section>

            <!-- Progress Bar -->
            <section
              v-if="isRunning || backup.status === 'Completed'"
              class="progress-section"
            >
              <div class="progress-info">
                <span class="progress-label">Progress</span>
                <strong class="progress-percentage">{{ progressPercentage }}%</strong>
              </div>
              <div class="progress-bar-container">
                <div
                  class="progress-bar"
                  :class="backup.status === 'Completed' ? 'completed' : 'in-progress'"
                  :style="{ width: `${progressPercentage}%` }"
                ></div>
              </div>
              <span class="progress-status">
                {{ isRunning ? 'Backup in progress' : 'Backup completed' }}
              </span>
            </section>

            <!-- Timeline Section -->
            <section class="details-grid">
              <div class="grid-column">
                <div class="grid-section">
                  <h3 class="section-title">Timeline</h3>
                  <div class="info-group">
                    <div class="info-row">
                      <span class="info-label">Created</span>
                      <strong class="info-value">{{ formatDate(backup.createdAt) }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Started</span>
                      <strong class="info-value">{{ formatDate(backup.startedAt) }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Completed</span>
                      <strong class="info-value">{{ formatDate(backup.completedAt) }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Expiration</span>
                      <strong class="info-value">{{ formatDate(backup.expiration) }}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div class="grid-column">
                <div class="grid-section">
                  <h3 class="section-title">Details</h3>
                  <div class="info-group">
                    <div class="info-row">
                      <span class="info-label">Namespace</span>
                      <strong class="info-value">{{ backup.namespace }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">TTL</span>
                      <strong class="info-value">{{ backup.ttl || '-' }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Snapshot Volumes</span>
                      <strong class="info-value">
                        {{ backup.snapshotVolumes ? 'Enabled' : 'Disabled' }}
                      </strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Filesystem Backup</span>
                      <strong class="info-value">
                        {{ backup.defaultVolumesToFsBackup ? 'Enabled' : 'Disabled' }}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- Collapsible Sections -->
            <section
              v-if="backup.includedNamespaces.length > 0 || backup.excludedNamespaces.length > 0"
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
                <div v-if="backup.includedNamespaces.length > 0" class="info-group">
                  <span class="section-subtitle">Included</span>
                  <div class="chip-list">
                    <span
                      v-for="ns in backup.includedNamespaces"
                      :key="ns"
                      class="chip"
                    >
                      {{ ns }}
                    </span>
                  </div>
                </div>

                <div v-if="backup.excludedNamespaces.length > 0" class="info-group">
                  <span class="section-subtitle">Excluded</span>
                  <div class="chip-list">
                    <span
                      v-for="ns in backup.excludedNamespaces"
                      :key="ns"
                      class="chip chip-excluded"
                    >
                      {{ ns }}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section
              v-if="backup.volumeSnapshotLocations.length > 0"
              class="collapsible-section"
            >
              <button
                class="collapsible-header"
                @click="expandedSections.resources = !expandedSections.resources"
              >
                <span class="toggle-arrow" :class="{ expanded: expandedSections.resources }">▶</span>
                <span>Volume Snapshot Locations</span>
              </button>

              <div v-if="expandedSections.resources" class="collapsible-content">
                <div class="chip-list">
                  <span
                    v-for="loc in backup.volumeSnapshotLocations"
                    :key="loc"
                    class="chip"
                  >
                    {{ loc }}
                  </span>
                </div>
              </div>
            </section>

            <!-- Logs Section -->
            <section class="logs-section">
              <h3 class="section-title">Logs</h3>
              <div v-if="loadingLogs" class="state">
                Loading logs...
              </div>

              <div v-else-if="logs.length === 0" class="state">
                No logs available
              </div>

              <div v-else class="logs-table">
                <div class="logs-header">
                  <div class="logs-col-time">TIME</div>
                  <div class="logs-col-level">LEVEL</div>
                  <div class="logs-col-message">MESSAGE</div>
                </div>

                <div
                  v-for="(log, idx) in logs"
                  :key="idx"
                  class="logs-row"
                  :class="`level-${log.level.toLowerCase()}`"
                >
                  <div class="logs-col-time">{{ log.time }}</div>
                  <div class="logs-col-level">
                    <span class="level-badge" :class="`level-${log.level.toLowerCase()}`">
                      {{ log.level }}
                    </span>
                  </div>
                  <div class="logs-col-message">{{ log.message }}</div>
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

    <!-- Restore Modal -->
    <div
      v-if="showRestoreModal"
      class="modal-backdrop"
      @click.self="showRestoreModal = false"
    >
      <div class="modal">
        <div class="modal-header">
          <div>
            <h2>Create Restore from Backup</h2>
            <p>Restore data from {{ backup?.name }}</p>
          </div>

          <button
            type="button"
            class="modal-close"
            @click="showRestoreModal = false"
          >
            ×
          </button>
        </div>

        <div class="modal-content">
          <div class="form-group">
            <label for="restore-name">Restore Name</label>
            <input
              id="restore-name"
              v-model="restoreName"
              type="text"
              placeholder="Enter restore name"
              class="form-input"
            />
          </div>

          <div class="form-group">
            <label>Namespaces to Restore</label>
            <div class="namespace-select">
              <div v-if="allNamespaces.length === 0" class="state-small">
                All namespaces included in backup
              </div>
              <div v-else class="checkbox-list">
                <div v-for="ns in allNamespaces" :key="ns" class="checkbox-item">
                  <input
                    :id="`ns-${ns}`"
                    v-model="selectedNamespaces"
                    type="checkbox"
                    :value="ns"
                  />
                  <label :for="`ns-${ns}`">{{ ns }}</label>
                </div>
              </div>
            </div>
          </div>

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
            @click="showRestoreModal = false"
          >
            Cancel
          </button>

          <button
            type="button"
            class="primary"
            @click="createRestore"
            :disabled="!restoreName.trim()"
          >
            Create Restore
          </button>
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
            <h2>Delete Backup</h2>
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
            Are you sure you want to delete backup
            <strong>{{ backup?.name }}</strong>?
          </p>

          <p class="warning">
            This will permanently remove the backup from the cluster.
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
            @click="deleteBackup"
          >
            {{ deleting ? 'Deleting...' : 'Delete Backup' }}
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

:global([data-theme="dark"]) .details {
  background: #0f172a;
  color: #f1f5f9;
}

:global([data-theme="dark"]) .logs-table {
  background: #1e293b;
  border-color: #334155;
}

:global([data-theme="dark"]) .logs-header {
  background: #334155;
  border-bottom-color: #475569;
  color: #cbd5e1;
}

:global([data-theme="dark"]) .logs-row {
  border-bottom-color: #334155;
  color: #e2e8f0;
}

:global([data-theme="dark"]) .logs-row:hover {
  background: #334155;
}

:global([data-theme="dark"]) .logs-col-time,
:global([data-theme="dark"]) .logs-col-message {
  color: #cbd5e1;
}

:global([data-theme="dark"]) .form-group label {
  color: #f1f5f9;
}

:global([data-theme="dark"]) .form-input {
  background: #1e293b;
  border-color: #334155;
  color: #f1f5f9;
}

:global([data-theme="dark"]) .form-input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
}

:global([data-theme="dark"]) .namespace-select {
  background: #334155;
  border-color: #475569;
}

:global([data-theme="dark"]) .checkbox-item label {
  color: #cbd5e1;
}

:global([data-theme="dark"]) .state-small {
  color: #94a3b8;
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
  padding: 0;
  min-width: 0;
}

.main-content {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem;
  min-width: 0;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip {
  display: inline-block;
  padding: 0.4rem 0.8rem;
  background: #eff6ff;
  color: #2563eb;
  border-radius: 0.375rem;
  font-size: 0.8rem;
  font-weight: 500;
}

.chip-excluded {
  background: #fee2e2;
  color: #991b1b;
}

.yaml-panel {
  width: 50%;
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

.status.completed {
  background: #dcfce7;
  color: #166534;
}

.status.failed,
.status.partiallyfailed {
  background: #fee2e2;
  color: #991b1b;
}

.status.new,
.status.inprogress,
.status.in_progress {
  background: #fef3c7;
  color: #92400e;
}

.polling-indicator {
  color: #2563eb;
  font-size: 0.7rem;
  font-weight: 700;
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

.progress-section {
  background: white;
  border: 1px solid #bfdbfe;
  border-radius: 0.5rem;
  padding: 1rem;
  margin-bottom: 1.5rem;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  font-size: 0.9rem;
}

.progress-label {
  color: #64748b;
}

.progress-percentage {
  color: #1d4ed8;
  font-size: 1.1rem;
}

.progress-bar-container {
  width: 100%;
  height: 8px;
  background: #dbeafe;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 0.5rem;
}

.progress-bar {
  height: 100%;
  background: #2563eb;
  transition: width 0.5s ease;
  border-radius: inherit;
}

.progress-bar.completed {
  background: #16a34a;
}

.progress-status {
  font-size: 0.8rem;
  color: #64748b;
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

/* Logs Section */
.logs-section {
  margin-bottom: 1.5rem;
}

.logs-table {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  overflow: hidden;
}

.logs-header {
  display: grid;
  grid-template-columns: 150px 80px 1fr;
  gap: 1rem;
  padding: 1rem;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-weight: 600;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: #64748b;
}

.logs-row {
  display: grid;
  grid-template-columns: 150px 80px 1fr;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.85rem;
  font-family: 'Monaco', 'Courier New', monospace;
}

.logs-row:last-child {
  border-bottom: none;
}

.logs-row:hover {
  background: #f8fafc;
}

.logs-col-time {
  color: #64748b;
  white-space: nowrap;
}

.logs-col-level {
  display: flex;
  align-items: center;
}

.logs-col-message {
  color: #0f172a;
  word-break: break-all;
  min-width: 0;
}

.level-badge {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
}

.level-badge.level-info {
  background: #dbeafe;
  color: #1e40af;
}

.level-badge.level-warning {
  background: #fef3c7;
  color: #92400e;
}

.level-badge.level-error {
  background: #fee2e2;
  color: #991b1b;
}

.level-info {
  color: #0369a1;
}

.level-warning {
  color: #b45309;
}

.level-error {
  color: #991b1b;
}

/* Form Styles */
.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  font-size: 0.9rem;
  color: #0f172a;
}

.form-input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  font-size: 0.9rem;
  transition: all 0.2s;
}

.form-input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.namespace-select {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  padding: 1rem;
}

.checkbox-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.checkbox-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.checkbox-item input[type="checkbox"] {
  cursor: pointer;
  width: 18px;
  height: 18px;
}

.checkbox-item label {
  margin: 0;
  cursor: pointer;
  font-weight: 400;
}

.primary {
  padding: 0.6rem 1.2rem;
  border-radius: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  border: 0;
  background: #06b6d4;
  color: #ffffff;
}

.primary:hover:not(:disabled) {
  background: #0891b2;
}

.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-restore {
  background: #06b6d4;
  color: white;
}

.btn-restore:hover:not(:disabled) {
  background: #0891b2;
}

.state-small {
  padding: 1rem;
  text-align: center;
  color: #94a3b8;
  font-size: 0.9rem;
}
</style>
