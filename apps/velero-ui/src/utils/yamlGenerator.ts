/**
 * Utilities for generating Kubernetes-compliant YAML for Velero resources
 */

interface BackupDetail {
  name: string;
  namespace: string;
  status: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  expiration?: string;
  itemsBackedUp: number;
  totalItems: number;
  storageLocation?: string;
  kind: string;
  includedNamespaces: string[];
  excludedNamespaces: string[];
  ttl?: string;
  formatVersion?: string;
  version?: number;
  volumeSnapshotLocations: string[];
  snapshotVolumes?: boolean;
  defaultVolumesToFsBackup?: boolean;
}

interface RestoreDetail {
  name: string;
  namespace: string;
  status: string;
  backupName: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  itemsRestored: number;
  totalItems: number;
  kind: string;
  namespaceMapping: Record<string, string>;
  includedNamespaces: string[];
  excludedNamespaces: string[];
  includedResources: string[];
  excludedResources: string[];
  warnings: number;
  errors: number;
}

interface ScheduleDetail {
  name: string;
  namespace: string;
  schedule: string;
  paused: boolean;
  createdAt?: string;
  lastBackupName?: string;
  lastBackupTime?: string;
  lastBackupStatus?: string;
  nextBackupTime?: string;
  kind: string;
  template: {
    includedNamespaces: string[];
    excludedNamespaces: string[];
    storageLocation?: string;
    ttl?: string;
    snapshotVolumes?: boolean;
    defaultVolumesToFsBackup?: boolean;
    volumeSnapshotLocations: string[];
  };
}

/**
 * Helper function to format arrays in YAML
 */
function formatArrayYaml(arr: string[]): string {
  if (!arr || arr.length === 0) {
    return '[]';
  }
  return '[ ' + arr.map(item => `"${item}"`).join(', ') + ' ]';
}

/**
 * Generate Kubernetes-compliant Backup resource YAML
 */
export function generateBackupYaml(backup: BackupDetail): string {
  const lines: string[] = [];

  lines.push('apiVersion: velero.io/v1');
  lines.push('kind: Backup');
  lines.push('metadata:');
  lines.push(`  name: ${backup.name}`);
  lines.push(`  namespace: ${backup.namespace || 'velero'}`);
  if (backup.createdAt) {
    lines.push(`  creationTimestamp: ${backup.createdAt}`);
  }
  lines.push('spec:');
  lines.push(`  includedNamespaces: ${formatArrayYaml(backup.includedNamespaces)}`);
  lines.push(`  excludedNamespaces: ${formatArrayYaml(backup.excludedNamespaces)}`);
  lines.push(`  includedResources: []`);
  lines.push(`  excludedResources: []`);
  if (backup.storageLocation) {
    lines.push(`  storageLocation: ${backup.storageLocation}`);
  }
  if (backup.ttl) {
    lines.push(`  ttl: ${backup.ttl}`);
  }
  lines.push(`  snapshotVolumes: ${backup.snapshotVolumes === true ? 'true' : 'false'}`);
  lines.push(`  defaultVolumesToFsBackup: ${backup.defaultVolumesToFsBackup === true ? 'true' : 'false'}`);
  lines.push('  labelSelector:');
  lines.push('    matchLabels: {}');
  lines.push('  hooks: {}');
  lines.push('status:');
  lines.push(`  phase: ${backup.status}`);
  if (backup.startedAt) {
    lines.push(`  startTimestamp: ${backup.startedAt}`);
  }
  if (backup.completedAt) {
    lines.push(`  completionTimestamp: ${backup.completedAt}`);
  }
  if (backup.expiration) {
    lines.push(`  expiration: ${backup.expiration}`);
  }
  lines.push('  progress:');
  lines.push(`    itemsBackedUp: ${backup.itemsBackedUp}`);
  lines.push(`    totalItems: ${backup.totalItems}`);
  if (backup.version !== undefined) {
    lines.push(`  version: ${backup.version}`);
  }

  return lines.join('\n');
}

/**
 * Generate Kubernetes-compliant Restore resource YAML
 */
export function generateRestoreYaml(restore: RestoreDetail): string {
  const lines: string[] = [];

  lines.push('apiVersion: velero.io/v1');
  lines.push('kind: Restore');
  lines.push('metadata:');
  lines.push(`  name: ${restore.name}`);
  lines.push(`  namespace: ${restore.namespace || 'velero'}`);
  if (restore.createdAt) {
    lines.push(`  creationTimestamp: ${restore.createdAt}`);
  }
  lines.push('spec:');
  lines.push(`  backupName: ${restore.backupName}`);

  // Namespace mapping
  if (Object.keys(restore.namespaceMapping).length > 0) {
    lines.push('  namespaceMapping:');
    for (const [source, target] of Object.entries(restore.namespaceMapping)) {
      lines.push(`    ${source}: ${target}`);
    }
  } else {
    lines.push('  namespaceMapping: {}');
  }

  lines.push(`  includedNamespaces: ${formatArrayYaml(restore.includedNamespaces)}`);
  lines.push(`  excludedNamespaces: ${formatArrayYaml(restore.excludedNamespaces)}`);
  lines.push(`  includedResources: ${formatArrayYaml(restore.includedResources)}`);
  lines.push(`  excludedResources: ${formatArrayYaml(restore.excludedResources)}`);
  lines.push('  labelSelector:');
  lines.push('    matchLabels: {}');
  lines.push('  restoreVolumes: true');
  lines.push('  hooks: {}');
  lines.push('status:');
  lines.push(`  phase: ${restore.status}`);
  if (restore.startedAt) {
    lines.push(`  startTimestamp: ${restore.startedAt}`);
  }
  if (restore.completedAt) {
    lines.push(`  completionTimestamp: ${restore.completedAt}`);
  }
  lines.push('  progress:');
  lines.push(`    itemsRestored: ${restore.itemsRestored}`);
  lines.push(`    totalItems: ${restore.totalItems}`);
  if (restore.warnings > 0) {
    lines.push(`  warnings: ${restore.warnings}`);
  }
  if (restore.errors > 0) {
    lines.push(`  errors: ${restore.errors}`);
  }

  return lines.join('\n');
}

/**
 * Generate Kubernetes-compliant Schedule resource YAML
 */
export function generateScheduleYaml(schedule: ScheduleDetail): string {
  const lines: string[] = [];

  lines.push('apiVersion: velero.io/v1');
  lines.push('kind: Schedule');
  lines.push('metadata:');
  lines.push(`  name: ${schedule.name}`);
  lines.push(`  namespace: ${schedule.namespace || 'velero'}`);
  if (schedule.createdAt) {
    lines.push(`  creationTimestamp: ${schedule.createdAt}`);
  }
  lines.push('spec:');
  lines.push(`  schedule: "${schedule.schedule}"`);
  lines.push('  template:');
  lines.push(`    includedNamespaces: ${formatArrayYaml(schedule.template.includedNamespaces)}`);
  lines.push(`    excludedNamespaces: ${formatArrayYaml(schedule.template.excludedNamespaces)}`);
  lines.push(`    includedResources: []`);
  lines.push(`    excludedResources: []`);
  if (schedule.template.storageLocation) {
    lines.push(`    storageLocation: ${schedule.template.storageLocation}`);
  }
  if (schedule.template.ttl) {
    lines.push(`    ttl: ${schedule.template.ttl}`);
  }
  lines.push(`    snapshotVolumes: ${schedule.template.snapshotVolumes === true ? 'true' : 'false'}`);
  lines.push(`    defaultVolumesToFsBackup: ${schedule.template.defaultVolumesToFsBackup === true ? 'true' : 'false'}`);
  if (schedule.template.volumeSnapshotLocations && schedule.template.volumeSnapshotLocations.length > 0) {
    lines.push(`    volumeSnapshotLocations: ${formatArrayYaml(schedule.template.volumeSnapshotLocations)}`);
  }
  lines.push('    hooks: {}');
  lines.push('status:');
  lines.push(`  phase: ${schedule.paused ? 'Paused' : 'Active'}`);
  if (schedule.lastBackupTime) {
    lines.push(`  lastBackup: ${schedule.lastBackupTime}`);
  }
  if (schedule.nextBackupTime) {
    lines.push(`  nextBackup: ${schedule.nextBackupTime}`);
  }

  return lines.join('\n');
}
