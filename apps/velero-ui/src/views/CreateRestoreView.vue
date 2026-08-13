<template>
  <main class="page">
    <div class="header">
      <div>
        <button class="back-button" type="button" @click="cancel">
          ← Back to Restores
        </button>

        <h1>Create Restore</h1>
        <p>Create a new Velero restore from a backup with detailed specifications.</p>
      </div>
    </div>

    <section class="card">
      <form @submit.prevent="reviewRestore">
        <!-- Quick Settings Section (Top - 3 columns) -->
        <div class="quick-settings-grid">
          <!-- Restore Name -->
          <div class="field field-compact">
            <label for="name">Restore Name</label>

            <input
              id="name"
              v-model="form.name"
              type="text"
              placeholder="my-restore"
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

          <!-- Source Backup -->
          <div class="field field-compact">
            <label for="backupName">Source Backup</label>

            <select
              id="backupName"
              v-model="form.backupName"
              :disabled="
                submitting ||
                loadingBackups ||
                availableBackups.length === 0
              "
              required
            >
              <option value="">-- Select backup --</option>

              <option
                v-for="backup in availableBackups"
                :key="backup.name"
                :value="backup.name"
              >
                {{ backup.name }} ({{ backup.status }})
              </option>
            </select>

            <span v-if="loadingBackups" class="hint">
              Loading...
            </span>
            <span
              v-else-if="availableBackups.length === 0"
              class="hint error-text"
            >
              No backups
            </span>
          </div>

          <!-- Restore Volumes -->
          <div class="field field-compact">
            <label>Restore Volumes</label>

            <label class="checkbox inline-checkbox">
              <input
                v-model="form.restoreVolumes"
                type="checkbox"
                :disabled="submitting"
              />
              <span>Enable</span>
            </label>
          </div>
        </div>

        <!-- Namespace Mapping Section -->
        <div class="field">
          <label>Namespace Mapping</label>

          <div class="radio-group">
            <label class="radio">
              <input
                v-model="namespaceMappingMode"
                type="radio"
                value="none"
                :disabled="submitting"
              />
              <span>Original namespaces</span>
            </label>

            <label class="radio">
              <input
                v-model="namespaceMappingMode"
                type="radio"
                value="map"
                :disabled="submitting"
              />
              <span>Map namespaces</span>
            </label>
          </div>

          <div
            v-if="namespaceMappingMode === 'map'"
            class="mapping-section"
          >
            <p class="section-hint">
              Map source namespaces to target namespaces.
            </p>

            <div class="mapping-list">
              <div
                v-for="(sourceNs, index) in backupNamespaces"
                :key="sourceNs"
                class="mapping-row"
              >
                <div class="mapping-source">
                  <span class="label">Source:</span>
                  <span class="value">{{ sourceNs }}</span>
                </div>

                <div class="mapping-arrow">→</div>

                <div class="mapping-target">
                  <span class="label">Target:</span>
                  <input
                    v-model="form.namespaceMapping[sourceNs]"
                    type="text"
                    :placeholder="sourceNs"
                    :disabled="submitting"
                  />
                </div>
              </div>

              <div
                v-if="backupNamespaces.length === 0"
                class="empty"
              >
                Select a backup to see namespace options.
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
          <!-- Include Namespaces -->
          <div class="field">
            <label>
              <input
                v-model="filterByNamespaces"
                type="checkbox"
                :disabled="submitting"
              />
              <span class="checkbox-label">Include specific namespaces</span>
            </label>

            <div
              v-if="filterByNamespaces"
              class="picker-compact"
            >
              <div class="search-wrapper compact">
                <span class="search-icon">⌕</span>

                <input
                  v-model="namespaceSearch"
                  type="text"
                  placeholder="Search..."
                  :disabled="submitting"
                  class="search-input"
                />
              </div>

              <div class="picker-header">
                <div>
                  <strong>{{ form.includedNamespaces.length }}</strong> selected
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
                    :disabled="submitting || form.includedNamespaces.length === 0"
                    @click="clearAllNamespaces"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div
                v-if="form.includedNamespaces.length > 0"
                class="picker-selected-chips"
              >
                <span
                  v-for="namespace in form.includedNamespaces"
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
                <div class="items-list">
                  <label
                    v-for="namespace in filteredNamespaces"
                    :key="namespace"
                    class="item"
                    :class="{ selected: form.includedNamespaces.includes(namespace) }"
                  >
                    <input
                      v-model="form.includedNamespaces"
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

          <!-- Excluded Namespaces -->
          <div class="field">
            <label>
              <input
                v-model="filterByExcludedNamespaces"
                type="checkbox"
                :disabled="submitting"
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
                  :disabled="submitting"
                  class="search-input"
                />
              </div>

              <div class="picker-header">
                <div>
                  <strong>{{ form.excludedNamespaces.length }}</strong> selected
                </div>
                <div class="picker-actions">
                  <button
                    type="button"
                    class="text-button"
                    :disabled="submitting || filteredExcludedNamespaces.length === 0"
                    @click="selectAllExcludedFiltered"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    class="text-button danger"
                    :disabled="submitting || form.excludedNamespaces.length === 0"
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
                    :class="{ selected: form.excludedNamespaces.includes(namespace) }"
                  >
                    <input
                      v-model="form.excludedNamespaces"
                      type="checkbox"
                      :value="namespace"
                      :disabled="submitting"
                    />
                    <span>{{ namespace }}</span>
                  </label>

                  <div v-if="filteredExcludedNamespaces.length === 0" class="empty">
                    No namespaces found.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Included Resources -->
          <div class="field">
            <label>
              <input
                v-model="filterByResources"
                type="checkbox"
                :disabled="submitting"
              />
              <span class="checkbox-label">Include specific resource types</span>
            </label>

            <div v-if="filterByResources" class="picker-compact">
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
                  <strong>{{ form.includedResources.length }}</strong> selected
                </div>
                <div class="picker-actions">
                  <button
                    type="button"
                    class="text-button"
                    :disabled="submitting || filteredResources.length === 0"
                    @click="selectAllResources"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    class="text-button danger"
                    :disabled="submitting || form.includedResources.length === 0"
                    @click="clearAllResources"
                  >
                    Clear
                  </button>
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
                    @click="removeResource(resource)"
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

                  <div v-if="filteredResources.length === 0" class="empty">
                    No resources found.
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
                  <strong>{{ form.excludedResources.length }}</strong> selected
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

          <!-- Label Selector & Timeout -->
          <div class="advanced-grid">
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

            <div class="field field-compact">
              <label for="timeout">Timeout (min)</label>

              <input
                id="timeout"
                v-model.number="form.restoreTimeout"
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

          <!-- Post-Restore Hooks -->
          <div class="field">
            <label for="hooks">Post-Restore Hooks</label>

            <textarea
              id="hooks"
              v-model="form.postRestoreHooks"
              placeholder="e.g., kubectl rollout restart deployment/myapp -n default"
              :disabled="submitting"
              rows="3"
            ></textarea>

            <span class="hint">
              Commands to run after restore (one per line). Optional.
            </span>
          </div>

          <!-- Replace Policy -->
          <div class="field">
            <label>
              <input
                v-model="form.replacePolicies"
                type="checkbox"
                :disabled="submitting"
              />
              <span class="checkbox-label">Replace existing resources</span>
            </label>
          </div>
        </div>

        <!-- Error -->
        <div
          v-if="errorMessage"
          class="error"
        >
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
            {{ submitting ? 'Creating...' : 'Review Restore' }}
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
            <h2>Confirm Restore</h2>
            <p>
              Review the restore configuration before creating it.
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
            <span>Source Backup</span>
            <strong>{{ form.backupName }}</strong>
          </div>

          <div
            v-if="namespaceMappingMode === 'map'"
            class="review-row"
          >
            <span>Namespace Mapping</span>
            <div class="mapping-display">
              <div
                v-for="(target, source) in form.namespaceMapping"
                :key="source"
                class="mapping-item"
              >
                <span>{{ source }} → {{ target || source }}</span>
              </div>
            </div>
          </div>

          <div
            v-if="form.includedNamespaces.length > 0"
            class="review-row"
          >
            <span>Included Namespaces</span>
            <div class="review-namespaces">
              <span
                v-for="namespace in form.includedNamespaces"
                :key="namespace"
                class="review-chip"
              >
                {{ namespace }}
              </span>
            </div>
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
            v-if="form.includedResources.length > 0"
            class="review-row"
          >
            <span>Included Resources</span>
            <div class="review-resources">
              <span
                v-for="resource in form.includedResources"
                :key="resource"
                class="review-chip"
              >
                {{ resource }}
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

          <div v-if="form.labelSelector" class="review-row">
            <span>Label Selector</span>
            <strong>{{ form.labelSelector }}</strong>
          </div>

          <div class="review-row">
            <span>Restore Volumes</span>
            <strong>{{ form.restoreVolumes ? 'Yes' : 'No' }}</strong>
          </div>

          <div class="review-row">
            <span>Replace Existing</span>
            <strong>{{ form.replacePolicies ? 'Yes' : 'No' }}</strong>
          </div>

          <div v-if="form.restoreTimeout" class="review-row">
            <span>Timeout</span>
            <strong>{{ form.restoreTimeout }} minutes</strong>
          </div>

          <div v-if="form.postRestoreHooks" class="review-row">
            <span>Post-Restore Hooks</span>
            <div class="review-hooks">
              <div
                v-for="(hook, idx) in form.postRestoreHooks.split('\\n').filter(h => h.trim())"
                :key="idx"
                class="hook-item"
              >
                {{ hook }}
              </div>
            </div>
          </div>
        </div>

        <div class="modal-warning">
          This will create a real Velero restore on the cluster.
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
            @click="createRestore"
          >
            {{ submitting ? 'Creating...' : 'Create Restore' }}
          </button>
        </div>
      </div>
    </div>

    <!-- YAML Viewer Modal -->
    <YamlViewer
      :is-open="showYamlModal"
      title="Restore Created"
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

interface Backup {
  name: string;
  status: string;
  includedNamespaces?: string[];
  excludedNamespaces?: string[];
}

const router = useRouter();

const showYamlModal = ref(false);
const createdYaml = ref('');

const backups = ref<Backup[]>([]);
const loadingBackups = ref(false);
const submitting = ref(false);
const errorMessage = ref('');
const nameError = ref('');
const showConfirmation = ref(false);

const namespaceMappingMode = ref<'none' | 'map'>('none');
const filterByNamespaces = ref(false);
const filterByExcludedNamespaces = ref(false);
const filterByResources = ref(false);
const filterByExcludedResources = ref(false);
const namespaceSearch = ref('');
const excludedNamespaceSearch = ref('');
const resourceSearch = ref('');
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
  'networkpolicies',
  'rolebindings',
  'clusterrolebindings',
  'serviceaccounts',
];

const form = reactive({
  name: '',
  backupName: '',
  namespaceMapping: {} as Record<string, string>,
  includedNamespaces: [] as string[],
  excludedNamespaces: [] as string[],
  includedResources: [] as string[],
  excludedResources: [] as string[],
  labelSelector: '',
  restoreVolumes: true,
  replacePolicies: false,
  restoreTimeout: 60,
  postRestoreHooks: '',
});

const availableBackups = computed(() =>
  backups.value.filter((b) => b.status === 'Completed'),
);

const backupNamespaces = computed(() => {
  if (!form.backupName) return [];

  const backup = backups.value.find(
    (b) => b.name === form.backupName,
  );

  if (!backup) return [];

  // Show included namespaces or all namespaces
  return backup.includedNamespaces ?? [];
});

const filteredNamespaces = computed(() => {
  const search = namespaceSearch.value
    .trim()
    .toLowerCase();

  const allNamespaces = backupNamespaces.value;

  if (!search) {
    return allNamespaces;
  }

  return allNamespaces.filter((ns) =>
    ns.toLowerCase().includes(search),
  );
});

const filteredExcludedNamespaces = computed(() => {
  const search = excludedNamespaceSearch.value
    .trim()
    .toLowerCase();

  const allNamespaces = backupNamespaces.value;

  if (!search) {
    return allNamespaces;
  }

  return allNamespaces.filter((ns) =>
    ns.toLowerCase().includes(search),
  );
});

const filteredResources = computed(() => {
  const search = resourceSearch.value.trim().toLowerCase();

  if (!search) {
    return commonResources;
  }

  return commonResources.filter((r) =>
    r.toLowerCase().includes(search),
  );
});

const filteredExcludedResources = computed(() => {
  const search = excludedResourceSearch.value.trim().toLowerCase();

  if (!search) {
    return commonResources;
  }

  return commonResources.filter((r) =>
    r.toLowerCase().includes(search),
  );
});

const canSubmit = computed(() => {
  if (!form.name.trim()) {
    return false;
  }

  if (!form.backupName) {
    return false;
  }

  return true;
});

function validateName() {
  const name = form.name.trim();

  if (!name) {
    nameError.value = 'Restore name is required.';
    return false;
  }

  if (name.length > 63) {
    nameError.value =
      'Restore name must be 63 characters or less.';
    return false;
  }

  const validName =
    /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name);

  if (!validName) {
    nameError.value =
      'Use lowercase letters, numbers, and hyphens. The name must start and end with a letter or number.';
    return false;
  }

  nameError.value = '';
  return true;
}

function selectAllFiltered() {
  const selected = new Set(form.includedNamespaces);

  for (const namespace of filteredNamespaces.value) {
    selected.add(namespace);
  }

  form.includedNamespaces = Array.from(selected);
}

function clearAllNamespaces() {
  form.includedNamespaces = [];
}

function removeNamespace(namespace: string) {
  form.includedNamespaces =
    form.includedNamespaces.filter(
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

function selectAllResources() {
  const selected = new Set(form.includedResources);

  for (const resource of filteredResources.value) {
    selected.add(resource);
  }

  form.includedResources = Array.from(selected);
}

function clearAllResources() {
  form.includedResources = [];
}

function removeResource(resource: string) {
  form.includedResources = form.includedResources.filter(
    (item) => item !== resource,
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

async function loadBackups() {
  loadingBackups.value = true;
  errorMessage.value = '';

  try {
    const response = await fetch('/api/backups');

    if (!response.ok) {
      throw new Error(
        `Failed to load backups (${response.status})`,
      );
    }

    backups.value = await response.json();
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'Failed to load backups.';
  } finally {
    loadingBackups.value = false;
  }
}

function reviewRestore() {
  errorMessage.value = '';

  if (!validateName()) {
    return;
  }

  if (!canSubmit.value) {
    if (!form.backupName) {
      errorMessage.value = 'Select a backup.';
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

async function createRestore() {
  submitting.value = true;
  errorMessage.value = '';

  try {
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      backupName: form.backupName,
    };

    if (
      namespaceMappingMode.value === 'map' &&
      Object.keys(form.namespaceMapping).length > 0
    ) {
      payload.namespaceMapping =
        form.namespaceMapping;
    }

    if (form.includedNamespaces.length > 0) {
      payload.includedNamespaces =
        form.includedNamespaces;
    }

    if (form.excludedNamespaces.length > 0) {
      payload.excludedNamespaces =
        form.excludedNamespaces;
    }

    if (form.includedResources.length > 0) {
      payload.includedResources =
        form.includedResources;
    }

    if (form.excludedResources.length > 0) {
      payload.excludedResources =
        form.excludedResources;
    }

    if (form.labelSelector.trim()) {
      payload.labelSelector = form.labelSelector.trim();
    }

    payload.restoreVolumes = form.restoreVolumes;
    payload.replacePolicies = form.replacePolicies;
    payload.restoreTimeout = form.restoreTimeout;

    if (form.postRestoreHooks.trim()) {
      payload.postRestoreHooks = form.postRestoreHooks
        .split('\n')
        .map(h => h.trim())
        .filter(h => h.length > 0);
    }

    const response = await fetch('/api/restores', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      const message = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message;

      throw new Error(
        message ??
          `Failed to create restore (${response.status})`,
      );
    }

    showConfirmation.value = false;
    createdYaml.value = generateRestoreYaml();
    showYamlModal.value = true;
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'Failed to create restore.';
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  router.push({
    name: 'restores',
  });
}

function generateRestoreYaml(): string {
  const spec: Record<string, unknown> = {
    backupName: form.backupName,
    restoreVolumes: form.restoreVolumes,
    replacePolicies: form.replacePolicies,
  };

  if (namespaceMappingMode.value === 'map' && Object.keys(form.namespaceMapping).length > 0) {
    spec.namespaceMapping = form.namespaceMapping;
  }

  if (form.includedNamespaces.length > 0) {
    spec.includedNamespaces = form.includedNamespaces;
  }

  if (form.excludedNamespaces.length > 0) {
    spec.excludedNamespaces = form.excludedNamespaces;
  }

  if (form.includedResources.length > 0) {
    spec.includedResources = form.includedResources;
  }

  if (form.excludedResources.length > 0) {
    spec.excludedResources = form.excludedResources;
  }

  if (form.labelSelector.trim()) {
    spec.labelSelector = form.labelSelector.trim();
  }

  if (form.restoreTimeout) {
    spec.restoreTimeout = `${form.restoreTimeout}m`;
  }

  const yaml = `apiVersion: velero.io/v1
kind: Restore
metadata:
  name: ${form.name.trim()}
  namespace: velero
spec:
  backupName: ${spec.backupName}
  restoreVolumes: ${spec.restoreVolumes}
  replacePolicies: ${spec.replacePolicies}
${spec.namespaceMapping ? `  namespaceMapping: ${JSON.stringify(spec.namespaceMapping)}` : ''}
${spec.includedNamespaces ? `  includedNamespaces: ${JSON.stringify(spec.includedNamespaces)}` : ''}
${spec.excludedNamespaces ? `  excludedNamespaces: ${JSON.stringify(spec.excludedNamespaces)}` : ''}
${spec.includedResources ? `  includedResources: ${JSON.stringify(spec.includedResources)}` : ''}
${spec.excludedResources ? `  excludedResources: ${JSON.stringify(spec.excludedResources)}` : ''}
${spec.labelSelector ? `  labelSelector: ${spec.labelSelector}` : ''}
${spec.restoreTimeout ? `  restoreTimeout: ${spec.restoreTimeout}` : ''}`;

  return yaml;
}

function closeYamlModal() {
  showYamlModal.value = false;
  setTimeout(() => {
    router.push({ name: 'restores' });
  }, 100);
}

onMounted(() => {
  loadBackups();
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

.inline-checkbox {
  margin: 0;
  font-size: 13px;
  flex: 0 0 auto;
}

.mapping-section {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px;
  background: #ffffff;
  margin-top: 6px;
}

.section-hint {
  margin: 0 0 8px;
  color: #64748b;
  font-size: 12px;
}

.mapping-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mapping-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: #f8fafc;
  border-radius: 6px;
  font-size: 12px;
}

.mapping-source,
.mapping-target {
  flex: 1;
}

.mapping-source .label,
.mapping-target .label {
  display: block;
  color: #64748b;
  font-size: 10px;
  font-weight: 600;
  margin-bottom: 2px;
}

.mapping-source .value {
  display: block;
  color: #0f172a;
  font-size: 12px;
  font-weight: 500;
}

.mapping-target input {
  width: 100%;
  font-size: 12px;
  padding: 6px 8px;
}

.mapping-arrow {
  color: #cbd5e1;
  font-weight: 600;
  flex-shrink: 0;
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

.mapping-display {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 4px;
}

.mapping-item {
  background: #f1f5f9;
  padding: 6px 8px;
  border-radius: 3px;
  color: #475569;
  font-size: 11px;
  font-family: monospace;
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

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 18px;
  border-top: 1px solid #e2e8f0;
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

  .advanced-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .quick-settings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
