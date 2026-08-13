<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

interface Schedule {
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

const schedules = ref<Schedule[]>([]);
const loading = ref(true);
const error = ref('');
const search = ref('');
const statusFilter = ref('All');

const fetchSchedules = async () => {
  loading.value = true;
  error.value = '';

  try {
    const response = await fetch('/api/schedules');

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    schedules.value = await response.json();
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Failed to load schedules';
  } finally {
    loading.value = false;
  }
};

const filteredSchedules = computed(() => {
  const query = search.value.trim().toLowerCase();

  return schedules.value.filter((schedule) => {
    const matchesSearch =
      !query ||
      schedule.name.toLowerCase().includes(query) ||
      schedule.namespace.toLowerCase().includes(query);

    const matchesStatus =
      statusFilter.value === 'All' ||
      (statusFilter.value === 'Active' && !schedule.paused) ||
      (statusFilter.value === 'Paused' && schedule.paused);

    return matchesSearch && matchesStatus;
  });
});

const activeCount = computed(
  () => schedules.value.filter((s) => !s.paused).length,
);

const pausedCount = computed(
  () => schedules.value.filter((s) => s.paused).length,
);

const formatDate = (value?: string) => {
  if (!value) return '-';

  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
};

const statusClass = (paused: boolean) => {
  return paused ? 'status-paused' : 'status-active';
};

const statusText = (paused: boolean) => {
  return paused ? 'Paused' : 'Active';
};

const openSchedule = (name: string) => {
  router.push(`/schedules/${encodeURIComponent(name)}`);
};

const goToCreate = () => {
  router.push({ name: 'create-schedule' });
};

onMounted(fetchSchedules);
</script>

<template>
  <section>
    <div class="page-header">
      <div>
        <div class="eyebrow">VELERO</div>
        <h1>Schedules</h1>
        <p>Monitor scheduled backup jobs and their latest runs.</p>
      </div>

      <div class="page-actions">
        <button class="primary-button" @click="goToCreate">
          + Create Schedule
        </button>

        <button class="refresh-button" @click="fetchSchedules">
          ↻ Refresh
        </button>
      </div>
    </div>

    <!-- Summary -->
    <div class="schedule-stats">
      <div class="stat-card">
        <span>Total Schedules</span>
        <strong>{{ schedules.length }}</strong>
      </div>

      <div class="stat-card">
        <span>Active</span>
        <strong>{{ activeCount }}</strong>
      </div>

      <div class="stat-card">
        <span>Paused</span>
        <strong>{{ pausedCount }}</strong>
      </div>
    </div>

    <!-- Filters -->
    <div class="schedule-toolbar card">
      <div class="search-box">
        <span>⌕</span>
        <input
          v-model="search"
          type="search"
          placeholder="Search schedule name or namespace..."
        />
      </div>

      <select v-model="statusFilter">
        <option>All</option>
        <option>Active</option>
        <option>Paused</option>
      </select>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="state-card card">
      <div class="spinner"></div>
      <p>Loading schedules...</p>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="state-card card error-state">
      <strong>Unable to load schedules</strong>
      <p>{{ error }}</p>
      <button class="refresh-button" @click="fetchSchedules">
        Try again
      </button>
    </div>

    <!-- Empty -->
    <div v-else-if="filteredSchedules.length === 0" class="state-card card">
      <div class="empty-icon">◷</div>
      <h2>No schedules found</h2>
      <p>
        {{
          search || statusFilter !== 'All'
            ? 'Try changing your search or filter.'
            : 'No backup schedules have been created yet.'
        }}
      </p>
    </div>

    <!-- Table -->
    <div v-else class="table-card card">
      <table>
        <thead>
          <tr>
            <th>SCHEDULE</th>
            <th>STATUS</th>
            <th>CRON EXPRESSION</th>
            <th>LAST BACKUP</th>
            <th>NEXT BACKUP</th>
          </tr>
        </thead>

        <tbody>
          <tr
            v-for="schedule in filteredSchedules"
            :key="schedule.name"
            class="schedule-row"
            @click="openSchedule(schedule.name)"
          >
            <td>
              <div class="schedule-name">
                <strong>{{ schedule.name }}</strong>
                <span>{{ schedule.namespace }}</span>
              </div>
            </td>

            <td>
              <span
                class="status-badge"
                :class="statusClass(schedule.paused)"
              >
                <span class="status-dot"></span>
                {{ statusText(schedule.paused) }}
              </span>
            </td>

            <td>
              <span class="cron-expression">
                {{ schedule.schedule }}
              </span>
            </td>

            <td>
              <div class="last-backup">
                <div v-if="schedule.lastBackupName">
                  <strong>{{ schedule.lastBackupName }}</strong>
                  <span>{{ formatDate(schedule.lastBackupTime) }}</span>
                </div>
                <div v-else>
                  <span class="empty">No backups yet</span>
                </div>
              </div>
            </td>

            <td>
              <span class="next-backup">
                {{ formatDate(schedule.nextBackupTime) }}
              </span>
            </td>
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

.schedule-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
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

.primary-button {
  border: 0;
  background: #2563eb;
  color: #fff;
  border-radius: 8px;
  padding: 9px 16px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.primary-button:hover {
  background: #1d4ed8;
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

.schedule-toolbar {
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

.schedule-toolbar select {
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
}

.schedule-row {
  cursor: pointer;
  transition: background 0.12s ease;
}

.schedule-row:hover {
  background: #f8fafc;
}

.schedule-row:last-child td {
  border-bottom: 0;
}

.schedule-name strong {
  display: block;
  color: #24344f;
  font-size: 13px;
}

.schedule-name span {
  display: block;
  color: #8a98ac;
  font-size: 11px;
  margin-top: 4px;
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

.status-active {
  background: #ecfdf3;
  color: #15803d;
}

.status-paused {
  background: #f1f5f9;
  color: #64748b;
}

.status-badge .status-dot {
  width: 6px;
  height: 6px;
  background: currentColor;
  border-radius: 50%;
}

.cron-expression {
  background: #f1f5f9;
  padding: 4px 8px;
  border-radius: 5px;
  color: #52647f;
  font-size: 11px;
  font-family: monospace;
}

.last-backup {
  font-size: 11px;
}

.last-backup strong {
  display: block;
  color: #24344f;
  margin-bottom: 2px;
}

.last-backup span {
  display: block;
  color: #8a98ac;
  font-size: 10px;
}

.last-backup .empty {
  color: #cbd5e1;
  font-style: italic;
}

.next-backup {
  color: #34445e;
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
  .schedule-stats {
    grid-template-columns: repeat(2, 1fr);
  }

  .table-card {
    overflow-x: auto;
  }
}

@media (max-width: 768px) {
  .schedule-stats {
    grid-template-columns: 1fr;
  }

  .page-actions {
    flex-direction: column;
    width: 100%;
  }

  .primary-button,
  .refresh-button {
    width: 100%;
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
