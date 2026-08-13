<template>
  <main class="page">
    <div class="header">
      <div>
        <button class="back-button" type="button" @click="cancel">
          ← Back to Dashboard
        </button>

        <h1>Create Backup</h1>
        <p>Create a new Velero backup for this cluster.</p>
      </div>
    </div>

    <section class="card">
      <form @submit.prevent="reviewBackup">
        <!-- Quick Settings Section (Top - 3 columns) -->
        <div class="quick-settings-grid">
          <!-- Backup Name -->
          <div class="field field-compact">
            <label for="name">Backup Name</label>

            <input
              id="name"
              v-model="form.name"
              type="text"
              placeholder="my-backup"
              required
              :disabled="submitting"
              :class="{ 'input-error': nameError }"
              @blur="validateName"
              @input="nameError = ''"
            />

            <span v-if="nameError" class="field-error">
              {{ nameError }}
            </span>

            <span v-else class="hint">
              Lowercase, numbers, hyphens
            </span>
          </div>

          <!-- Storage Location -->
          <div class="field field-compact">
            <label for="storageLocation">Storage Location</label>

            <select
              id="storageLocation"
              v-model="form.storageLocation"
              :disabled="
                submitting ||
                loadingStorageLocations ||
                availableStorageLocations.length === 0
              "
            >
              <option
                v-for="location in storageLocations"
                :key="location.name"
                :value="location.name"
                :disabled="location.phase !== 'Available'"
              >
                {{ location.name }} — {{ location.phase }}
              </option>
            </select>

            <span v-if="loadingStorageLocations" class="hint">
              Loading...
            </span>
            <span
              v-else-if="availableStorageLocations.length === 0"
              class="hint error-text"
            >
              No locations
            </span>
          </div>

          <!-- TTL -->
          <div class="field field-compact">
            <label for="ttl">Retention (TTL)</label>

            <select id="ttl" v-model="form.ttl" :disabled="submitting">
              <option value="24h0m0s">1 day</option>
              <option value="168h0m0s">7 days</option>
              <option value="720h0m0s">30 days</option>
              <option value="2160h0m0s">90 days</option>
            </select>
          </div>
        </div>

        <!-- Volumes Quick Section -->
        <div class="volumes-inline">
          <label>Volumes</label>

          <label class="checkbox inline-checkbox">
            <input
              v-model="form.snapshotVolumes"
              type="checkbox"
              :disabled="submitting"
            />
            <span>Snapshot</span>
          </label>

          <label class="checkbox inline-checkbox">
            <input
              v-model="form.defaultVolumesToFsBackup"
              type="checkbox"
              :disabled="submitting"
            />
            <span>FS Backup</span>
          </label>
        </div>

        <!-- Namespace and Resources Side by Side -->
        <div class="selection-grid">
          <!-- Namespaces Column -->
          <div class="field">
            <label>Namespaces</label>

            <div class="radio-group">
              <label class="radio">
                <input
                  v-model="namespaceMode"
                  type="radio"
                  value="all"
                  :disabled="submitting"
                />
                <span>All</span>
              </label>

              <label class="radio">
                <input
                  v-model="namespaceMode"
                  type="radio"
                  value="selected"
                  :disabled="submitting"
                />
                <span>Selected</span>
              </label>
            </div>

            <div v-if="namespaceMode === 'selected'" class="picker-compact">
              <div class="search-wrapper compact">
                <span class="search-icon">⌕</span>
                <input
                  v-model="namespaceSearch"
                  type="text"
                  placeholder="Search..."
                  :disabled="loadingNamespaces || submitting"
                  class="search-input"
                />
              </div>

              <div class="picker-header">
                <div>
                  <strong>{{ form.namespaces.length }}</strong> selected
                </div>
                <div class="picker-actions">
                  <button
                    type="button"
                    class="text-button"
                    :disabled="submitting || filteredNamespaces.length === 0"
                    @click="selectAllFiltered"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    class="text-button danger"
                    :disabled="submitting || form.namespaces.length === 0"
                    @click="clearAll"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div
                v-if="form.namespaces.length > 0"
                class="picker-selected-chips"
              >
                <span
                  v-for="namespace in form.namespaces"
                  :key="namespace"
                  class="chip"
                >
                  {{ namespace }}
                  <button
                    type="button"
                    :disabled="submitting"
                    @click="removeNamespace(namespace)"
                  >
                    ×
                  </button>
                </span>
              </div>

              <div class="picker-items">
                <div
                  v-if="loadingNamespaces"
                  class="picker-loading"
                >
                  Loading...
                </div>

                <div v-else class="items-list">
                  <label
                    v-for="namespace in filteredNamespaces"
                    :key="namespace"
                    class="item"
                    :class="{
                      selected: form.namespaces.includes(namespace),
                    }"
                  >
                    <input
                      v-model="form.namespaces"
                      type="checkbox"
                      :value="namespace"
                      :disabled="submitting"
                    />
                    <span>{{ namespace }}</span>
                  </label>

                  <div v-if="filteredNamespaces.length === 0" class="empty">
                    No namespaces found.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Resources Column -->
          <div class="field">
            <label>Resources</label>

            <div class="radio-group">
              <label class="radio">
                <input
                  v-model="resourceMode"
                  type="radio"
                  value="all"
                  :disabled="submitting"
                />
                <span>All</span>
              </label>

              <label class="radio">
                <input
                  v-model="resourceMode"
                  type="radio"
                  value="selected"
                  :disabled="submitting"
                />
                <span>Selected</span>
              </label>
            </div>

            <div v-if="resourceMode === 'selected'" class="picker-compact">
              <div class="search-wrapper compact">
                <span class="search-icon">⌕</span>
                <input
                  v-model="resourceSearch"
                  type="text"
                  placeholder="Search..."
                  :disabled="submitting"
                  class="search-input"
                />
              </div>

              <div class="picker-header">
                <div>
                  <strong>{{ form.includedResources.length }}</strong>
                  selected
                </div>
              </div>

              <div
                v-if="form.includedResources.length > 0"
                class="picker-selected-chips"
              >
                <span
                  v-for="resource in form.includedResources"
                  :key="resource"
                  class="chip"
                >
                  {{ resource }}
                  <button
                    type="button"
                    :disabled="submitting"
                    @click="
                      form.includedResources = form.includedResources.filter(
                        (r) => r !== resource,
                      )
                    "
                  >
                    ×
                  </button>
                </span>
              </div>

              <div class="picker-items">
                <div class="items-list">
                  <label
                    v-for="resource in filteredResources"
                    :key="resource"
                    class="item"
                    :class="{ selected: form.includedResources.includes(resource) }"
                  >
                    <input
                      v-model="form.includedResources"
                      type="checkbox"
                      :value="resource"
                      :disabled="submitting"
                    />
                    <span>{{ resource }}</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Advanced Options Toggle -->
        <div class="advanced-toggle-wrapper">
          <button
            type="button"
            class="toggle-btn"
            @click="showAdvancedOptions = !showAdvancedOptions"
            :disabled="submitting"
          >
            {{ showAdvancedOptions ? '▼' : '▶' }} Advanced Options
          </button>
        </div>

        <!-- Advanced Options Section -->
        <div v-if="showAdvancedOptions" class="advanced-section">
          <div class="advanced-grid">
            <!-- Label Selector -->
            <div class="field field-compact">
              <label for="labelSelector">Label Selector</label>
              <input
                id="labelSelector"
                v-model="form.labelSelector"
                type="text"
                placeholder="app=myapp,tier=backend"
                :disabled="submitting"
              />
              <span class="hint">
                Kubernetes label selector syntax
              </span>
            </div>

            <!-- Timeout -->
            <div class="field field-compact">
              <label for="timeout">Timeout (min)</label>

              <input
                id="timeout"
                v-model.number="form.backupTimeout"
                type="number"
                min="1"
                max="1440"
                placeholder="60"
                :disabled="submitting"
              />

              <span class="hint">
                1-1440 minutes
              </span>
            </div>
          </div>

          <!-- Excluded Namespaces -->
          <div class="field">
            <label>
              <input
                v-model="filterByExcludedNamespaces"
                type="checkbox"
                :disabled="submitting || loadingNamespaces"
              />
              <span class="checkbox-label">Exclude specific namespaces</span>
            </label>

            <div
              v-if="filterByExcludedNamespaces"
              class="picker-compact"
            >
              <div class="search-wrapper compact">
                <span class="search-icon">⌕</span>
                <input
                  v-model="excludedNamespaceSearch"
                  type="text"
                  placeholder="Search..."
                  :disabled="loadingNamespaces || submitting"
                  class="search-input"
                />
              </div>

              <div class="picker-header">
                <div>
                  <strong>{{ form.excludedNamespaces.length }}</strong>
                  selected
                </div>
                <div class="picker-actions">
                  <button
                    type="button"
                    class="text-button"
                    :disabled="
                      submitting ||
                      filteredExcludedNamespaces.length === 0
                    "
                    @click="selectAllExcludedFiltered"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    class="text-button danger"
                    :disabled="
                      submitting ||
                      form.excludedNamespaces.length === 0
                    "
                    @click="clearAllExcludedNamespaces"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div
                v-if="form.excludedNamespaces.length > 0"
                class="picker-selected-chips"
              >
                <span
                  v-for="namespace in form.excludedNamespaces"
                  :key="namespace"
                  class="chip"
                >
                  {{ namespace }}
                  <button
                    type="button"
                    :disabled="submitting"
                    @click="removeExcludedNamespace(namespace)"
                  >
                    ×
                  </button>
                </span>
              </div>

              <div class="picker-items">
                <div class="items-list">
                  <label
                    v-for="namespace in filteredExcludedNamespaces"
                    :key="namespace"
                    class="item"
                    :class="{
                      selected: form.excludedNamespaces.includes(namespace),
                    }"
                  >
                    <input
                      v-model="form.excludedNamespaces"
                      type="checkbox"
                      :value="namespace"
                      :disabled="submitting"
                    />
                    <span>{{ namespace }}</span>
                  </label>

                  <div
                    v-if="filteredExcludedNamespaces.length === 0"
                    class="empty"
                  >
                    No namespaces found.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Excluded Resources -->
          <div class="field">
            <label>
              <input
                v-model="filterByExcludedResources"
                type="checkbox"
                :disabled="submitting"
              />
              <span class="checkbox-label">Exclude specific resource types</span>
            </label>

            <div v-if="filterByExcludedResources" class="picker-compact">
              <div class="search-wrapper compact">
                <span class="search-icon">⌕</span>
                <input
                  v-model="excludedResourceSearch"
                  type="text"
                  placeholder="Search..."
                  :disabled="submitting"
                  class="search-input"
                />
              </div>

              <div class="picker-header">
                <div>
                  <strong>{{ form.excludedResources.length }}</strong>
                  selected
                </div>
                <div class="picker-actions">
                  <button
                    type="button"
                    class="text-button"
                    :disabled="submitting || filteredExcludedResources.length === 0"
                    @click="selectAllExcludedResources"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    class="text-button danger"
                    :disabled="submitting || form.excludedResources.length === 0"
                    @click="clearAllExcludedResources"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div
                v-if="form.excludedResources.length > 0"
                class="picker-selected-chips"
              >
                <span
                  v-for="resource in form.excludedResources"
                  :key="resource"
                  class="chip"
                >
                  {{ resource }}
                  <button
                    type="button"
                    :disabled="submitting"
                    @click="removeExcludedResource(resource)"
                  >
                    ×
                  </button>
                </span>
              </div>

              <div class="picker-items">
                <div class="items-list">
                  <label
                    v-for="resource in filteredExcludedResources"
                    :key="resource"
                    class="item"
                    :class="{ selected: form.excludedResources.includes(resource) }"
                  >
                    <input
                      v-model="form.excludedResources"
                      type="checkbox"
                      :value="resource"
                      :disabled="submitting"
                    />
                    <span>{{ resource }}</span>
                  </label>

                  <div v-if="filteredExcludedResources.length === 0" class="empty">
                    No resources found.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Post-Backup Hooks -->
          <div class="field">
            <label for="hooks">Post-Backup Hooks</label>

            <textarea
              id="hooks"
              v-model="form.postBackupHooks"
              placeholder="e.g., kubectl delete pod <pod-name> -n default"
              :disabled="submitting"
              rows="3"
            ></textarea>

            <span class="hint">
              Commands to run after backup (one per line). Optional.
            </span>
          </div>
        </div>

        <!-- Whole Cluster Backup Alert -->
        <div v-if="isWholeClusterBackup" class="whole-cluster-alert">
          <div class="alert-content">
            <span class="alert-icon">⚠️</span>
            <div>
              <strong>Whole Cluster Backup</strong>
              <p>Complete backup of your entire Kubernetes cluster.</p>
            </div>
          </div>
          <button
            type="button"
            class="whole-cluster-btn"
            :disabled="submitting"
            @click="openWholeClusterConfirmation"
          >
            🔐 Create Whole Cluster Backup
          </button>
        </div>

        <!-- Error -->
        <div v-if="errorMessage" class="error">
          {{ errorMessage }}
        </div>

        <!-- Actions -->
        <div class="actions">
          <button
            type="button"
            class="secondary"
            :disabled="submitting"
            @click="cancel"
          >
            Cancel
          </button>

          <button
            type="submit"
            class="primary"
            :disabled="submitting || !canSubmit"
          >
            {{ submitting ? 'Creating...' : 'Review Backup' }}
          </button>
        </div>
      </form>
    </section>

    <!-- Confirmation Modal -->
    <div
      v-if="showConfirmation"
      class="modal-backdrop"
      @click.self="cancelConfirmation"
    >
      <div class="modal">
        <div class="modal-header">
          <div>
            <h2>Confirm Backup</h2>
            <p>
              Review the backup configuration before creating it.
            </p>
          </div>

          <button
            type="button"
            class="modal-close"
            :disabled="submitting"
            @click="cancelConfirmation"
          >
            ×
          </button>
        </div>

        <div class="review-list">
          <div class="review-row">
            <span>Name</span>
            <strong>{{ form.name.trim() }}</strong>
          </div>

          <div class="review-row">
            <span>Namespaces</span>
            <strong>
              {{
                namespaceMode === 'all'
                  ? 'All namespaces'
                  : `${form.namespaces.length} selected`
              }}
            </strong>
          </div>

          <div
            v-if="namespaceMode === 'selected'"
            class="review-namespaces"
          >
            <span
              v-for="namespace in form.namespaces"
              :key="namespace"
              class="review-chip"
            >
              {{ namespace }}
            </span>
          </div>

          <div class="review-row">
            <span>Storage location</span>
            <strong>{{ form.storageLocation }}</strong>
          </div>

          <div class="review-row">
            <span>Retention</span>
            <strong>{{ formatTtl(form.ttl) }}</strong>
          </div>

          <div class="review-row">
            <span>Snapshot volumes</span>
            <strong>
              {{ form.snapshotVolumes ? 'Enabled' : 'Disabled' }}
            </strong>
          </div>

          <div class="review-row">
            <span>File-system backup</span>
            <strong>
              {{
                form.defaultVolumesToFsBackup
                  ? 'Enabled'
                  : 'Disabled'
              }}
            </strong>
          </div>

          <div
            v-if="form.excludedNamespaces.length > 0"
            class="review-row"
          >
            <span>Excluded Namespaces</span>
            <div class="review-namespaces">
              <span
                v-for="namespace in form.excludedNamespaces"
                :key="namespace"
                class="review-chip"
              >
                {{ namespace }}
              </span>
            </div>
          </div>

          <div
            v-if="form.excludedResources.length > 0"
            class="review-row"
          >
            <span>Excluded Resources</span>
            <div class="review-resources">
              <span
                v-for="resource in form.excludedResources"
                :key="resource"
                class="review-chip"
              >
                {{ resource }}
              </span>
            </div>
          </div>

          <div v-if="form.backupTimeout" class="review-row">
            <span>Backup Timeout</span>
            <strong>{{ form.backupTimeout }} minutes</strong>
          </div>

          <div v-if="form.postBackupHooks" class="review-row">
            <span>Post-Backup Hooks</span>
            <div class="review-hooks">
              <div
                v-for="(hook, idx) in form.postBackupHooks
                  .split('\n')
                  .filter((h) => h.trim())"
                :key="idx"
                class="hook-item"
              >
                {{ hook }}
              </div>
            </div>
          </div>
        </div>

        <div class="modal-warning">
          This will create a real Velero backup on the cluster.
        </div>

        <div
          v-if="errorMessage"
          class="error"
        >
          {{ errorMessage }}
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="secondary"
            :disabled="submitting"
            @click="cancelConfirmation"
          >
            Cancel
          </button>

          <button
            type="button"
            class="primary"
            :disabled="submitting"
            @click="createBackup"
          >
            {{ submitting ? 'Creating...' : 'Create Backup' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Whole Cluster Backup Confirmation Modal -->
    <div
      v-if="showWholeClusterConfirmation"
      class="modal-backdrop"
      @click.self="closeWholeClusterConfirmation"
    >
      <div class="modal whole-cluster-modal">
        <div class="modal-header">
          <div>
            <h2>🔐 Whole Cluster Backup</h2>
            <p>Complete cluster backup - includes everything</p>
          </div>

          <button
            type="button"
            class="modal-close"
            :disabled="submitting"
            @click="closeWholeClusterConfirmation"
          >
            ×
          </button>
        </div>

        <div class="modal-content">
          <div class="warning-box">
            <h3>⚠️ Important</h3>
            <p>You are about to create a backup of your <strong>entire Kubernetes cluster</strong>, including:</p>
            <ul>
              <li>✓ All namespaces (system and user)</li>
              <li>✓ All resource types (deployments, services, configmaps, secrets, etc.)</li>
              <li>✓ All persistent volumes and snapshots</li>
              <li>✓ All cluster-scoped resources (ClusterRoles, ClusterRoleBindings, etc.)</li>
              <li>✓ All RBAC policies and permissions</li>
            </ul>
            <p class="emphasis">This is a complete snapshot of your cluster state.</p>
          </div>

          <div class="info-box">
            <h3>✅ What You Can Do With This Backup</h3>
            <ul>
              <li><strong>Restore within the same AWS account:</strong> You can restore this backup to the same cluster or a different cluster in the same AWS account and region.</li>
              <li><strong>Disaster Recovery:</strong> If your cluster becomes unavailable, you can spin up a new cluster and restore from this backup.</li>
              <li><strong>Cluster Migration:</strong> You can migrate your entire cluster to a different cluster within the same cloud provider.</li>
              <li><strong>Testing:</strong> Create a test cluster and restore the backup to test changes safely.</li>
            </ul>
          </div>

          <div class="confirmation-box">
            <label class="checkbox-label">
              <input
                v-model="wholeClusterConfirmed"
                type="checkbox"
                :disabled="submitting"
              />
              <span>I understand this will backup the entire cluster and consent to proceed</span>
            </label>
          </div>
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="secondary"
            :disabled="submitting"
            @click="closeWholeClusterConfirmation"
          >
            Cancel
          </button>

          <button
            type="button"
            class="primary dangerous"
            :disabled="submitting || !wholeClusterConfirmed"
            @click="proceedWithWholeClusterBackup"
          >
            {{ submitting ? 'Creating...' : '🔐 Create Whole Cluster Backup' }}
          </button>
        </div>
      </div>
    </div>

    <!-- YAML Viewer Modal -->
    <YamlViewer
      :is-open="showYamlModal"
      title="Backup Created"
      :yaml="createdYaml"
      :resource-name="form.name.trim()"
      @close="closeYamlModal"
    />
  </main>
</template>

<script setup lang="ts">
import {
  computed,
  onMounted,
  reactive,
  ref,
} from 'vue';
import { useRouter } from 'vue-router';
import YamlViewer from '../components/YamlViewer.vue';

const router = useRouter();

const showYamlModal = ref(false);
const createdYaml = ref('');

const namespaceMode = ref<'all' | 'selected'>('selected');
const namespaces = ref<string[]>([]);
const namespaceSearch = ref('');

const storageLocations = ref<
  Array<{
    name: string;
    phase: string;
    provider?: string;
    bucket?: string;
    prefix?: string;
    region?: string;
  }>
>([]);

const loadingNamespaces = ref(false);
const loadingStorageLocations = ref(false);
const submitting = ref(false);
const errorMessage = ref('');
const nameError = ref('');
const showConfirmation = ref(false);
const showAdvancedOptions = ref(false);

const resourceMode = ref<'all' | 'selected'>('all');
const resourceSearch = ref('');

const isWholeClusterBackup = computed(() => {
  return namespaceMode.value === 'all' && resourceMode.value === 'all';
});

const showWholeClusterConfirmation = ref(false);
const wholeClusterConfirmed = ref(false);

const filterByExcludedNamespaces = ref(false);
const excludedNamespaceSearch = ref('');
const filterByExcludedResources = ref(false);
const excludedResourceSearch = ref('');

const commonResources = [
  'deployments',
  'statefulsets',
  'daemonsets',
  'jobs',
  'cronjobs',
  'services',
  'configmaps',
  'secrets',
  'persistentvolumes',
  'persistentvolumeclaims',
  'pods',
  'ingresses',
];

const form = reactive({
  name: '',
  namespaces: [] as string[],
  excludedNamespaces: [] as string[],
  storageLocation: 'default',
  ttl: '720h0m0s',
  snapshotVolumes: true,
  defaultVolumesToFsBackup: false,
  includedResources: [] as string[],
  excludedResources: [] as string[],
  labelSelector: '',
  backupTimeout: 60,
  postBackupHooks: '',
});

const filteredNamespaces = computed(() => {
  const search = namespaceSearch.value.trim().toLowerCase();
  if (!search) return namespaces.value;
  return namespaces.value.filter((namespace) =>
    namespace.toLowerCase().includes(search),
  );
});

const filteredResources = computed(() => {
  const search = resourceSearch.value.trim().toLowerCase();
  if (!search) return commonResources;
  return commonResources.filter((resource) =>
    resource.toLowerCase().includes(search),
  );
});

const filteredExcludedNamespaces = computed(() => {
  const search = excludedNamespaceSearch.value.trim().toLowerCase();
  if (!search) return namespaces.value;
  return namespaces.value.filter((ns) =>
    ns.toLowerCase().includes(search),
  );
});

const filteredExcludedResources = computed(() => {
  const search = excludedResourceSearch.value.trim().toLowerCase();
  if (!search) return commonResources;
  return commonResources.filter((resource) =>
    resource.toLowerCase().includes(search),
  );
});

const availableStorageLocations = computed(() =>
  storageLocations.value.filter(
    (location) => location.phase === 'Available',
  ),
);

const canSubmit = computed(() => {
  if (!form.name.trim()) return false;
  if (
    namespaceMode.value === 'selected' &&
    form.namespaces.length === 0
  ) return false;
  return true;
});

function validateName() {
  const name = form.name.trim();
  if (!name) {
    nameError.value = 'Backup name is required.';
    return false;
  }
  if (name.length > 63) {
    nameError.value = 'Backup name must be 63 characters or less.';
    return false;
  }
  const validName = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name);
  if (!validName) {
    nameError.value =
      'Use lowercase letters, numbers, and hyphens. The name must start and end with a letter or number.';
    return false;
  }
  nameError.value = '';
  return true;
}

function selectAllFiltered() {
  const selected = new Set(form.namespaces);
  for (const namespace of filteredNamespaces.value) {
    selected.add(namespace);
  }
  form.namespaces = Array.from(selected);
}

function clearAll() {
  form.namespaces = [];
}

function removeNamespace(namespace: string) {
  form.namespaces = form.namespaces.filter(
    (item) => item !== namespace,
  );
}

function selectAllExcludedFiltered() {
  const selected = new Set(form.excludedNamespaces);
  for (const namespace of filteredExcludedNamespaces.value) {
    selected.add(namespace);
  }
  form.excludedNamespaces = Array.from(selected);
}

function clearAllExcludedNamespaces() {
  form.excludedNamespaces = [];
}

function removeExcludedNamespace(namespace: string) {
  form.excludedNamespaces = form.excludedNamespaces.filter(
    (item) => item !== namespace,
  );
}

function selectAllExcludedResources() {
  const selected = new Set(form.excludedResources);
  for (const resource of filteredExcludedResources.value) {
    selected.add(resource);
  }
  form.excludedResources = Array.from(selected);
}

function clearAllExcludedResources() {
  form.excludedResources = [];
}

function removeExcludedResource(resource: string) {
  form.excludedResources = form.excludedResources.filter(
    (item) => item !== resource,
  );
}

async function loadNamespaces() {
  loadingNamespaces.value = true;
  errorMessage.value = '';
  try {
    const response = await fetch('/api/backups/namespaces');
    if (!response.ok) {
      throw new Error(
        `Failed to load namespaces (${response.status})`,
      );
    }
    namespaces.value = await response.json();
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'Failed to load namespaces.';
  } finally {
    loadingNamespaces.value = false;
  }
}

async function loadStorageLocations() {
  loadingStorageLocations.value = true;
  try {
    const response = await fetch(
      '/api/backups/storage-locations',
    );
    if (!response.ok) {
      throw new Error(
        `Failed to load storage locations (${response.status})`,
      );
    }
    storageLocations.value = await response.json();

    const defaultLocation = storageLocations.value.find(
      (location) => location.name === 'default',
    );

    if (
      defaultLocation &&
      defaultLocation.phase === 'Available'
    ) {
      form.storageLocation = defaultLocation.name;
    } else if (availableStorageLocations.value.length > 0) {
      form.storageLocation =
        availableStorageLocations.value[0].name;
    }
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'Failed to load storage locations.';
  } finally {
    loadingStorageLocations.value = false;
  }
}

function reviewBackup() {
  errorMessage.value = '';
  if (!validateName()) return;
  if (!canSubmit.value) {
    if (
      namespaceMode.value === 'selected' &&
      form.namespaces.length === 0
    ) {
      errorMessage.value =
        'Select at least one namespace or choose all namespaces.';
    }
    return;
  }
  showConfirmation.value = true;
}

function cancelConfirmation() {
  if (!submitting.value) {
    showConfirmation.value = false;
  }
}

async function createBackup() {
  submitting.value = true;
  errorMessage.value = '';

  try {
    const response = await fetch('/api/backups', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: form.name.trim(),
        allNamespaces: namespaceMode.value === 'all',
        namespaces:
          namespaceMode.value === 'all'
            ? []
            : form.namespaces,
        excludedNamespaces:
          form.excludedNamespaces.length > 0
            ? form.excludedNamespaces
            : undefined,
        storageLocation: form.storageLocation,
        ttl: form.ttl,
        snapshotVolumes: form.snapshotVolumes,
        defaultVolumesToFsBackup: form.defaultVolumesToFsBackup,
        includedResources:
          resourceMode.value === 'all'
            ? []
            : form.includedResources,
        excludedResources:
          form.excludedResources.length > 0
            ? form.excludedResources
            : undefined,
        labelSelector:
          form.labelSelector.trim() || undefined,
        backupTimeout:
          form.backupTimeout || undefined,
        postBackupHooks:
          form.postBackupHooks.trim()
            ? form.postBackupHooks
              .split('\n')
              .map((h) => h.trim())
              .filter((h) => h.length > 0)
            : undefined,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const message = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message;

      throw new Error(
        message ??
          `Failed to create backup (${response.status})`,
      );
    }

    showConfirmation.value = false;
    createdYaml.value = generateBackupYaml();
    showYamlModal.value = true;
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'Failed to create backup.';
  } finally {
    submitting.value = false;
  }
}

function formatTtl(ttl: string) {
  const match = ttl.match(/^(\d+)h/);
  if (!match) return ttl;

  const hours = Number(match[1]);
  if (hours % 24 === 0) {
    const days = hours / 24;
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  return `${hours} hours`;
}

function openWholeClusterConfirmation() {
  wholeClusterConfirmed.value = false;
  showWholeClusterConfirmation.value = true;
}

function closeWholeClusterConfirmation() {
  if (!submitting.value) {
    showWholeClusterConfirmation.value = false;
    wholeClusterConfirmed.value = false;
  }
}

function proceedWithWholeClusterBackup() {
  if (wholeClusterConfirmed.value) {
    showWholeClusterConfirmation.value = false;
    reviewBackup();
  }
}

function cancel() {
  router.push({ name: 'dashboard' });
}

function generateBackupYaml(): string {
  const spec: Record<string, unknown> = {
    storageLocation: form.storageLocation,
    ttl: form.ttl,
    snapshotVolumes: form.snapshotVolumes,
    defaultVolumesToFsBackup: form.defaultVolumesToFsBackup,
  };

  if (namespaceMode.value === 'all') {
    spec.includedNamespaces = ['*'];
  } else {
    spec.includedNamespaces = form.namespaces;
  }

  if (form.excludedNamespaces.length > 0) {
    spec.excludedNamespaces = form.excludedNamespaces;
  }

  if (
    resourceMode.value === 'selected' &&
    form.includedResources.length > 0
  ) {
    spec.includedResources = form.includedResources;
  }

  if (form.excludedResources.length > 0) {
    spec.excludedResources = form.excludedResources;
  }

  if (form.labelSelector.trim()) {
    spec.labelSelector = form.labelSelector.trim();
  }

  if (form.backupTimeout) {
    spec.backupTimeout = `${form.backupTimeout}m`;
  }

  const yaml = `apiVersion: velero.io/v1
kind: Backup
metadata:
  name: ${form.name.trim()}
  namespace: velero
spec:
  storageLocation: ${spec.storageLocation}
  ttl: ${spec.ttl}
  snapshotVolumes: ${spec.snapshotVolumes}
  defaultVolumesToFsBackup: ${spec.defaultVolumesToFsBackup}
${spec.includedNamespaces ? `  includedNamespaces: ${JSON.stringify(spec.includedNamespaces)}` : ''}
${spec.excludedNamespaces ? `  excludedNamespaces: ${JSON.stringify(spec.excludedNamespaces)}` : ''}
${spec.includedResources ? `  includedResources: ${JSON.stringify(spec.includedResources)}` : ''}
${spec.excludedResources ? `  excludedResources: ${JSON.stringify(spec.excludedResources)}` : ''}
${spec.labelSelector ? `  labelSelector: ${spec.labelSelector}` : ''}
${spec.backupTimeout ? `  backupTimeout: ${spec.backupTimeout}` : ''}`;

  return yaml;
}

function closeYamlModal() {
  showYamlModal.value = false;
  setTimeout(() => {
    router.push({ name: 'backups' });
  }, 100);
}

onMounted(() => {
  loadNamespaces();
  loadStorageLocations();
});
</script>

<style scoped>
.page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}

.header {
  margin-bottom: 16px;
}

.back-button {
  padding: 0;
  margin-bottom: 16px;
  border: 0;
  background: transparent;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.back-button:hover {
  color: #0f172a;
}

.header h1 {
  margin: 0;
  font-size: 28px;
  color: #0f172a;
}

.header p {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 13px;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;
}

/* Grid Layout Sections */
.quick-settings-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}

.volumes-inline {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #e2e8f0;
}

.volumes-inline > label:first-child {
  min-width: 70px;
  font-weight: 600;
  font-size: 13px;
  color: #0f172a;
  margin: 0;
}

.inline-checkbox {
  margin: 0;
  font-size: 13px;
  flex: 0 0 auto;
}

.selection-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin-bottom: 12px;
}

.field {
  margin-bottom: 0;
}

.field > label {
  display: block;
  margin-bottom: 6px;
  font-weight: 600;
  color: #0f172a;
  font-size: 14px;
}

.field-compact > label {
  margin-bottom: 4px;
  font-size: 13px;
}

input[type='text'],
input[type='number'],
select {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 13px;
  background: #ffffff;
  color: #0f172a;
}

input[type='text']:focus,
input[type='number']:focus,
select:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
}

.field-error {
  display: block;
  margin-top: 3px;
  color: #b91c1c;
  font-size: 11px;
}

.input-error {
  border-color: #dc2626 !important;
}

.hint {
  display: block;
  margin-top: 3px;
  color: #64748b;
  font-size: 11px;
}

.error-text {
  color: #b91c1c;
}

.radio-group {
  display: flex;
  gap: 14px;
  margin-bottom: 8px;
}

.radio,
.checkbox {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
  margin: 0;
}

.checkbox-label {
  display: inline;
  margin-left: 4px;
  font-weight: 400;
  cursor: pointer;
}

/* Picker Styles (Compact) */
.picker-compact {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px;
  background: #ffffff;
  margin-top: 6px;
}

.search-wrapper {
  position: relative;
}

.search-wrapper.compact {
  margin-bottom: 6px;
}

.search-wrapper input {
  padding-left: 28px;
  font-size: 12px;
}

.search-input {
  width: 100% !important;
}

.search-icon {
  position: absolute;
  left: 9px;
  top: 6px;
  font-size: 14px;
  color: #94a3b8;
  pointer-events: none;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
  padding-bottom: 6px;
  font-size: 12px;
  color: #64748b;
}

.picker-header strong {
  color: #0f172a;
  font-weight: 600;
}

.picker-actions {
  display: flex;
  gap: 8px;
}

.text-button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.text-button:hover {
  text-decoration: underline;
}

.text-button.danger {
  color: #dc2626;
}

.text-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.picker-selected-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 6px 0;
  padding: 4px 0;
  border-bottom: 1px solid #e2e8f0;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 6px;
  border-radius: 4px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 600;
}

.chip button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #1d4ed8;
  font-size: 14px;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.2s;
}

.chip button:hover {
  opacity: 1;
}

.picker-items {
  margin-top: 6px;
}

.picker-loading {
  padding: 12px;
  text-align: center;
  color: #64748b;
  font-size: 12px;
}

.items-list {
  max-height: 150px;
  overflow-y: auto;
  border-radius: 4px;
}

.item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s;
}

.item:hover {
  background: #f8fafc;
}

.item.selected {
  background: #eff6ff;
}

.item input[type='checkbox'] {
  width: auto;
  margin: 0;
  cursor: pointer;
}

.empty {
  padding: 8px;
  text-align: center;
  color: #94a3b8;
  font-size: 11px;
}

/* Advanced Options */
.advanced-toggle-wrapper {
  margin: 12px 0;
  padding: 8px 0;
  border-top: 1px solid #e2e8f0;
  border-bottom: 1px solid #e2e8f0;
}

.toggle-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
}

.toggle-btn:hover:not(:disabled) {
  color: #1d4ed8;
}

.toggle-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.advanced-section {
  margin: 12px 0;
  padding: 10px;
  background: #f8fafc;
  border-radius: 6px;
}

.advanced-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}

/* Whole Cluster Alert */
.whole-cluster-alert {
  margin: 12px 0;
  padding: 12px;
  border: 2px solid #ea580c;
  border-radius: 6px;
  background: linear-gradient(135deg, #fff7ed 0%, #fef3c7 100%);
}

.alert-content {
  display: flex;
  gap: 10px;
  margin-bottom: 10px;
}

.alert-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.alert-content > div {
  flex: 1;
}

.alert-content strong {
  display: block;
  color: #92400e;
  margin-bottom: 2px;
  font-size: 13px;
}

.alert-content p {
  color: #b45309;
  margin: 0;
  font-size: 12px;
  line-height: 1.3;
}

.whole-cluster-btn {
  width: 100%;
  padding: 10px;
  border: 2px solid #ea580c;
  background: linear-gradient(135deg, #ea580c 0%, #c2410c 100%);
  color: white;
  border-radius: 6px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.whole-cluster-btn:hover:not(:disabled) {
  box-shadow: 0 4px 12px rgba(234, 88, 12, 0.3);
  transform: translateY(-1px);
}

.whole-cluster-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.error {
  margin: 12px 0;
  padding: 10px;
  border: 1px solid #fecaca;
  border-radius: 6px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12px;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
  margin-top: 12px;
}

button {
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.primary {
  border: 0;
  background: #2563eb;
  color: #ffffff;
}

.primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.secondary {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
}

.secondary:hover:not(:disabled) {
  background: #f8fafc;
}

textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 12px;
  background: #ffffff;
  color: #0f172a;
  font-family: monospace;
  resize: vertical;
}

textarea:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
}

/* Modal Styles */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.45);
}

.modal {
  width: min(580px, 100%);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  background: #ffffff;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.2);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 18px;
  border-bottom: 1px solid #e2e8f0;
}

.modal-header h2 {
  margin: 0;
  color: #0f172a;
  font-size: 18px;
}

.modal-header p {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 12px;
}

.modal-close {
  padding: 0;
  border: 0;
  background: transparent;
  color: #94a3b8;
  font-size: 24px;
  cursor: pointer;
}

.modal-close:hover:not(:disabled) {
  color: #475569;
}

.review-list {
  padding: 14px 18px;
}

.review-row {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  padding: 8px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12px;
}

.review-row span {
  color: #64748b;
}

.review-row strong {
  color: #0f172a;
  text-align: right;
}

.review-namespaces,
.review-resources {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.review-chip {
  padding: 3px 6px;
  border-radius: 4px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 600;
}

.review-hooks {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 4px;
}

.hook-item {
  background: #f1f5f9;
  padding: 6px 8px;
  border-radius: 3px;
  color: #475569;
  font-size: 11px;
  font-family: monospace;
  overflow-x: auto;
}

.modal-warning {
  margin: 0 18px 12px;
  padding: 8px;
  border-radius: 6px;
  background: #fff7ed;
  color: #9a3412;
  font-size: 12px;
}

.modal-content {
  padding: 14px 18px;
}

.warning-box,
.info-box {
  padding: 12px;
  border-radius: 6px;
  margin-bottom: 12px;
  font-size: 12px;
  line-height: 1.4;
}

.warning-box {
  background: #fff7ed;
  border-left: 3px solid #ea580c;
}

.warning-box h3 {
  margin: 0 0 6px;
  color: #92400e;
  font-size: 12px;
}

.warning-box p,
.warning-box li {
  color: #b45309;
  margin: 4px 0;
}

.warning-box ul {
  margin: 4px 0;
  padding-left: 18px;
}

.warning-box .emphasis {
  font-weight: 600;
  background: #fef3c7;
  padding: 1px 3px;
  border-radius: 2px;
}

.info-box {
  background: #ecfdf5;
  border-left: 3px solid #10b981;
}

.info-box h3 {
  margin: 0 0 6px;
  color: #047857;
  font-size: 12px;
}

.info-box li {
  color: #065f46;
  margin: 4px 0;
}

.info-box ul {
  margin: 4px 0;
  padding-left: 18px;
}

.confirmation-box {
  padding: 10px;
  background: #f3f4f6;
  border-radius: 6px;
  margin: 12px 0;
}

.checkbox-label input[type='checkbox'] {
  width: 14px;
  height: 14px;
  margin-right: 4px;
  cursor: pointer;
  vertical-align: middle;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 18px;
  border-top: 1px solid #e2e8f0;
}

.whole-cluster-modal {
  border: 2px solid #ea580c;
}

.dangerous {
  background: linear-gradient(135deg, #ea580c 0%, #c2410c 100%) !important;
}

.dangerous:hover:not(:disabled) {
  box-shadow: 0 4px 12px rgba(234, 88, 12, 0.3);
}

/* Responsive adjustments */
@media (max-width: 900px) {
  .page {
    padding: 16px;
  }

  .card {
    padding: 16px;
  }

  .quick-settings-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .selection-grid {
    grid-template-columns: 1fr;
  }

  .advanced-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .quick-settings-grid {
    grid-template-columns: 1fr;
  }

  .volumes-inline {
    flex-wrap: wrap;
  }
}
</style>
