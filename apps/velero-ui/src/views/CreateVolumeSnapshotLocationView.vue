<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { useRouter } from 'vue-router';
import YamlViewer from '../components/YamlViewer.vue';

const router = useRouter();

const submitting = ref(false);
const errorMessage = ref('');
const showConfirmation = ref(false);
const nameError = ref('');
const showYamlModal = ref(false);
const createdYaml = ref('');

const snapshotProviders = ['aws', 'gcp', 'azure', 'csi'];

const form = reactive({
  name: '',
  snapshotProvider: 'aws',
  config: '',
});

const canSubmit = computed(() => {
  return form.name.trim() && form.snapshotProvider;
});

function validateName() {
  const name = form.name.trim();

  if (!name) {
    nameError.value = 'Location name is required.';
    return false;
  }

  if (name.length > 63) {
    nameError.value = 'Location name must be 63 characters or less.';
    return false;
  }

  const validName = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name);

  if (!validName) {
    nameError.value =
      'Use lowercase letters, numbers, and hyphens. Must start and end with a letter or number.';
    return false;
  }

  nameError.value = '';
  return true;
}

function reviewLocation() {
  errorMessage.value = '';

  if (!validateName()) {
    return;
  }

  if (!canSubmit.value) {
    errorMessage.value = 'Please fill in all required fields.';
    return;
  }

  showConfirmation.value = true;
}

function cancelConfirmation() {
  if (!submitting.value) {
    showConfirmation.value = false;
  }
}

async function createLocation() {
  submitting.value = true;
  errorMessage.value = '';

  try {
    const configObj: Record<string, string> = {};

    // Parse config if provided
    if (form.config.trim()) {
      const lines = form.config.trim().split('\n');
      for (const line of lines) {
        const [key, value] = line.split('=');
        if (key && value) {
          configObj[key.trim()] = value.trim();
        }
      }
    }

    const locationObject = {
      apiVersion: 'velero.io/v1',
      kind: 'VolumeSnapshotLocation',
      metadata: {
        name: form.name.trim(),
        namespace: 'velero',
      },
      spec: {
        provider: form.snapshotProvider,
        ...(Object.keys(configObj).length > 0 ? { config: configObj } : {}),
      },
    };

    const response = await fetch('/api/volume-snapshot-locations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(locationObject),
    });

    const data = await response.json();

    if (!response.ok) {
      const message = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message;

      throw new Error(
        message ?? `Failed to create location (${response.status})`,
      );
    }

    showConfirmation.value = false;
    createdYaml.value = generateSnapshotLocationYaml();
    showYamlModal.value = true;
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : 'Failed to create location.';
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  router.push('/volume-snapshot-locations');
}

function generateSnapshotLocationYaml(): string {
  const configObj: Record<string, string> = {};

  // Parse config if provided
  if (form.config.trim()) {
    const lines = form.config.trim().split('\n');
    for (const line of lines) {
      const [key, value] = line.split('=');
      if (key && value) {
        configObj[key.trim()] = value.trim();
      }
    }
  }

  const spec: Record<string, unknown> = {
    provider: form.snapshotProvider,
  };

  if (Object.keys(configObj).length > 0) {
    spec.config = configObj;
  }

  const configYaml = Object.keys(configObj).length > 0
    ? `  config:\n${Object.entries(configObj)
      .map(([key, value]) => `    ${key}: ${value}`)
      .join('\n')}`
    : '';

  const yaml = `apiVersion: velero.io/v1
kind: VolumeSnapshotLocation
metadata:
  name: ${form.name.trim()}
  namespace: velero
spec:
  provider: ${spec.provider}
${configYaml}`;

  return yaml;
}

function closeYamlModal() {
  showYamlModal.value = false;
  setTimeout(() => {
    router.push('/volume-snapshot-locations');
  }, 100);
}
</script>

<template>
  <main class="page">
    <div class="header">
      <div>
        <button class="back-button" type="button" @click="cancel">
          ← Back to Volume Snapshots
        </button>

        <h1>Create Volume Snapshot Location</h1>
        <p>Add a new volume snapshot location to your Velero configuration.</p>
      </div>
    </div>

    <section class="card">
      <form @submit.prevent="reviewLocation">
        <!-- Row 1: Name + Provider -->
        <div class="form-row">
          <div class="field">
            <label for="name">Location Name</label>

            <input
              id="name"
              v-model="form.name"
              type="text"
              placeholder="my-snapshot-location"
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

          <div class="field">
            <label for="provider">Snapshot Provider</label>

            <select
              id="provider"
              v-model="form.snapshotProvider"
              :disabled="submitting"
            >
              <option value="aws">AWS EBS</option>
              <option value="gcp">Google Cloud Snapshots</option>
              <option value="azure">Azure Snapshots</option>
              <option value="csi">CSI Snapshots</option>
            </select>

            <span class="hint">
              Select your provider
            </span>
          </div>
        </div>

        <!-- Configuration -->
        <div class="field">
          <label for="config">Configuration (Optional)</label>

          <textarea
            id="config"
            v-model="form.config"
            placeholder="key1=value1
key2=value2"
            :disabled="submitting"
            rows="4"
          ></textarea>

          <span class="hint">
            Provider-specific config (key=value per line)
          </span>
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
            {{ submitting ? 'Creating...' : 'Review Location' }}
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
            <h2>Confirm Volume Snapshot Location</h2>
            <p>Review the configuration before creating.</p>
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
            <span>Snapshot Provider</span>
            <strong>{{ form.snapshotProvider }}</strong>
          </div>

          <div v-if="form.config.trim()" class="review-row">
            <span>Configuration</span>
            <div class="config-display">
              <div
                v-for="(line, idx) in form.config
                  .trim()
                  .split('\n')
                  .filter((l) => l.trim())"
                :key="idx"
                class="config-item"
              >
                {{ line }}
              </div>
            </div>
          </div>
        </div>

        <div class="modal-warning">
          This will create a new Velero volume snapshot location on the cluster.
        </div>

        <div v-if="errorMessage" class="error">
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
            @click="createLocation"
          >
            {{ submitting ? 'Creating...' : 'Create Location' }}
          </button>
        </div>
      </div>
    </div>

    <!-- YAML Viewer Modal -->
    <YamlViewer
      :is-open="showYamlModal"
      title="Volume Snapshot Location Created"
      :yaml="createdYaml"
      :resource-name="form.name.trim()"
      @close="closeYamlModal"
    />
  </main>
</template>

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

/* Grid Layout */
.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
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
  font-size: 13px;
}

input[type='text'],
select,
textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 13px;
  background: #ffffff;
  color: #0f172a;
  font-family: inherit;
}

input[type='text']:focus,
select:focus,
textarea:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
}

textarea {
  resize: vertical;
  font-family: 'Monaco', 'Menlo', 'Consolas', monospace;
  font-size: 12px;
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

.error {
  padding: 10px;
  border: 1px solid #fecaca;
  border-radius: 6px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12px;
  margin: 12px 0;
}

.actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
}

.primary,
.secondary {
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary {
  background: #2563eb;
  border: 0;
  color: #ffffff;
}

.primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.secondary {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.secondary:hover:not(:disabled) {
  background: #f8fafc;
}

.secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
  flex-shrink: 0;
}

.review-row strong {
  color: #0f172a;
  font-weight: 600;
}

.config-display {
  flex: 1;
}

.config-item {
  background: #f1f5f9;
  padding: 6px 8px;
  border-radius: 3px;
  font-family: monospace;
  font-size: 11px;
  color: #475569;
  margin-bottom: 4px;
}

.config-item:last-child {
  margin-bottom: 0;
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

/* Responsive */
@media (max-width: 600px) {
  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>
