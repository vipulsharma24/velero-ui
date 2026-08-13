<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter, useRoute, RouterView } from 'vue-router';

const router = useRouter();
const route = useRoute();

const navOpen = ref(true);
const searchQuery = ref('');
const selectedCluster = ref('Loading...');

const loadClusterName = async () => {
  try {
    const response = await fetch('/api/cluster-info');
    if (response.ok) {
      const data = await response.json();
      selectedCluster.value = data.clusterName || data.name || 'Unknown Cluster';
    }
  } catch (error) {
    console.error('Failed to load cluster info:', error);
    selectedCluster.value = 'Unknown Cluster';
  }
};

onMounted(loadClusterName);

const navItems = [
  { label: 'Overview', icon: '📊', color: '#3b82f6', path: '/dashboard' },
  { label: 'Backups', icon: '📦', color: '#10b981', path: '/backups' },
  { label: 'Restores', icon: '♻️', color: '#f59e0b', path: '/restores' },
  { label: 'Schedules', icon: '⏱', color: '#8b5cf6', path: '/schedules' },
  { label: 'Backup Storage', icon: '💾', color: '#06b6d4', path: '/backup-storage-locations' },
  { label: 'Volume Snapshots', icon: '📸', color: '#8b5cf6', path: '/volume-snapshot-locations' },
  { label: 'Monitoring', icon: '📈', color: '#6366f1', path: '/monitoring' },
  { label: 'Alerts', icon: '🔔', color: '#ef4444', path: '/alerts' },
];

const isActive = (path: string) => {
  return route.path === path || (path !== '/' && route.path.startsWith(path));
};
</script>

<template>
  <div class="app-layout">
    <!-- Navigation Sidebar -->
    <aside :class="['sidebar', 'nav-sidebar', { open: navOpen }]">
      <div class="sidebar-header">
        <div class="logo">
          <span class="logo-icon">🔁</span>
          <div class="logo-text">
            <div class="logo-title">Velero-UI</div>
            <div class="logo-subtitle">Backup & DR Management</div>
          </div>
        </div>
        <button
          class="sidebar-toggle mobile-only"
          @click="navOpen = !navOpen"
          aria-label="Toggle navigation"
        >
          ✕
        </button>
      </div>

      <nav class="nav-menu">
        <button
          v-for="item in navItems"
          :key="item.path"
          :class="['nav-item', { active: isActive(item.path) }]"
          @click="router.push(item.path)"
        >
          <span class="nav-icon" :style="{ color: item.color }">{{ item.icon }}</span>
          <span class="nav-label">{{ item.label }}</span>
        </button>
      </nav>

      <div class="sidebar-footer">
        <div class="settings-link">
          <button @click="router.push('/settings')" class="settings-btn">
            ⚙️ Settings
          </button>
        </div>
        <p class="sidebar-version">v1.17.1</p>
      </div>
    </aside>

    <!-- Main Content with Header -->
    <main class="main-content">
      <!-- Top Header -->
      <header class="top-header">
        <div class="header-left">
          <div class="search-container">
            <span class="search-icon">🔍</span>
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Search backups, restores, namespaces..."
              class="search-input"
            />
            <span class="search-shortcut">⌘ K</span>
          </div>

          <div class="cluster-display">
            <span class="cluster-label">⊙ Cluster:</span>
            <span class="cluster-name">{{ selectedCluster }}</span>
          </div>
        </div>

        <div class="header-right">
          <button class="header-btn" title="Notifications">
            🔔
          </button>
          <button class="header-btn" title="Theme">
            ☀️
          </button>
          <button class="header-btn" title="Help">
            ℹ️
          </button>
          <div class="user-menu">
            <button class="user-btn">
              <span class="user-avatar">A</span>
              <span>Admin</span>
              <span>▼</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Page Content -->
      <div class="content-wrapper">
        <RouterView />
      </div>
    </main>

    <!-- Mobile Nav Toggle -->
    <button class="mobile-nav-toggle desktop-only" @click="navOpen = !navOpen" aria-label="Toggle navigation">
      ☰
    </button>
  </div>
</template>

<style scoped>
.app-layout {
  display: grid;
  grid-template-columns: 200px 1fr;
  grid-template-rows: 1fr;
  height: 100vh;
  background: #f8fafc;
  color: #0f172a;
}

/* Sidebars */
.sidebar {
  display: flex;
  flex-direction: column;
  background: white;
  border-right: 1px solid #e2e8f0;
  overflow-y: auto;
  overflow-x: hidden;
  transition: all 0.3s ease;
}

.nav-sidebar {
  background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
  border-right: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 2px 0 8px rgba(0, 0, 0, 0.15);
  grid-column: 1;
  grid-row: 1;
}


/* Sidebar Header */
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
}

.nav-sidebar .sidebar-header {
  border-bottom-color: #1e293b;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: #0f172a;
}

.logo {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: white;
  cursor: pointer;
  transition: all 0.3s ease;
}

.logo:hover {
  transform: translateY(-2px);
}

.logo-icon {
  font-size: 1.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, rgba(59, 130, 246, 0.3), rgba(6, 182, 212, 0.3));
  border-radius: 0.5rem;
  animation: shield-pulse 3s ease-in-out infinite;
}

@keyframes shield-pulse {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(59, 130, 246, 0);
  }
}

.logo-text {
  display: flex;
  flex-direction: column;
}

.logo-title {
  font-weight: 700;
  font-size: 0.95rem;
  line-height: 1;
  background: linear-gradient(90deg, #60a5fa, #06b6d4);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.logo-subtitle {
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 0.25rem;
  font-weight: 500;
}

.sidebar-toggle {
  display: none;
  background: none;
  border: none;
  color: white;
  cursor: pointer;
  font-size: 1.5rem;
  padding: 0;
}

/* Navigation Menu */
.nav-menu {
  flex: 1;
  padding: 0.5rem 0;
  display: flex;
  flex-direction: column;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  background: none;
  border: none;
  border-left: 3px solid transparent;
  color: rgba(255, 255, 255, 0.65);
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
  transition: all 0.25s ease;
  text-align: left;
  width: 100%;
  margin: 0.35rem 0;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.95);
  padding-left: 1.1rem;
}

.nav-item.active {
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
  border-left-color: #3b82f6;
  box-shadow: inset 0 2px 8px rgba(59, 130, 246, 0.1);
}

.nav-icon {
  font-size: 1.2rem;
  width: 24px;
  text-align: center;
  flex-shrink: 0;
}

.nav-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Top Header */
.top-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.5rem;
  background: white;
  border-bottom: 1px solid #e5e7eb;
  gap: 1.5rem;
  flex-shrink: 0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex: 1;
  min-width: 0;
}

.search-container {
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 400px;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  padding: 0 0.75rem;
  gap: 0.5rem;
  transition: all 0.2s ease;
}

.search-container:focus-within {
  background: white;
  border-color: #d1d5db;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.search-icon {
  color: #94a3b8;
  font-size: 1rem;
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  background: none;
  border: none;
  padding: 0.65rem 0;
  font-size: 0.9rem;
  color: #0f172a;
  outline: none;
}

.search-input::placeholder {
  color: #94a3b8;
}

.search-shortcut {
  color: #94a3b8;
  font-size: 0.75rem;
  background: white;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  flex-shrink: 0;
}

.cluster-display {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.75rem;
}

.cluster-label {
  color: #64748b;
  font-size: 0.9rem;
  font-weight: 500;
}

.cluster-name {
  color: #0f172a;
  font-weight: 600;
  font-size: 0.9rem;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.header-btn {
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  font-size: 1.2rem;
  padding: 0.5rem;
  transition: all 0.2s ease;
  border-radius: 0.5rem;
}

.header-btn:hover {
  background: #f3f4f6;
  color: #1f2937;
}

.user-menu {
  margin-left: 0.75rem;
}

.user-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: white;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  padding: 0.6rem 0.875rem;
  color: #1f2937;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
  transition: all 0.2s ease;
}

.user-btn:hover {
  background: #f9fafb;
  border-color: #9ca3af;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.user-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: #dbeafe;
  color: #2563eb;
  border-radius: 0.375rem;
  font-weight: 700;
  font-size: 0.8rem;
}

/* Content Wrapper */
.content-wrapper {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  background: #f8fafc;
  padding: 2rem;
  min-width: 0;
}


/* Sidebar Footer */
.sidebar-footer {
  padding: 1.5rem;
  border-top: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.nav-sidebar .sidebar-footer {
  border-top-color: #1e293b;
}

.sidebar-version {
  margin: 0;
  font-size: 0.75rem;
  color: #94a3b8;
  text-align: center;
}

.nav-sidebar .sidebar-version {
  color: rgba(255, 255, 255, 0.5);
}

.settings-link {
  margin-bottom: 1rem;
}

.settings-btn {
  width: 100%;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 0.375rem;
  padding: 0.5rem;
  color: white;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 500;
  transition: all 0.2s ease;
}

.settings-btn:hover {
  background: rgba(59, 130, 246, 0.15);
  border-color: #3b82f6;
}

/* Main Content */
.main-content {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background: #f8fafc;
  overflow: hidden;
  grid-column: 2;
  grid-row: 1;
}

/* Buttons */
.btn {
  border: none;
  border-radius: 0.5rem;
  padding: 0.65rem 1rem;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9rem;
  transition: all 0.2s ease;
  width: 100%;
}

.btn-secondary {
  background: #f1f5f9;
  color: #334155;
}

.btn-secondary:hover {
  background: #e2e8f0;
}

/* Mobile Toggles */
.mobile-nav-toggle {
  display: none;
  position: fixed;
  z-index: 999;
  bottom: 16px;
  left: 16px;
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 50%;
  width: 48px;
  height: 48px;
  font-size: 1.5rem;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
}

.desktop-only {
  display: block !important;
}

.mobile-only {
  display: none !important;
}

/* Responsive Design */
@media (max-width: 1400px) {
  .logo-text {
    display: none;
  }

  .nav-item {
    justify-content: center;
  }

  .nav-label {
    display: none;
  }
}

@media (max-width: 1200px) {
  .nav-sidebar {
    display: none;
  }

  .nav-sidebar.open {
    display: flex;
    position: fixed;
    left: 0;
    top: 0;
    width: 200px;
    height: 100vh;
    z-index: 100;
  }
}

@media (max-width: 768px) {
  .nav-sidebar {
    display: none;
  }

  .nav-sidebar.open {
    display: flex;
    position: fixed;
    left: 0;
    top: 0;
    width: 200px;
    height: 100vh;
    z-index: 100;
  }

  .sidebar-toggle {
    display: block !important;
  }

  .mobile-nav-toggle {
    display: block !important;
  }

  .desktop-only {
    display: none !important;
  }

  .mobile-only {
    display: block !important;
  }

  .header-left {
    flex-direction: column;
  }

  .search-container {
    max-width: 100%;
  }

  .cluster-display {
    width: auto;
  }
}
</style>
