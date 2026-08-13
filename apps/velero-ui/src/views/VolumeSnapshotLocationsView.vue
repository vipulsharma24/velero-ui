<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

interface VolumeSnapshotLocation {
  name: string;
  phase: string;
  provider?: string;
  snapshotProvider?: string;
  bucket?: string;
  prefix?: string;
  region?: string;
  config?: Record<string, string>;
}

const locations = ref<VolumeSnapshotLocation[]>([]);
const loading = ref(true);
const error = ref('');
const search = ref('');

const fetchLocations = async () => {
  loading.value = true;
  error.value = '';

  try {
    const response = await fetch('/api/volume-snapshot-locations');

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    locations.value = await response.json();
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Failed to load volume snapshot locations';
  } finally {
    loading.value = false;
  }
};

const filteredLocations = computed(() => {
  const query = search.value.trim().toLowerCase();

  return locations.value.filter((location) => {
    return (
      !query ||
      location.name.toLowerCase().includes(query) ||
      location.snapshotProvider?.toLowerCase().includes(query) ||
      location.provider?.toLowerCase().includes(query)
    );
  });
});

const availableCount = computed(
  () => locations.value.filter((l) => l.phase === 'Available').length,
);

const unavailableCount = computed(
  () => locations.value.filter((l) => l.phase !== 'Available').length,
);

const statusClass = (phase: string) => {
  switch (phase?.toLowerCase()) {
    case 'available':
      return 'status-available';
    case 'unavailable':
      return 'status-unavailable';
    default:
      return 'status-unknown';
  }
};

const createLocation = () => {
  router.push('/volume-snapshot-locations/create');
};

onMounted(fetchLocations);
</script>

<template>
  <section>
    <div class="page-header">
      <div>
        <div class="eyebrow">VELERO</div>
        <h1>Volume Snapshot Locations</h1>
        <p>Configure and manage volume snapshot storage locations.</p>
      </div>

      <div class="page-actions">
        <button class="refresh-button" @click="fetchLocations">
          ↻ Refresh
        </button>
        <button class="create-button" @click="createLocation">
          + Create Location
        </button>
      </div>
    </div>

    <!-- Summary -->
    <div class="storage-stats">
      <div class="stat-card">
        <span>Total Locations</span>
        <strong>{{ locations.length }}</strong>
      </div>

      <div class="stat-card">
        <span>Available</span>
        <strong class="available">{{ availableCount }}</strong>
      </div>

      <div class="stat-card">
        <span>Unavailable</span>
        <strong class="unavailable">{{ unavailableCount }}</strong>
      </div>
    </div>

    <!-- Search -->
    <div class="storage-toolbar card">
      <div class="search-box">
        <span>⌕</span>
        <input
          v-model="search"
          type="search"
          placeholder="Search location name, provider..."
        />
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="state-card card">
      <div class="spinner"></div>
      <p>Loading volume snapshot locations...</p>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="state-card card error-state">
      <strong>Unable to load volume snapshot locations</strong>
      <p>{{ error }}</p>
      <button class="refresh-button" @click="fetchLocations">
        Try again
      </button>
    </div>

    <!-- Empty -->
    <div v-else-if="filteredLocations.length === 0" class="state-card card">
      <div class="empty-icon">◫</div>
      <h2>No volume snapshot locations found</h2>
      <p>
        {{
          search
            ? 'Try adjusting your search.'
            : 'No Velero volume snapshot locations are configured.'
        }}
      </p>
    </div>

    <!-- Grid -->
    <div v-else class="locations-grid">
      <div
        v-for="location in filteredLocations"
        :key="location.name"
        class="location-card card"
      >
        <!-- Header -->
        <div class="card-header">
          <div>
            <h3>{{ location.name }}</h3>
            <p v-if="location.snapshotProvider" class="provider">
              {{ location.snapshotProvider }}
            </p>
            <p v-else-if="location.provider" class="provider">
              {{ location.provider }}
            </p>
          </div>

          <span :class="['status-badge', statusClass(location.phase)]">
            <span class="status-dot"></span>
            {{ location.phase }}
          </span>
        </div>

        <!-- Details -->
        <div class="card-details">
          <div v-if="location.bucket" class="detail-row">
            <span class="label">Bucket</span>
            <span class="value">{{ location.bucket }}</span>
          </div>

          <div v-if="location.prefix" class="detail-row">
            <span class="label">Prefix</span>
            <span class="value">{{ location.prefix }}</span>
          </div>

          <div v-if="location.region" class="detail-row">
            <span class="label">Region</span>
            <span class="value">{{ location.region }}</span>
          </div>

          <div v-if="!location.bucket && !location.prefix && !location.region" class="no-details">
            No additional details available
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.storage-stats {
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

.stat-card strong.available {
  color: #15803d;
}

.stat-card strong.unavailable {
  color: #dc2626;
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

.create-button {
  border: 1px solid #8b5cf6;
  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
  color: #fff;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.create-button:hover {
  box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3);
  transform: translateY(-1px);
}

.storage-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  margin-bottom: 16px;
}

.search-box {
  flex: 1;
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

.locations-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 16px;
}

.location-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: box-shadow 0.2s ease;
}

.location-card:hover {
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.1);
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px;
  border-bottom: 1px solid #e2e8f0;
}

.card-header h3 {
  margin: 0;
  font-size: 16px;
  color: #0f172a;
  font-weight: 600;
  word-break: break-word;
}

.card-header .provider {
  margin: 6px 0 0;
  color: #64748b;
  font-size: 12px;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
}

.status-available {
  background: #ecfdf3;
  color: #15803d;
}

.status-unavailable {
  background: #fef2f2;
  color: #dc2626;
}

.status-unknown {
  background: #f1f5f9;
  color: #64748b;
}

.status-badge .status-dot {
  width: 6px;
  height: 6px;
  background: currentColor;
  border-radius: 50%;
}

.card-details {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
}

.detail-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.detail-row .label {
  color: #64748b;
  font-size: 12px;
  font-weight: 600;
}

.detail-row .value {
  color: #0f172a;
  font-size: 13px;
  font-weight: 500;
  text-align: right;
  word-break: break-word;
  max-width: 200px;
}

.no-details {
  color: #cbd5e1;
  font-size: 12px;
  font-style: italic;
  text-align: center;
  padding: 12px 0;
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
  .storage-stats {
    grid-template-columns: repeat(2, 1fr);
  }

  .locations-grid {
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  }
}

@media (max-width: 768px) {
  .storage-stats {
    grid-template-columns: 1fr;
  }

  .locations-grid {
    grid-template-columns: 1fr;
  }

  .page-actions {
    width: 100%;
    flex-direction: column;
  }

  .refresh-button,
  .create-button {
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
