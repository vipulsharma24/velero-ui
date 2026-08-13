<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import YamlViewer from '../components/YamlViewer.vue';

const router = useRouter();

const submitting = ref(false);
const errorMessage = ref('');
const showConfirmation = ref(false);
const nameError = ref('');
const showYamlModal = ref(false);
const createdYaml = ref('');

const providers = ['aws', 'gcs', 'azure', 'ibm'];

const form = reactive({
  name: '',
  provider: 'aws',
  bucket: '',
  prefix: '',
  region: '',
  accessKey: '',
  secretKey: '',
});

const canSubmit = computed(() => {
  return form.name.trim() && form.bucket.trim();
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
    const locationObject = {
      apiVersion: 'velero.io/v1',
      kind: 'BackupStorageLocation',
      metadata: {
        name: form.name.trim(),
        namespace: 'velero',
      },
      spec: {
        provider: form.provider,
        objectStorage: {
          bucket: form.bucket.trim(),
          ...(form.prefix ? { prefix: form.prefix.trim() } : {}),
        },
        ...(form.region ? { config: { region: form.region.trim() } } : {}),
      },
    };

    const response = await fetch('/api/backup-storage-locations', {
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
    createdYaml.value = generateStorageLocationYaml();
    showYamlModal.value = true;
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : 'Failed to create location.';
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  router.push('/backup-storage-locations');
}

function generateStorageLocationYaml(): string {
  const spec: Record<string, unknown> = {
    provider: form.provider,
    objectStorage: {
      bucket: form.bucket.trim(),
    },
  };

  if (form.prefix) {
    (spec.objectStorage as Record<string, unknown>).prefix = form.prefix.trim();
  }

  if (form.region) {
    spec.config = { region: form.region.trim() };
  }

  const yaml = `apiVersion: velero.io/v1
kind: BackupStorageLocation
metadata:
  name: ${form.name.trim()}
  namespace: velero
spec:
  provider: ${spec.provider}
  objectStorage:
    bucket: ${(spec.objectStorage as Record<string, unknown>).bucket}
${(spec.objectStorage as Record<string, unknown>).prefix ? `    prefix: ${(spec.objectStorage as Record<string, unknown>).prefix}` : ''}
${form.region ? `  config:
    region: ${form.region.trim()}` : ''}`;

  return yaml;
}

function closeYamlModal() {
  showYamlModal.value = false;
  setTimeout(() => {
    router.push('/backup-storage-locations');
  }, 100);
}
</script>

<template>
  <main class="page">
    <div class="header">
      <div>
        <button class="back-button" type="button" @click="cancel">
          ← Back to Backup Storage
        </button>

        <h1>Create Backup Storage Location</h1>
        <p>Add a new backup storage location to your Velero configuration.</p>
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
              placeholder="my-backup-location"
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
            <label for="provider">Cloud Provider</label>

            <select
              id="provider"
              v-model="form.provider"
              :disabled="submitting"
            >
              <option value="aws">Amazon S3 (AWS)</option>
              <option value="gcs">Google Cloud Storage (GCS)</option>
              <option value="azure">Azure Blob Storage</option>
              <option value="ibm">IBM Cloud Object Storage</option>
            </select>

            <span class="hint">
              Select your cloud provider
            </span>
          </div>
        </div>

        <!-- Row 2: Bucket + Region -->
        <div class="form-row">
          <div class="field">
            <label for="bucket">Bucket Name</label>

            <input
              id="bucket"
              v-model="form.bucket"
              type="text"
              placeholder="my-backup-bucket"
              required
              :disabled="submitting"
            />

            <span class="hint">
              Cloud storage bucket name
            </span>
          </div>

          <div class="field">
            <label for="region">Region (Optional)</label>

            <input
              id="region"
              v-model="form.region"
              type="text"
              placeholder="us-west-2"
              :disabled="submitting"
            />

            <span class="hint">
              Cloud region for the bucket
            </span>
          </div>
        </div>

        <!-- Prefix -->
        <div class="field">
          <label for="prefix">Prefix (Optional)</label>

          <input
            id="prefix"
            v-model="form.prefix"
            type="text"
            placeholder="backups/velero"
            :disabled="submitting"
          />

          <span class="hint">
            Path prefix within bucket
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
            <h2>Confirm Backup Storage Location</h2>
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
            <span>Provider</span>
            <strong>{{ form.provider }}</strong>
          </div>

          <div class="review-row">
            <span>Bucket</span>
            <strong>{{ form.bucket.trim() }}</strong>
          </div>

          <div v-if="form.prefix" class="review-row">
            <span>Prefix</span>
            <strong>{{ form.prefix.trim() }}</strong>
          </div>

          <div v-if="form.region" class="review-row">
            <span>Region</span>
            <strong>{{ form.region.trim() }}</strong>
          </div>
        </div>

        <div class="modal-warning">
          This will create a new Velero backup storage location on the cluster.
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
      title="Storage Location Created"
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
}

.review-row strong {
  color: #0f172a;
  font-weight: 600;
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
