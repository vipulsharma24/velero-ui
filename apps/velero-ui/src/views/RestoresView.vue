<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

interface Restore {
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

const router = useRouter();

const restores = ref<Restore[]>([]);
const loading = ref(true);
const error = ref('');
const search = ref('');
const statusFilter = ref('All');

const fetchRestores = async () => {
  loading.value = true;
  error.value = '';

  try {
    const response = await fetch('/api/restores');

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    restores.value = await response.json();
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Failed to load restores';
  } finally {
    loading.value = false;
  }
};

const filteredRestores = computed(() => {
  const query = search.value.trim().toLowerCase();

  return restores.value.filter((restore) => {
    const matchesSearch =
      !query ||
      restore.name.toLowerCase().includes(query) ||
      restore.backupName.toLowerCase().includes(query) ||
      restore.namespace.toLowerCase().includes(query);

    const matchesStatus =
      statusFilter.value === 'All' ||
      restore.status === statusFilter.value;

    return matchesSearch && matchesStatus;
  });
});

const completedCount = computed(
  () => restores.value.filter((restore) => restore.status === 'Completed').length,
);

const failedCount = computed(
  () =>
    restores.value.filter(
      (restore) =>
        restore.status === 'Failed' ||
        restore.status === 'FailedValidation',
    ).length,
);

const runningCount = computed(
  () =>
    restores.value.filter(
      (restore) =>
        restore.status === 'InProgress' ||
        restore.status === 'In Progress',
    ).length,
);

const formatDate = (value?: string) => {
  if (!value) return '-';

  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
};

const progress = (restore: Restore) => {
  if (!restore.totalItems) return 0;

  return Math.min(
    100,
    Math.round((restore.itemsRestored / restore.totalItems) * 100),
  );
};

const statusClass = (status: string) => {
  switch (status.toLowerCase()) {
    case 'completed':
      return 'status-completed';
    case 'failed':
    case 'failedvalidation':
      return 'status-failed';
    case 'inprogress':
    case 'in progress':
      return 'status-running';
    default:
      return 'status-unknown';
  }
};

const openRestore = (name: string) => {
  router.push(`/restores/${encodeURIComponent(name)}`);
};

const createRestore = () => {
  router.push('/restores/create');
};

onMounted(fetchRestores);
</script>

<template>
  <section>
    <div class="page-header">
      <div>
        <div class="eyebrow">VELERO</div>
        <h1>Restores</h1>
        <p>Monitor restore operations across the connected cluster.</p>
      </div>

      <div class="page-actions">
        <button class="create-button" @click="createRestore">
          + Create Restore
        </button>
        <button class="refresh-button" @click="fetchRestores">
          ↻ Refresh
        </button>
      </div>
    </div>

    <!-- Summary -->
    <div class="restore-stats">
      <div class="stat-card">
        <span>Total Restores</span>
        <strong>{{ restores.length }}</strong>
      </div>

      <div class="stat-card">
        <span>Completed</span>
        <strong>{{ completedCount }}</strong>
      </div>

      <div class="stat-card">
        <span>Failed</span>
        <strong>{{ failedCount }}</strong>
      </div>

      <div class="stat-card">
        <span>In Progress</span>
        <strong>{{ runningCount }}</strong>
      </div>
    </div>

    <!-- Filters -->
    <div class="restore-toolbar card">
      <div class="search-box">
        <span>⌕</span>
        <input
          v-model="search"
          type="search"
          placeholder="Search restore name, backup, or namespace..."
        />
      </div>

      <select v-model="statusFilter">
        <option>All</option>
        <option>Completed</option>
        <option>Failed</option>
        <option>FailedValidation</option>
        <option>InProgress</option>
      </select>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="state-card card">
      <div class="spinner"></div>
      <p>Loading restores...</p>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="state-card card error-state">
      <strong>Unable to load restores</strong>
      <p>{{ error }}</p>
      <button class="refresh-button" @click="fetchRestores">
        Try again
      </button>
    </div>

    <!-- Empty -->
    <div v-else-if="filteredRestores.length === 0" class="state-card card">
      <div class="empty-icon">↻</div>
      <h2>No restores found</h2>
      <p>
        {{
          search || statusFilter !== 'All'
            ? 'Try changing your search or filter.'
            : 'There are no Velero restores in this namespace.'
        }}
      </p>
    </div>

    <!-- Table -->
    <div v-else class="table-card card">
      <table>
        <thead>
          <tr>
            <th>RESTORE</th>
            <th>SOURCE BACKUP</th>
            <th>STATUS</th>
            <th>ITEMS</th>
            <th>CREATED</th>
            <th>COMPLETED</th>
          </tr>
        </thead>

        <tbody>
          <tr
            v-for="restore in filteredRestores"
            :key="restore.name"
            class="restore-row"
            @click="openRestore(restore.name)"
          >
            <td>
              <div class="restore-name">
                <strong>{{ restore.name }}</strong>
                <span>{{ restore.namespace }}</span>
              </div>
            </td>

            <td>
              <span class="backup-ref">
                {{ restore.backupName }}
              </span>
            </td>

            <td>
              <span
                class="status-badge"
                :class="statusClass(restore.status)"
              >
                <span class="status-dot"></span>
                {{ restore.status }}
              </span>
            </td>

            <td>
              <div class="items-cell">
                <strong>
                  {{ restore.itemsRestored }} / {{ restore.totalItems }}
                </strong>
                <div class="progress-track">
                  <div
                    class="progress-bar"
                    :style="{ width: `${progress(restore)}%` }"
                  ></div>
                </div>
              </div>
            </td>

            <td>{{ formatDate(restore.createdAt) }}</td>

            <td>{{ formatDate(restore.completedAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
section {
  width: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  margin-bottom: 2rem;
  background: white;
  padding: 2rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.page-header > div:first-child {
  flex: 1;
}

.page-header .eyebrow {
  margin: 0;
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 0.5rem;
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

.card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.restore-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 18px;
}

.stat-card {
  background: #fff;
  border: 1px solid #e0e6ef;
  border-radius: 12px;
  padding: 20px 22px;
}

.stat-card span {
  display: block;
  color: #71809a;
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 9px;
}

.stat-card strong {
  color: #14213d;
  font-size: 27px;
  letter-spacing: -0.03em;
}

.create-button {
  border: none;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: white;
  border-radius: 8px;
  padding: 10px 18px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
}

.create-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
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
}

.refresh-button:hover {
  background: #f5f7fb;
}

.restore-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px;
  margin-bottom: 16px;
}

.search-box {
  flex: 1;
  max-width: 500px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  color: #8795aa;
}

.search-box input {
  width: 100%;
  border: 0;
  outline: 0;
  color: #24344f;
  font-size: 13px;
  background: transparent;
}

.restore-toolbar select {
  min-width: 150px;
  border: 1px solid #d6deea;
  background: #fff;
  color: #34445e;
  border-radius: 8px;
  padding: 9px 12px;
  outline: 0;
}

.table-card {
  overflow: hidden;
}

table {
  width: 100%;
  border-collapse: collapse;
}

thead {
  background: #f8fafc;
}

th {
  text-align: left;
  padding: 13px 18px;
  color: #8290a5;
  font-size: 10px;
  letter-spacing: 0.08em;
  font-weight: 800;
  border-bottom: 1px solid #e5eaf2;
}

td {
  padding: 16px 18px;
  border-bottom: 1px solid #edf1f6;
  color: #596a83;
  font-size: 12px;
  white-space: nowrap;
}

.restore-row {
  cursor: pointer;
  transition: background 0.12s ease;
}

.restore-row:hover {
  background: #f8fafc;
}

.restore-row:last-child td {
  border-bottom: 0;
}

.restore-name strong {
  display: block;
  color: #24344f;
  font-size: 13px;
}

.restore-name span {
  display: block;
  color: #8a98ac;
  font-size: 11px;
  margin-top: 4px;
}

.backup-ref {
  display: inline-block;
  background: #f1f5f9;
  padding: 4px 8px;
  border-radius: 5px;
  color: #52647f;
  font-size: 11px;
  font-weight: 500;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px;
  border-radius: 999px;
  font-size: 11px;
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

.status-badge .status-dot {
  width: 6px;
  height: 6px;
}

.status-failed .status-dot {
  background: #dc2626;
}

.status-running .status-dot {
  background: #2563eb;
}

.status-unknown .status-dot {
  background: #64748b;
}

.items-cell strong {
  display: block;
  color: #34445e;
  font-size: 11px;
  margin-bottom: 6px;
}

.progress-track {
  width: 100px;
  height: 4px;
  background: #e8edf4;
  border-radius: 99px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: #334155;
  border-radius: 99px;
}

.state-card {
  min-height: 260px;
  display: grid;
  place-items: center;
  align-content: center;
  text-align: center;
  padding: 35px;
}

.state-card h2 {
  margin: 0;
  font-size: 18px;
}

.state-card p {
  color: #70819b;
  font-size: 13px;
}

.error-state strong {
  color: #dc2626;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #e2e8f0;
  border-top-color: #334155;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1200px) {
  .restore-stats {
    grid-template-columns: repeat(2, 1fr);
  }

  .table-card {
    overflow-x: auto;
  }
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.page-header h1 {
  margin: 0;
  font-size: 2rem;
}

.page-header p {
  margin: 0.5rem 0 0;
  color: #64748b;
}

.eyebrow {
  margin: 0 0 0.35rem;
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.page-actions {
  display: flex;
  gap: 8px;
}
</style>
