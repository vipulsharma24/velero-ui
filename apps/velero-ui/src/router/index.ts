import { createRouter, createWebHistory } from 'vue-router';
import DashboardView from '../views/DashboardView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  routes: [
    {
      path: '/',
      redirect: '/dashboard',
    },

    {
      path: '/dashboard',
      name: 'dashboard',
      component: DashboardView,
    },

    {
      path: '/backups',
      name: 'backups',
      component: () => import('../views/BackupsView.vue'),
    },

    {
      path: '/backups/create',
      name: 'create-backup',
      component: () => import('../views/CreateBackupView.vue'),
    },

    {
      path: '/backups/:name',
      name: 'backup-details',
      component: () => import('../views/BackupDetailsView.vue'),
    },

    {
      path: '/restores',
      name: 'restores',
      component: () => import('../views/RestoresView.vue'),
    },

    {
      path: '/restores/create',
      name: 'create-restore',
      component: () => import('../views/CreateRestoreView.vue'),
    },

    {
      path: '/restores/:name',
      name: 'restore-details',
      component: () => import('../views/RestoreDetailsView.vue'),
    },

    {
      path: '/schedules',
      name: 'schedules',
      component: () => import('../views/SchedulesView.vue'),
    },

    {
      path: '/schedules/create',
      name: 'create-schedule',
      component: () => import('../views/CreateScheduleView.vue'),
    },

    {
      path: '/schedules/:name',
      name: 'schedule-details',
      component: () => import('../views/ScheduleDetailsView.vue'),
    },

    {
      path: '/backup-storage-locations',
      name: 'backup-storage-locations',
      component: () => import('../views/BackupStorageLocationsView.vue'),
    },

    {
      path: '/backup-storage-locations/create',
      name: 'create-backup-storage-location',
      component: () => import('../views/CreateBackupStorageLocationView.vue'),
    },

    {
      path: '/volume-snapshot-locations',
      name: 'volume-snapshot-locations',
      component: () => import('../views/VolumeSnapshotLocationsView.vue'),
    },

    {
      path: '/volume-snapshot-locations/create',
      name: 'create-volume-snapshot-location',
      component: () => import('../views/CreateVolumeSnapshotLocationView.vue'),
    },

    {
      path: '/backups/:name/verify',
      name: 'backup-verification',
      component: () => import('../views/BackupVerificationView.vue'),
    },

    {
      path: '/monitoring',
      name: 'monitoring',
      component: () => import('../views/MonitoringView.vue'),
    },

    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/SettingsView.vue'),
    },
  ],
});

export default router;
