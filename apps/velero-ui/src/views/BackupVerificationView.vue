<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

interface VerificationStatus {
  name: string;
  status: string;
  phase: string;
  valid: boolean;
  itemsBackedUp: number;
  totalItems: number;
  completionTime?: string;
  createdAt?: string;
  failureReason?: string;
}

interface ValidationReport {
  name: string;
  status: string;
  validationErrors: string[];
  warnings?: string[];
  errors?: string[];
  resourcesIncluded: {
    namespaces: number;
    resources: number;
  };
  backupSize: string;
}

interface DryRunRestore {
  name: string;
  backupName: string;
  status: string;
  dryRun: boolean;
  createdAt?: string;
  completedAt?: string;
  itemsRestored: number;
  totalItems: number;
}

const route = useRoute();
const backupName = route.params.name as string;

const verification = ref<VerificationStatus | null>(null);
const validation = ref<ValidationReport | null>(null);
const dryRuns = ref<DryRunRestore[]>([]);
const loading = ref(true);
const error = ref('');
const verifying = ref(false);
const runningDryRun = ref(false);

const fetchVerification = async () => {
  try {
    const response = await fetch(
      `/api/backups/${encodeURIComponent(backupName)}/verify`,
    );
    if (!response.ok) throw new Error('Failed to fetch verification');
    verification.value = await response.json();
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to load verification';
  }
};

const fetchValidation = async () => {
  try {
    const response = await fetch(
      `/api/backups/${encodeURIComponent(backupName)}/validation`,
    );
    if (!response.ok) throw new Error('Failed to fetch validation');
    validation.value = await response.json();
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Failed to load validation';
  }
};

const fetchDryRuns = async () => {
  try {
    const response = await fetch(
      `/api/backups/${encodeURIComponent(backupName)}/dry-runs`,
    );
    if (!response.ok) throw new Error('Failed to fetch dry-runs');
    dryRuns.value = await response.json();
  } catch (err) {
    console.error('Failed to load dry-runs', err);
  }
};

const runDryRunRestore = async () => {
  runningDryRun.value = true;
  error.value = '';

  try {
    const response = await fetch(
      `/api/backups/${encodeURIComponent(backupName)}/dry-run`,
      {
        method: 'POST',
      },
    );

    if (!response.ok) throw new Error('Failed to create dry-run');

    const result = await response.json();
    alert(result.message || 'Dry-run restore initiated');

    await fetchDryRuns();
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Failed to create dry-run restore';
  } finally {
    runningDryRun.value = false;
  }
};

const loadAll = async () => {
  loading.value = true;
  error.value = '';

  try {
    await Promise.all([
      fetchVerification(),
      fetchValidation(),
      fetchDryRuns(),
    ]);
  } finally {
    loading.value = false;
  }
};

const formatDate = (value?: string) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
};

const integrityStatusClass = (valid: boolean) => {
  return valid ? 'status-valid' : 'status-invalid';
};

const dryRunStatusClass = (status: string) => {
  switch (status.toLowerCase()) {
    case 'completed':
      return 'status-completed';
    case 'failed':
      return 'status-failed';
    case 'inprogress':
    case 'in progress':
      return 'status-running';
    default:
      return 'status-unknown';
  }
};

const dryRunProgress = (dryRun: DryRunRestore) => {
  if (!dryRun.totalItems) return 0;
  return Math.min(
    100,
    Math.round((dryRun.itemsRestored / dryRun.totalItems) * 100),
  );
};

onMounted(loadAll);
</script>

<template>
  <section class="verification-section">
    <div class="page-header">
      <div>
        <div class="eyebrow">BACKUP VERIFICATION</div>
        <h1>Verify: {{ backupName }}</h1>
        <p>Validate backup integrity and test restore operations</p>
      </div>

      <div class="page-actions">
        <button class="refresh-button" @click="loadAll" :disabled="loading">
          ↻ Refresh
        </button>
      </div>
    </div>

    <!-- Error State -->
    <div v-if="error" class="alert alert-error">
      <strong>⚠️ Error</strong>
      <p>{{ error }}</p>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      <p>Loading verification details...</p>
    </div>

    <!-- Content -->
    <div v-else>
      <!-- Integrity Check Section -->
      <div class="verification-card card">
        <div class="card-header">
          <h2>🔍 Backup Integrity Check</h2>
        </div>

        <div v-if="verification" class="card-content">
          <div class="status-grid">
            <div class="status-item">
              <span class="label">Integrity Status</span>
              <span
                class="badge"
                :class="integrityStatusClass(verification.valid)"
              >
                {{ verification.valid ? '✓ Valid' : '✗ Invalid' }}
              </span>
            </div>

            <div class="status-item">
              <span class="label">Backup Phase</span>
              <span class="value">{{ verification.phase }}</span>
            </div>

            <div class="status-item">
              <span class="label">Items Backed Up</span>
              <span class="value">
                {{ verification.itemsBackedUp }} / {{ verification.totalItems }}
              </span>
            </div>

            <div class="status-item">
              <span class="label">Created</span>
              <span class="value">{{ formatDate(verification.createdAt) }}</span>
            </div>
          </div>

          <div v-if="verification.failureReason" class="failure-info">
            <strong>Failure Reason:</strong>
            <p>{{ verification.failureReason }}</p>
          </div>
        </div>
      </div>

      <!-- Validation Report Section -->
      <div class="verification-card card">
        <div class="card-header">
          <h2>📋 Validation Report</h2>
        </div>

        <div v-if="validation" class="card-content">
          <div class="status-grid">
            <div class="status-item">
              <span class="label">Validation Status</span>
              <span class="value">{{ validation.status }}</span>
            </div>

            <div class="status-item">
              <span class="label">Namespaces Included</span>
              <span class="value">{{ validation.resourcesIncluded.namespaces }}</span>
            </div>

            <div class="status-item">
              <span class="label">Resources Included</span>
              <span class="value">
                {{ validation.resourcesIncluded.resources }}
              </span>
            </div>

            <div class="status-item">
              <span class="label">Backup Size</span>
              <span class="value">{{ validation.backupSize }}</span>
            </div>
          </div>

          <div
            v-if="validation.validationErrors.length > 0"
            class="errors-section"
          >
            <h3>⚠️ Validation Errors</h3>
            <ul>
              <li v-for="(err, idx) in validation.validationErrors" :key="idx">
                {{ err }}
              </li>
            </ul>
          </div>

          <div v-if="validation.warnings?.length" class="warnings-section">
            <h3>⚡ Warnings</h3>
            <ul>
              <li v-for="(warn, idx) in validation.warnings" :key="idx">
                {{ warn }}
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Dry-Run Restore Section -->
      <div class="verification-card card">
        <div class="card-header">
          <h2>🧪 Dry-Run Restore Testing</h2>
          <p class="header-desc">
            Test restore without affecting production
          </p>
        </div>

        <div class="card-content">
          <div class="dry-run-intro">
            <p>
              Run a dry-run restore to validate the backup can be restored
              successfully. This will simulate the restore process without
              actually restoring any data.
            </p>
          </div>

          <button
            class="action-button primary"
            @click="runDryRunRestore"
            :disabled="runningDryRun"
          >
            {{ runningDryRun ? '⏳ Creating dry-run...' : '▶ Start Dry-Run' }}
          </button>

          <!-- Dry-Run History -->
          <div v-if="dryRuns.length > 0" class="dry-run-history">
            <h3>Dry-Run History</h3>

            <div v-for="dryRun in dryRuns" :key="dryRun.name" class="dry-run-item">
              <div class="dry-run-header">
                <div>
                  <strong>{{ dryRun.name }}</strong>
                  <span class="dry-run-date">
                    {{ formatDate(dryRun.createdAt) }}
                  </span>
                </div>

                <span
                  class="status-badge"
                  :class="dryRunStatusClass(dryRun.status)"
                >
                  {{ dryRun.status }}
                </span>
              </div>

              <div class="dry-run-progress">
                <div class="progress-info">
                  <span>Restored Items</span>
                  <strong>
                    {{ dryRun.itemsRestored }} / {{ dryRun.totalItems }}
                  </strong>
                </div>

                <div class="progress-track">
                  <div
                    class="progress-bar"
                    :style="{ width: `${dryRunProgress(dryRun)}%` }"
                  ></div>
                </div>
              </div>

              <div v-if="dryRun.completedAt" class="dry-run-completed">
                Completed: {{ formatDate(dryRun.completedAt) }}
              </div>
            </div>
          </div>

          <div v-else class="empty-state">
            <p>No dry-run restores yet. Create one to test this backup.</p>
          </div>
        </div>
      </div>

      <!-- Recommendations Section -->
      <div class="verification-card card">
        <div class="card-header">
          <h2>💡 Recommendations</h2>
        </div>

        <div class="card-content">
          <ul class="recommendations-list">
            <li v-if="verification?.valid" class="recommendation success">
              ✓ Backup integrity verified. Safe to restore.
            </li>

            <li v-else class="recommendation warning">
              ⚠️ Backup integrity check failed. Review validation errors
              before attempting restore.
            </li>

            <li class="recommendation info">
              Run a dry-run restore to test the backup in an isolated
              environment before restoring to production.
            </li>

            <li v-if="validation?.resourcesIncluded.resources === 0" class="recommendation warning">
              ⚠️ No resources were backed up. Verify backup configuration.
            </li>

            <li class="recommendation info">
              Keep this backup until you've verified it works in your
              environment.
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
section {
  width: 100%;
}

.verification-section {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  background: white;
  padding: 2rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.page-header > div:first-child {
  flex: 1;
}

.page-header .eyebrow {
  margin: 0 0 0.5rem;
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.page-header h1 {
  margin: 0;
  font-size: 1.875rem;
  font-weight: 700;
  color: #0f172a;
}

.page-header p {
  margin: 0.5rem 0 0;
  color: #64748b;
  font-size: 0.95rem;
}

.page-actions {
  display: flex;
  gap: 1rem;
  flex-shrink: 0;
}

.refresh-button {
  border: 1px solid #d6deea;
  background: #fff;
  color: #34445e;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.refresh-button:hover:not(:disabled) {
  background: #f5f7fb;
}

.refresh-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.alert {
  padding: 1rem;
  border-radius: 8px;
  border-left: 4px solid;
}

.alert-error {
  background: #fef2f2;
  border-left-color: #dc2626;
  color: #991b1b;
}

.alert strong {
  display: block;
  margin-bottom: 0.25rem;
}

.alert p {
  margin: 0;
  font-size: 0.9rem;
}

.loading-state {
  display: grid;
  place-items: center;
  padding: 3rem;
  background: white;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  text-align: center;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #e2e8f0;
  border-top-color: #334155;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.verification-card {
  display: flex;
  flex-direction: column;
}

.card-header {
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.card-header h2 {
  margin: 0 0 0.25rem;
  font-size: 1.1rem;
  color: #0f172a;
}

.header-desc {
  margin: 0;
  font-size: 0.85rem;
  color: #64748b;
}

.card-content {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.status-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.status-item .label {
  font-size: 0.8rem;
  color: #64748b;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.status-item .value {
  font-size: 0.95rem;
  color: #0f172a;
  font-weight: 500;
}

.status-item .badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 600;
  width: fit-content;
}

.status-valid {
  background: #ecfdf3;
  color: #15803d;
}

.status-invalid {
  background: #fef2f2;
  color: #dc2626;
}

.failure-info {
  background: #fef2f2;
  border-left: 4px solid #dc2626;
  padding: 1rem;
  border-radius: 6px;
}

.failure-info strong {
  color: #991b1b;
  display: block;
  margin-bottom: 0.5rem;
}

.failure-info p {
  margin: 0;
  color: #7f1d1d;
  font-size: 0.9rem;
}

.errors-section,
.warnings-section {
  background: #f8fafc;
  padding: 1rem;
  border-radius: 6px;
}

.errors-section h3,
.warnings-section h3 {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  color: #0f172a;
}

.errors-section ul,
.warnings-section ul {
  margin: 0;
  padding-left: 1.5rem;
  list-style: disc;
}

.errors-section li,
.warnings-section li {
  color: #475569;
  font-size: 0.85rem;
  margin-bottom: 0.5rem;
}

.dry-run-intro {
  background: #eff6ff;
  padding: 1rem;
  border-radius: 6px;
  border-left: 4px solid #2563eb;
}

.dry-run-intro p {
  margin: 0;
  color: #1e40af;
  font-size: 0.9rem;
  line-height: 1.5;
}

.action-button {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 0.9rem;
  width: fit-content;
}

.action-button.primary {
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: white;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
}

.action-button.primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
}

.action-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dry-run-history {
  margin-top: 1rem;
  border-top: 1px solid #e2e8f0;
  padding-top: 1.5rem;
}

.dry-run-history h3 {
  margin: 0 0 1rem;
  font-size: 0.95rem;
  color: #0f172a;
}

.dry-run-item {
  padding: 1rem;
  background: #f8fafc;
  border-radius: 6px;
  margin-bottom: 0.75rem;
}

.dry-run-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.75rem;
}

.dry-run-header strong {
  display: block;
  color: #0f172a;
  font-size: 0.9rem;
}

.dry-run-date {
  display: block;
  color: #64748b;
  font-size: 0.8rem;
  margin-top: 0.25rem;
}

.status-badge {
  display: inline-flex;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
}

.status-completed {
  background: #ecfdf3;
  color: #15803d;
}

.status-failed {
  background: #fef2f2;
  color: #dc2626;
}

.status-running {
  background: #eff6ff;
  color: #2563eb;
}

.status-unknown {
  background: #f1f5f9;
  color: #64748b;
}

.dry-run-progress {
  margin-bottom: 0.75rem;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.8rem;
  margin-bottom: 0.5rem;
}

.progress-info strong {
  color: #0f172a;
}

.progress-track {
  width: 100%;
  height: 4px;
  background: #e2e8f0;
  border-radius: 99px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #2563eb 0%, #1d4ed8 100%);
  border-radius: 99px;
  transition: width 0.3s ease;
}

.dry-run-completed {
  font-size: 0.8rem;
  color: #64748b;
}

.empty-state {
  text-align: center;
  padding: 1rem 0;
  color: #64748b;
}

.recommendations-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.recommendation {
  padding: 0.75rem 1rem;
  border-radius: 6px;
  font-size: 0.9rem;
  line-height: 1.5;
}

.recommendation.success {
  background: #ecfdf3;
  color: #15803d;
  border-left: 4px solid #15803d;
}

.recommendation.warning {
  background: #fef3c7;
  color: #92400e;
  border-left: 4px solid #f59e0b;
}

.recommendation.info {
  background: #e0e7ff;
  color: #3730a3;
  border-left: 4px solid #6366f1;
}

@media (max-width: 1200px) {
  .status-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .page-header {
    flex-direction: column;
    gap: 1rem;
  }

  .page-actions {
    width: 100%;
  }
}
</style>
