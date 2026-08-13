<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { generateRestoreYaml } from '../utils/yamlGenerator';

interface RestoreDetail {
  name: string;
  namespace: string;
  status: string;
  backupName: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  itemsRestored: number;
  totalItems: number;
  kind: string;
  namespaceMapping: Record<string, string>;
  includedNamespaces: string[];
  excludedNamespaces: string[];
  includedResources: string[];
  excludedResources: string[];
  warnings: number;
  errors: number;
}

const route = useRoute();
const router = useRouter();

const restore = ref<RestoreDetail | null>(null);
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
  mapping: false,
});

let pollingTimer: ReturnType<typeof setInterval> | null = null;

const terminalStatuses = [
  'Completed',
  'Failed',
  'PartiallyFailed',
  'FailedValidation',
];

const isTerminal = computed(() => {
  if (!restore.value) {
    return false;
  }

  return terminalStatuses.includes(restore.value.status);
});

const progressPercentage = computed(() => {
  if (!restore.value) {
    return 0;
  }

  const total = restore.value.totalItems;
  const completed = restore.value.itemsRestored;

  if (!total || total <= 0) {
    return restore.value.status === 'Completed' ? 100 : 0;
  }

  return Math.min(
    100,
    Math.round((completed / total) * 100),
  );
});

const isRunning = computed(() => {
  if (!restore.value) {
    return false;
  }

  return !isTerminal.value;
});

const hasIssues = computed(() => {
  if (!restore.value) {
    return false;
  }

  return (
    restore.value.warnings > 0 ||
    restore.value.errors > 0
  );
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

async function loadRestore(showLoading = false) {
  if (showLoading) {
    loading.value = true;
  }

  error.value = '';

  try {
    const name = encodeURIComponent(
      route.params.name as string,
    );

    const response = await fetch(
      `/api/restores/${name}`,
      {
        cache: 'no-store',
      },
    );

    if (!response.ok) {
      throw new Error(
        `API returned ${response.status}`,
      );
    }

    restore.value = await response.json();
    lastUpdated.value = new Date();

    if (isTerminal.value) {
      stopPolling();
    }
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to load restore';

    stopPolling();
  } finally {
    loading.value = false;
  }
}

function startPolling() {
  stopPolling();

  pollingTimer = setInterval(() => {
    if (isTerminal.value) {
      stopPolling();
      return;
    }

    loadRestore(false);
  }, 3000);
}

function goBack() {
  stopPolling();

  router.push('/restores');
}

async function viewYaml() {
  try {
    if (!restore.value) return;
    
    yamlContent.value = generateRestoreYaml(restore.value);
    showYaml.value = true;
  } catch (err) {
    yamlContent.value = JSON.stringify(restore.value, null, 2);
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
    const filename = restore.value ? `${restore.value.name}.yaml` : 'restore.yaml';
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

async function deleteRestore() {
  if (!restore.value) return;

  deleting.value = true;
  error.value = '';

  try {
    const name = encodeURIComponent(restore.value.name);
    const response = await fetch(`/api/restores/${name}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error('Failed to delete restore');
    }

    showDeleteModal.value = false;
    await router.push('/restores');
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to delete restore';
  } finally {
    deleting.value = false;
  }
}

onMounted(async () => {
  await loadRestore(true);

  if (restore.value && !isTerminal.value) {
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
            Loading restore details...
          </div>

          <div
            v-else-if="error"
            class="error"
          >
            Failed to load restore: {{ error }}
          </div>

          <template v-else-if="restore">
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
                  <h1>{{ restore.name }}</h1>
                  <div class="meta">
                    <span
                      class="status"
                      :class="restore.status.toLowerCase()"
                    >
                      {{ restore.status }}
                    </span>

                    <span
                      v-if="hasIssues"
                      class="issues-indicator"
                    >
                      ⚠ Issues
                    </span>

                    <span
                      v-if="isRunning"
                      class="polling-indicator"
                    >
                      ● Live
                    </span>

                    <span class="created-time">
                      Created {{ formatDate(restore.createdAt) }}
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
                <span class="stat-label">Items Restored</span>
                <strong class="stat-value">
                  {{ restore.itemsRestored }}/{{ restore.totalItems }}
                </strong>
              </div>

              <div class="stat-card">
                <span class="stat-label">Source Backup</span>
                <strong class="stat-value">{{ restore.backupName }}</strong>
              </div>

              <div v-if="hasIssues" class="stat-card">
                <span class="stat-label">Issues</span>
                <strong class="stat-value">
                  {{ restore.warnings }} warnings, {{ restore.errors }} errors
                </strong>
              </div>
            </section>

            <!-- Progress Bar -->
            <section
              v-if="isRunning || restore.status === 'Completed'"
              class="progress-section"
            >
              <div class="progress-info">
                <span class="progress-label">Progress</span>
                <strong class="progress-percentage">{{ progressPercentage }}%</strong>
              </div>
              <div class="progress-bar-container">
                <div
                  class="progress-bar"
                  :class="restore.status === 'Completed' ? 'completed' : 'in-progress'"
                  :style="{ width: `${progressPercentage}%` }"
                ></div>
              </div>
              <span class="progress-status">
                {{ isRunning ? 'Restore in progress' : 'Restore completed' }}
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
                      <strong class="info-value">{{ formatDate(restore.createdAt) }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Started</span>
                      <strong class="info-value">{{ formatDate(restore.startedAt) }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Completed</span>
                      <strong class="info-value">{{ formatDate(restore.completedAt) }}</strong>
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
                      <strong class="info-value">{{ restore.namespace }}</strong>
                    </div>
                    <div class="info-row">
                      <span class="info-label">Last Updated</span>
                      <strong class="info-value">
                        {{ lastUpdated ? formatLastUpdated() : '-' }}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- Namespace Mapping -->
            <section
              v-if="Object.keys(restore.namespaceMapping).length > 0"
              class="collapsible-section"
            >
              <button
                class="collapsible-header"
                @click="expandedSections.mapping = !expandedSections.mapping"
              >
                <span class="toggle-arrow" :class="{ expanded: expandedSections.mapping }">▶</span>
                <span>Namespace Mapping</span>
              </button>

              <div v-if="expandedSections.mapping" class="collapsible-content">
                <div class="mapping-table">
                  <div
                    v-for="(target, source) in restore.namespaceMapping"
                    :key="source"
                    class="mapping-row"
                  >
                    <span class="mapping-source">{{ source }}</span>
                    <span class="mapping-arrow">→</span>
                    <span class="mapping-target">{{ target }}</span>
                  </div>
                </div>
              </div>
            </section>

            <!-- Namespaces Section -->
            <section
              v-if="restore.includedNamespaces.length > 0 || restore.excludedNamespaces.length > 0"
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
                <div v-if="restore.includedNamespaces.length > 0" class="info-group">
                  <span class="section-subtitle">Included</span>
                  <div class="chip-list">
                    <span
                      v-for="ns in restore.includedNamespaces"
                      :key="ns"
                      class="chip"
                    >
                      {{ ns }}
                    </span>
                  </div>
                </div>

                <div v-if="restore.excludedNamespaces.length > 0" class="info-group">
                  <span class="section-subtitle">Excluded</span>
                  <div class="chip-list">
                    <span
                      v-for="ns in restore.excludedNamespaces"
                      :key="ns"
                      class="chip chip-excluded"
                    >
                      {{ ns }}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <!-- Resources Section -->
            <section
              v-if="restore.includedResources.length > 0 || restore.excludedResources.length > 0"
              class="collapsible-section"
            >
              <button
                class="collapsible-header"
                @click="expandedSections.resources = !expandedSections.resources"
              >
                <span class="toggle-arrow" :class="{ expanded: expandedSections.resources }">▶</span>
                <span>Resources</span>
              </button>

              <div v-if="expandedSections.resources" class="collapsible-content">
                <div v-if="restore.includedResources.length > 0" class="info-group">
                  <span class="section-subtitle">Included</span>
                  <div class="chip-list">
                    <span
                      v-for="res in restore.includedResources"
                      :key="res"
                      class="chip"
                    >
                      {{ res }}
                    </span>
                  </div>
                </div>

                <div v-if="restore.excludedResources.length > 0" class="info-group">
                  <span class="section-subtitle">Excluded</span>
                  <div class="chip-list">
                    <span
                      v-for="res in restore.excludedResources"
                      :key="res"
                      class="chip chip-excluded"
                    >
                      {{ res }}
                    </span>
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
            <h2>Delete Restore</h2>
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
            Are you sure you want to delete restore
            <strong>{{ restore?.name }}</strong>?
          </p>

          <p class="warning">
            This will permanently remove the restore from the cluster.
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
            @click="deleteRestore"
          >
            {{ deleting ? 'Deleting...' : 'Delete Restore' }}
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

.status.completed {
  background: #dcfce7;
  color: #166534;
}

.status.failed,
.status.partiallyfailed,
.status.failedvalidation {
  background: #fee2e2;
  color: #991b1b;
}

.status.new,
.status.inprogress,
.status.in_progress {
  background: #fef3c7;
  color: #92400e;
}

.polling-indicator,
.issues-indicator {
  font-size: 0.7rem;
  font-weight: 700;
}

.polling-indicator {
  color: #2563eb;
}

.issues-indicator {
  color: #ea580c;
  background: #fef3c7;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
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

.mapping-table {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.mapping-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 0.75rem;
  align-items: center;
  padding: 0.75rem;
  background: #f8fafc;
  border-radius: 0.4rem;
  font-size: 0.9rem;
}

.mapping-source,
.mapping-target {
  word-break: break-all;
}

.mapping-source {
  color: #0f172a;
}

.mapping-target {
  color: #0f172a;
  font-weight: 500;
}

.mapping-arrow {
  text-align: center;
  color: #cbd5e1;
  font-weight: 600;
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
