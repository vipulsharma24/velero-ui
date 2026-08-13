import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import * as k8s from '@kubernetes/client-node';

export interface BackupSummary {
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
  includedNamespaces?: string[];
}

export interface CreateBackupRequest {
  name: string;
  namespaces?: string[];
  allNamespaces?: boolean;
  excludedNamespaces?: string[];
  storageLocation?: string;
  ttl?: string;
  snapshotVolumes?: boolean;
  defaultVolumesToFsBackup?: boolean;
  includedResources?: string[];
  excludedResources?: string[];
  labelSelector?: string;
  backupTimeout?: number;
  postBackupHooks?: string[];
}

export interface RestoreSummary {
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

export interface CreateRestoreRequest {
  name: string;
  backupName: string;
  namespaceMapping?: Record<string, string>;
  includedNamespaces?: string[];
  excludedNamespaces?: string[];
  includedResources?: string[];
  excludedResources?: string[];
  labelSelector?: string;
  restoreVolumes?: boolean;
  replacePolicies?: boolean;
  restoreTimeout?: number;
  postRestoreHooks?: string[];
}

export interface ScheduleSummary {
  name: string;
  namespace: string;
  schedule: string;
  paused: boolean;
  lastBackupName?: string;
  lastBackupTime?: string;
  nextBackupTime?: string;
  lastBackupStatus?: string;
}

export interface CreateScheduleRequest {
  name: string;
  schedule: string;
  namespaces?: string[];
  allNamespaces?: boolean;
  excludedNamespaces?: string[];
  storageLocation?: string;
  ttl?: string;
  snapshotVolumes?: boolean;
  defaultVolumesToFsBackup?: boolean;
  includedResources?: string[];
  excludedResources?: string[];
  labelSelector?: string;
  backupTimeout?: number;
  postBackupHooks?: string[];
}

@Injectable()
export class VeleroService {
  private readonly customObjectsApi: k8s.CustomObjectsApi;
  private readonly coreApi: k8s.CoreV1Api;

  constructor() {
    const kc = new k8s.KubeConfig();

    kc.loadFromDefault();

    this.customObjectsApi =
      kc.makeApiClient(k8s.CustomObjectsApi);

    this.coreApi =
      kc.makeApiClient(k8s.CoreV1Api);
  }

  async getBackups(namespace = 'velero'): Promise<BackupSummary[]> {
    const response =
      await this.customObjectsApi.listNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace,
        plural: 'backups',
      });

    const body = response as {
      items?: Array<{
        metadata?: {
          name?: string;
          namespace?: string;
          creationTimestamp?: string;
        };
        spec?: {
          storageLocation?: string;
          includedNamespaces?: string[];
        };
        status?: {
          phase?: string;
          startTimestamp?: string;
          completionTimestamp?: string;
          expiration?: string;
          progress?: {
            itemsBackedUp?: number;
            totalItems?: number;
          };
        };
      }>;
    };

    return (body.items ?? []).map((backup) => ({
      name: backup.metadata?.name ?? '',
      namespace: backup.metadata?.namespace ?? namespace,
      status: backup.status?.phase ?? 'Unknown',
      createdAt: backup.metadata?.creationTimestamp,
      startedAt: backup.status?.startTimestamp,
      completedAt: backup.status?.completionTimestamp,
      expiration: backup.status?.expiration,
      itemsBackedUp:
        backup.status?.progress?.itemsBackedUp ?? 0,
      totalItems:
        backup.status?.progress?.totalItems ?? 0,
      storageLocation:
        backup.spec?.storageLocation,
      includedNamespaces:
        backup.spec?.includedNamespaces,
    }));
  }

  async getBackup(name: string) {
    try {
      const response =
        await this.customObjectsApi.getNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'backups',
          name,
        });

      const backup = response as {
        metadata?: {
          name?: string;
          namespace?: string;
          creationTimestamp?: string;
        };
        spec?: {
          includedNamespaces?: string[];
          excludedNamespaces?: string[];
          storageLocation?: string;
          ttl?: string;
          snapshotVolumes?: boolean;
          defaultVolumesToFsBackup?: boolean;
          volumeSnapshotLocations?: string[];
        };
        status?: {
          phase?: string;
          startTimestamp?: string;
          completionTimestamp?: string;
          expiration?: string;
          formatVersion?: string;
          version?: number;
          progress?: {
            itemsBackedUp?: number;
            totalItems?: number;
          };
        };
      };

      return {
        name: backup.metadata?.name ?? name,
        namespace: backup.metadata?.namespace ?? 'velero',
        status: backup.status?.phase ?? 'Unknown',
        createdAt: backup.metadata?.creationTimestamp,
        startedAt: backup.status?.startTimestamp,
        completedAt: backup.status?.completionTimestamp,
        expiration: backup.status?.expiration,
        itemsBackedUp:
          backup.status?.progress?.itemsBackedUp ?? 0,
        totalItems:
          backup.status?.progress?.totalItems ?? 0,
        storageLocation:
          backup.spec?.storageLocation,
        kind: 'Backup',
        includedNamespaces:
          backup.spec?.includedNamespaces ?? [],
        excludedNamespaces:
          backup.spec?.excludedNamespaces ?? [],
        ttl: backup.spec?.ttl,
        formatVersion:
          backup.status?.formatVersion,
        version:
          backup.status?.version,
        volumeSnapshotLocations:
          backup.spec?.volumeSnapshotLocations ?? [],
        snapshotVolumes:
          backup.spec?.snapshotVolumes,
        defaultVolumesToFsBackup:
          backup.spec?.defaultVolumesToFsBackup,
      };
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Backup "${name}" not found.`,
        );
      }

      throw error;
    }
  }

  async getNamespaces(): Promise<string[]> {
    const response = await this.coreApi.listNamespace();

    return response.items
      .map((namespace) => namespace.metadata?.name)
      .filter(
        (name): name is string =>
          Boolean(name),
      )
      .sort();
  }

  async getStorageLocations(): Promise<
    Array<{
      name: string;
      phase: string;
      provider?: string;
      bucket?: string;
      prefix?: string;
      region?: string;
    }>
  > {
    const response =
      await this.customObjectsApi.listNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'backupstoragelocations',
      });

    const body = response as {
      items?: Array<{
        metadata?: {
          name?: string;
        };
        spec?: {
          provider?: string;
          objectStorage?: {
            bucket?: string;
            prefix?: string;
          };
          config?: {
            region?: string;
          };
        };
        status?: {
          phase?: string;
        };
      }>;
    };

    return (body.items ?? []).map((location) => ({
      name: location.metadata?.name ?? '',
      phase: location.status?.phase ?? 'Unknown',
      provider: location.spec?.provider,
      bucket: location.spec?.objectStorage?.bucket,
      prefix: location.spec?.objectStorage?.prefix,
      region: location.spec?.config?.region,
    }));
  }

  async createBackupStorageLocation(body: Record<string, unknown>) {
    try {
      const locationName = (body?.metadata as Record<string, unknown>)?.name as string;

      // Check if already exists
      try {
        await this.customObjectsApi.getNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'backupstoragelocations',
          name: locationName,
        });

        throw new ConflictException(
          `Backup storage location "${locationName}" already exists.`,
        );
      } catch (error) {
        if (error instanceof ConflictException) {
          throw error;
        }

        const statusCode =
          typeof error === 'object' &&
          error !== null &&
          'code' in error
            ? (error as { code?: number }).code
            : undefined;

        if (statusCode !== 404) {
          throw new InternalServerErrorException(
            'Failed to check whether the location already exists.',
          );
        }
      }

      // Create the location
      return await this.customObjectsApi.createNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'backupstoragelocations',
        body,
      });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof InternalServerErrorException) {
        throw error;
      }

      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 409) {
        const locationName = (body?.metadata as Record<string, unknown>)?.name;
        throw new ConflictException(
          `Backup storage location "${locationName}" already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to create the backup storage location.',
      );
    }
  }

  async createVolumeSnapshotLocation(body: Record<string, unknown>) {
    try {
      const locationName = (body?.metadata as Record<string, unknown>)?.name as string;

      // Check if already exists
      try {
        await this.customObjectsApi.getNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'volumesnapshotlocations',
          name: locationName,
        });

        throw new ConflictException(
          `Volume snapshot location "${locationName}" already exists.`,
        );
      } catch (error) {
        if (error instanceof ConflictException) {
          throw error;
        }

        const statusCode =
          typeof error === 'object' &&
          error !== null &&
          'code' in error
            ? (error as { code?: number }).code
            : undefined;

        if (statusCode !== 404) {
          throw new InternalServerErrorException(
            'Failed to check whether the location already exists.',
          );
        }
      }

      // Create the location
      return await this.customObjectsApi.createNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'volumesnapshotlocations',
        body,
      });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof InternalServerErrorException) {
        throw error;
      }

      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 409) {
        const locationName = (body?.metadata as Record<string, unknown>)?.name;
        throw new ConflictException(
          `Volume snapshot location "${locationName}" already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to create the volume snapshot location.',
      );
    }
  }

  async getVolumeSnapshotLocations(): Promise<
    Array<{
      name: string;
      phase: string;
      provider?: string;
      snapshotProvider?: string;
      bucket?: string;
      prefix?: string;
      region?: string;
    }>
  > {
    const response =
      await this.customObjectsApi.listNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'volumesnapshotlocations',
      });

    const body = response as {
      items?: Array<{
        metadata?: {
          name?: string;
        };
        spec?: {
          provider?: string;
          snapshotProvider?: string;
          objectStorage?: {
            bucket?: string;
            prefix?: string;
          };
          config?: {
            region?: string;
          };
        };
        status?: {
          phase?: string;
        };
      }>;
    };

    return (body.items ?? []).map((location) => ({
      name: location.metadata?.name ?? '',
      phase: location.status?.phase ?? 'Unknown',
      provider: location.spec?.provider,
      snapshotProvider: location.spec?.snapshotProvider,
      bucket: location.spec?.objectStorage?.bucket,
      prefix: location.spec?.objectStorage?.prefix,
      region: location.spec?.config?.region,
    }));
  }

  async createBackup(
    request: CreateBackupRequest,
  ) {
    const {
      name,
      namespaces = [],
      allNamespaces = false,
      excludedNamespaces,
      storageLocation = 'default',
      ttl = '720h0m0s',
      snapshotVolumes = true,
      defaultVolumesToFsBackup = false,
      includedResources,
      excludedResources,
      labelSelector,
      backupTimeout,
      postBackupHooks,
    } = request;

    const backupName = name?.trim();

    if (!backupName) {
      throw new BadRequestException(
        'Backup name is required',
      );
    }

    const kubernetesNameRegex =
      /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;

    if (
      backupName.length > 63 ||
      !kubernetesNameRegex.test(backupName)
    ) {
      throw new BadRequestException(
        'Backup name must contain only lowercase letters, numbers, and hyphens, start and end with a letter or number, and be at most 63 characters long.',
      );
    }

    if (
      !allNamespaces &&
      (!namespaces || namespaces.length === 0)
    ) {
      throw new BadRequestException(
        'Select at least one namespace or choose all namespaces.',
      );
    }

    if (
      allNamespaces &&
      namespaces &&
      namespaces.length > 0
    ) {
      throw new BadRequestException(
        'Do not specify namespaces when all namespaces is selected.',
      );
    }

    try {
      await this.customObjectsApi.getNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'backups',
        name: backupName,
      });

      throw new ConflictException(
        `Backup "${backupName}" already exists.`,
      );
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }

      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode !== 404) {
        throw new InternalServerErrorException(
          'Failed to check whether the backup already exists.',
        );
      }
    }

    const spec: Record<string, unknown> = {
      storageLocation,
      ttl,
      snapshotVolumes,
      defaultVolumesToFsBackup,
      ...(allNamespaces
        ? { includedNamespaces: ['*'] }
        : { includedNamespaces: namespaces }),
    };

    if (excludedNamespaces && excludedNamespaces.length > 0) {
      spec.excludedNamespaces = excludedNamespaces;
    }

    if (includedResources && includedResources.length > 0) {
      spec.includedResources = includedResources;
    }

    if (excludedResources && excludedResources.length > 0) {
      spec.excludedResources = excludedResources;
    }

    if (labelSelector && labelSelector.trim()) {
      spec.labelSelector = labelSelector.trim();
    }

    if (backupTimeout && backupTimeout > 0) {
      spec.backupTimeout = `${backupTimeout}m`;
    }

    if (postBackupHooks && postBackupHooks.length > 0) {
      spec.hooks = {
        resources: [
          {
            name: 'post-backup-hook',
            postHooks: postBackupHooks.map((hook) => ({
              exec: {
                command: ['sh', '-c', hook],
              },
            })),
          },
        ],
      };
    }

    const backup = {
      apiVersion: 'velero.io/v1',
      kind: 'Backup',
      metadata: {
        name: backupName,
      },
      spec,
    };

    try {
      return await this.customObjectsApi.createNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'backups',
        body: backup,
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 409) {
        throw new ConflictException(
          `Backup "${backupName}" already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to create the Velero backup.',
      );
    }
  }

  async getRestores(namespace = 'velero'): Promise<RestoreSummary[]> {
    const response =
      await this.customObjectsApi.listNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace,
        plural: 'restores',
      });

    const body = response as {
      items?: Array<{
        metadata?: {
          name?: string;
          namespace?: string;
          creationTimestamp?: string;
        };
        spec?: {
          backupName?: string;
        };
        status?: {
          phase?: string;
          startTimestamp?: string;
          completionTimestamp?: string;
          progress?: {
            itemsRestored?: number;
            totalItems?: number;
          };
        };
      }>;
    };

    return (body.items ?? []).map((restore) => ({
      name: restore.metadata?.name ?? '',
      namespace: restore.metadata?.namespace ?? namespace,
      status: restore.status?.phase ?? 'Unknown',
      backupName: restore.spec?.backupName ?? '',
      createdAt: restore.metadata?.creationTimestamp,
      startedAt: restore.status?.startTimestamp,
      completedAt: restore.status?.completionTimestamp,
      itemsRestored:
        restore.status?.progress?.itemsRestored ?? 0,
      totalItems:
        restore.status?.progress?.totalItems ?? 0,
    }));
  }

  async getRestore(name: string) {
    try {
      const response =
        await this.customObjectsApi.getNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'restores',
          name,
        });

      const restore = response as {
        metadata?: {
          name?: string;
          namespace?: string;
          creationTimestamp?: string;
        };
        spec?: {
          backupName?: string;
          namespaceMapping?: Record<string, string>;
          includedNamespaces?: string[];
          excludedNamespaces?: string[];
          includedResources?: string[];
          excludedResources?: string[];
        };
        status?: {
          phase?: string;
          startTimestamp?: string;
          completionTimestamp?: string;
          progress?: {
            itemsRestored?: number;
            totalItems?: number;
          };
          warnings?: number;
          errors?: number;
        };
      };

      return {
        name: restore.metadata?.name ?? name,
        namespace: restore.metadata?.namespace ?? 'velero',
        status: restore.status?.phase ?? 'Unknown',
        backupName: restore.spec?.backupName ?? '',
        createdAt: restore.metadata?.creationTimestamp,
        startedAt: restore.status?.startTimestamp,
        completedAt: restore.status?.completionTimestamp,
        itemsRestored:
          restore.status?.progress?.itemsRestored ?? 0,
        totalItems:
          restore.status?.progress?.totalItems ?? 0,
        kind: 'Restore',
        namespaceMapping:
          restore.spec?.namespaceMapping ?? {},
        includedNamespaces:
          restore.spec?.includedNamespaces ?? [],
        excludedNamespaces:
          restore.spec?.excludedNamespaces ?? [],
        includedResources:
          restore.spec?.includedResources ?? [],
        excludedResources:
          restore.spec?.excludedResources ?? [],
        warnings: restore.status?.warnings ?? 0,
        errors: restore.status?.errors ?? 0,
      };
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Restore "${name}" not found.`,
        );
      }

      throw error;
    }
  }

  async createRestore(
    request: CreateRestoreRequest,
  ) {
    const {
      name,
      backupName,
      namespaceMapping = {},
      includedNamespaces = [],
      excludedNamespaces = [],
      includedResources,
      excludedResources,
      labelSelector,
      restoreVolumes = true,
      replacePolicies = false,
      restoreTimeout,
      postRestoreHooks,
    } = request;

    const restoreName = name?.trim();

    if (!restoreName) {
      throw new BadRequestException(
        'Restore name is required',
      );
    }

    const kubernetesNameRegex =
      /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;

    if (
      restoreName.length > 63 ||
      !kubernetesNameRegex.test(restoreName)
    ) {
      throw new BadRequestException(
        'Restore name must contain only lowercase letters, numbers, and hyphens, start and end with a letter or number, and be at most 63 characters long.',
      );
    }

    if (!backupName || !backupName.trim()) {
      throw new BadRequestException(
        'Backup name is required',
      );
    }

    try {
      await this.customObjectsApi.getNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'restores',
        name: restoreName,
      });

      throw new ConflictException(
        `Restore "${restoreName}" already exists.`,
      );
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }

      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode !== 404) {
        throw new InternalServerErrorException(
          'Failed to check whether the restore already exists.',
        );
      }
    }

    const spec: Record<string, unknown> = {
      backupName: backupName.trim(),
    };

    if (Object.keys(namespaceMapping).length > 0) {
      spec.namespaceMapping = namespaceMapping;
    }

    if (includedNamespaces.length > 0) {
      spec.includedNamespaces = includedNamespaces;
    }

    if (excludedNamespaces.length > 0) {
      spec.excludedNamespaces = excludedNamespaces;
    }

    if (includedResources && includedResources.length > 0) {
      spec.includedResources = includedResources;
    }

    if (excludedResources && excludedResources.length > 0) {
      spec.excludedResources = excludedResources;
    }

    if (labelSelector && labelSelector.trim()) {
      spec.labelSelector = labelSelector.trim();
    }

    spec.restorePVs = restoreVolumes;
    spec.replace = replacePolicies;

    if (restoreTimeout && restoreTimeout > 0) {
      spec.restoreTimeout = `${restoreTimeout}m`;
    }

    if (postRestoreHooks && postRestoreHooks.length > 0) {
      spec.hooks = {
        resources: [
          {
            name: 'post-restore-hook',
            postHooks: postRestoreHooks.map((hook, idx) => ({
              exec: {
                command: ['sh', '-c', hook],
              },
            })),
          },
        ],
      };
    }

    const restore = {
      apiVersion: 'velero.io/v1',
      kind: 'Restore',
      metadata: {
        name: restoreName,
      },
      spec,
    };

    try {
      return await this.customObjectsApi.createNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'restores',
        body: restore,
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 409) {
        throw new ConflictException(
          `Restore "${restoreName}" already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to create the Velero restore.',
      );
    }
  }

  async getSchedules(namespace = 'velero'): Promise<ScheduleSummary[]> {
    const response =
      await this.customObjectsApi.listNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace,
        plural: 'schedules',
      });

    const body = response as {
      items?: Array<{
        metadata?: {
          name?: string;
          namespace?: string;
        };
        spec?: {
          schedule?: string;
          paused?: boolean;
        };
        status?: {
          lastBackup?: {
            name?: string;
            startTimestamp?: string;
            phase?: string;
          };
          nextBackupTime?: string;
        };
      }>;
    };

    return (body.items ?? []).map((schedule) => ({
      name: schedule.metadata?.name ?? '',
      namespace: schedule.metadata?.namespace ?? namespace,
      schedule: schedule.spec?.schedule ?? '',
      paused: schedule.spec?.paused ?? false,
      lastBackupName: schedule.status?.lastBackup?.name,
      lastBackupTime: schedule.status?.lastBackup?.startTimestamp,
      lastBackupStatus: schedule.status?.lastBackup?.phase,
      nextBackupTime: schedule.status?.nextBackupTime,
    }));
  }

  async getSchedule(name: string) {
    try {
      const response =
        await this.customObjectsApi.getNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'schedules',
          name,
        });

      const schedule = response as {
        metadata?: {
          name?: string;
          namespace?: string;
          creationTimestamp?: string;
        };
        spec?: {
          schedule?: string;
          paused?: boolean;
          template?: {
            includedNamespaces?: string[];
            excludedNamespaces?: string[];
            storageLocation?: string;
            ttl?: string;
            snapshotVolumes?: boolean;
            defaultVolumesToFsBackup?: boolean;
            volumeSnapshotLocations?: string[];
          };
        };
        status?: {
          lastBackup?: {
            name?: string;
            startTimestamp?: string;
            phase?: string;
          };
          nextBackupTime?: string;
        };
      };

      return {
        name: schedule.metadata?.name ?? name,
        namespace: schedule.metadata?.namespace ?? 'velero',
        createdAt: schedule.metadata?.creationTimestamp,
        schedule: schedule.spec?.schedule ?? '',
        paused: schedule.spec?.paused ?? false,
        template: {
          includedNamespaces: schedule.spec?.template?.includedNamespaces ?? [],
          excludedNamespaces: schedule.spec?.template?.excludedNamespaces ?? [],
          storageLocation: schedule.spec?.template?.storageLocation,
          ttl: schedule.spec?.template?.ttl,
          snapshotVolumes: schedule.spec?.template?.snapshotVolumes,
          defaultVolumesToFsBackup: schedule.spec?.template?.defaultVolumesToFsBackup,
          volumeSnapshotLocations: schedule.spec?.template?.volumeSnapshotLocations ?? [],
        },
        lastBackupName: schedule.status?.lastBackup?.name,
        lastBackupTime: schedule.status?.lastBackup?.startTimestamp,
        lastBackupStatus: schedule.status?.lastBackup?.phase,
        nextBackupTime: schedule.status?.nextBackupTime,
        kind: 'Schedule',
      };
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Schedule "${name}" not found.`,
        );
      }

      throw error;
    }
  }

  async createSchedule(
    request: CreateScheduleRequest,
  ) {
    const {
      name,
      schedule: cronExpression,
      namespaces = [],
      allNamespaces = false,
      excludedNamespaces,
      storageLocation = 'default',
      ttl = '720h0m0s',
      snapshotVolumes = true,
      defaultVolumesToFsBackup = false,
      includedResources,
      excludedResources,
      labelSelector,
      backupTimeout,
      postBackupHooks,
    } = request;

    const scheduleName = name?.trim();

    if (!scheduleName) {
      throw new BadRequestException(
        'Schedule name is required',
      );
    }

    if (!cronExpression || !cronExpression.trim()) {
      throw new BadRequestException(
        'Schedule (cron expression) is required',
      );
    }

    const kubernetesNameRegex =
      /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;

    if (
      scheduleName.length > 63 ||
      !kubernetesNameRegex.test(scheduleName)
    ) {
      throw new BadRequestException(
        'Schedule name must contain only lowercase letters, numbers, and hyphens, start and end with a letter or number, and be at most 63 characters long.',
      );
    }

    if (
      !allNamespaces &&
      (!namespaces || namespaces.length === 0)
    ) {
      throw new BadRequestException(
        'Select at least one namespace or choose all namespaces.',
      );
    }

    if (
      allNamespaces &&
      namespaces &&
      namespaces.length > 0
    ) {
      throw new BadRequestException(
        'Do not specify namespaces when all namespaces is selected.',
      );
    }

    try {
      await this.customObjectsApi.getNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'schedules',
        name: scheduleName,
      });

      throw new ConflictException(
        `Schedule "${scheduleName}" already exists.`,
      );
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }

      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode !== 404) {
        throw new InternalServerErrorException(
          'Failed to check whether the schedule already exists.',
        );
      }
    }

    const template: Record<string, unknown> = {
      storageLocation,
      ttl,
      snapshotVolumes,
      defaultVolumesToFsBackup,
      ...(allNamespaces
        ? { includedNamespaces: ['*'] }
        : { includedNamespaces: namespaces }),
      ...(excludedNamespaces && excludedNamespaces.length > 0
        ? { excludedNamespaces }
        : {}),
      ...(includedResources && includedResources.length > 0
        ? { includedResources }
        : {}),
      ...(excludedResources && excludedResources.length > 0
        ? { excludedResources }
        : {}),
      ...(labelSelector ? { labelSelector } : {}),
      ...(backupTimeout ? { backupTimeout } : {}),
      ...(postBackupHooks && postBackupHooks.length > 0
        ? { postBackupHooks }
        : {}),
    };

    const scheduleObject = {
      apiVersion: 'velero.io/v1',
      kind: 'Schedule',
      metadata: {
        name: scheduleName,
      },
      spec: {
        schedule: cronExpression.trim(),
        template,
      },
    };

    try {
      return await this.customObjectsApi.createNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'schedules',
        body: scheduleObject,
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 409) {
        throw new ConflictException(
          `Schedule "${scheduleName}" already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to create the Velero schedule.',
      );
    }
  }

  async pauseSchedule(name: string) {
    try {
      const patchBody = {
        spec: {
          paused: true,
        },
      };

      return await this.customObjectsApi.patchNamespacedCustomObject(
        'velero.io',
        'v1',
        'velero',
        'schedules',
        name,
        patchBody,
        undefined,
        undefined,
        {
          headers: { 'Content-Type': 'application/merge-patch+json' },
        },
      );
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Schedule "${name}" not found.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to pause the schedule.',
      );
    }
  }

  async resumeSchedule(name: string) {
    try {
      const patchBody = {
        spec: {
          paused: false,
        },
      };

      return await this.customObjectsApi.patchNamespacedCustomObject(
        'velero.io',
        'v1',
        'velero',
        'schedules',
        name,
        patchBody,
        undefined,
        undefined,
        {
          headers: { 'Content-Type': 'application/merge-patch+json' },
        },
      );
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Schedule "${name}" not found.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to resume the schedule.',
      );
    }
  }

  async deleteBackup(name: string) {
    try {
      return await this.customObjectsApi.deleteNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'backups',
        name,
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Backup "${name}" not found.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to delete the backup.',
      );
    }
  }

  async deleteRestore(name: string) {
    try {
      return await this.customObjectsApi.deleteNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'restores',
        name,
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Restore "${name}" not found.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to delete the restore.',
      );
    }
  }

  async deleteSchedule(name: string) {
    try {
      return await this.customObjectsApi.deleteNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'schedules',
        name,
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 404) {
        throw new NotFoundException(
          `Schedule "${name}" not found.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to delete the schedule.',
      );
    }
  }

  async getNamespaces(): Promise<string[]> {
    try {
      const response = await this.coreApi.listNamespace();

      const namespaces = response.items
        .map((ns) => ns.metadata?.name)
        .filter((name): name is string => !!name)
        .sort();

      return namespaces;
    } catch (error) {
      console.error('Error loading namespaces:', error);
      throw new InternalServerErrorException(
        'Failed to fetch cluster namespaces.',
      );
    }
  }

  async getStorageLocations(): Promise<
    Array<{ name: string; phase: string }>
  > {
    try {
      const response =
        await this.customObjectsApi.listNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'backupstoragelocations',
        });

      const locations = (response.items as any[]).map(
        (location) => ({
          name: location.metadata?.name ?? 'unknown',
          phase: location.status?.phase ?? 'Unknown',
        }),
      );

      return locations;
    } catch (error) {
      console.error('Error loading storage locations:', error);
      throw new InternalServerErrorException(
        'Failed to fetch storage locations.',
      );
    }
  }

  async verifyBackupIntegrity(name: string) {
    try {
      const backup = await this.getBackup(name);

      return {
        name: backup.name,
        status: backup.status,
        phase: backup.status,
        valid: backup.status === 'Completed',
        itemsBackedUp: backup.itemsBackedUp,
        totalItems: backup.totalItems,
        completionTime: backup.completedAt,
        createdAt: backup.createdAt,
        failureReason: backup.status === 'Failed' ? 'Backup failed during execution' : null,
      };
    } catch (error) {
      throw new InternalServerErrorException(
        'Failed to verify backup integrity.',
      );
    }
  }

  async getBackupValidation(name: string) {
    try {
      const response =
        await this.customObjectsApi.getNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'backups',
          name,
        });

      const backup = response as any;

      return {
        name: backup.metadata?.name,
        status: backup.status?.phase,
        validationErrors: backup.status?.validationErrors || [],
        warnings: backup.status?.warnings,
        errors: backup.status?.errors,
        resourcesIncluded: {
          namespaces: backup.spec?.includedNamespaces?.length || 0,
          resources: backup.status?.progress?.itemsBackedUp || 0,
        },
        backupSize: backup.status?.backupItemsSize || 'Unknown',
      };
    } catch (error) {
      throw new InternalServerErrorException(
        'Failed to get backup validation data.',
      );
    }
  }

  async createDryRunRestore(
    backupName: string,
    stagingNamespace: string,
  ) {
    try {
      const restoreName = `dry-run-${backupName}-${Date.now()}`;

      const restore = {
        apiVersion: 'velero.io/v1',
        kind: 'Restore',
        metadata: {
          name: restoreName,
          namespace: 'velero',
        },
        spec: {
          backupName,
          dryRun: true,
          includedNamespaces: ['*'],
          restorePVs: false,
        },
      };

      await this.customObjectsApi.createNamespacedCustomObject({
        group: 'velero.io',
        version: 'v1',
        namespace: 'velero',
        plural: 'restores',
        body: restore,
      });

      return {
        name: restoreName,
        backupName,
        dryRun: true,
        status: 'Created',
        message: `Dry-run restore created: ${restoreName}`,
      };
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? (error as { code?: number }).code
          : undefined;

      if (statusCode === 409) {
        throw new ConflictException(
          `Restore "${restoreName}" already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'Failed to create dry-run restore.',
      );
    }
  }

  async getDryRunRestores(backupName: string) {
    try {
      const response =
        await this.customObjectsApi.listNamespacedCustomObject({
          group: 'velero.io',
          version: 'v1',
          namespace: 'velero',
          plural: 'restores',
        });

      const restores = (response.items as any[]) || [];

      const dryRuns = restores.filter((r) => {
        const isDryRun = r.spec?.dryRun === true;
        const isForBackup = r.spec?.backupName === backupName;
        return isDryRun && isForBackup;
      });

      return dryRuns.map((r) => ({
        name: r.metadata?.name,
        backupName: r.spec?.backupName,
        status: r.status?.phase || 'Unknown',
        dryRun: true,
        createdAt: r.metadata?.creationTimestamp,
        completedAt: r.status?.completionTimestamp,
        itemsRestored: r.status?.progress?.itemsRestored || 0,
        totalItems: r.status?.progress?.totalItems || 0,
      }));
    } catch (error) {
      throw new InternalServerErrorException(
        'Failed to get dry-run restores.',
      );
    }
  }

  async getClusterInfo() {
    try {
      const kc = new k8s.KubeConfig();
      kc.loadFromDefault();

      // Get current context
      const currentContextName = kc.getCurrentContext();

      if (!currentContextName) {
        return {
          clusterName: 'Default Cluster',
          context: 'default',
        };
      }

      // Get the context object
      const context = kc.contexts.find(
        (ctx) => ctx.name === currentContextName,
      );

      if (!context || !context.cluster) {
        return {
          clusterName: currentContextName,
          context: currentContextName,
        };
      }

      // Get the cluster object
      const cluster = kc.clusters.find(
        (c) => c.name === context.cluster,
      );

      let clusterName = cluster?.name || context.cluster || 'Unknown Cluster';

      // Extract cluster name from ARN if it's an AWS ARN
      // ARN format: arn:aws:eks:region:account-id:cluster/cluster-name
      if (clusterName.includes('arn:aws:')) {
        const match = clusterName.match(/cluster\/(.+)$/);
        if (match && match[1]) {
          clusterName = match[1];
        }
      }

      return {
        clusterName,
        context: currentContextName,
        server: cluster?.server,
      };
    } catch (error) {
      console.error('Failed to get cluster info:', error);
      return {
        clusterName: 'Connected Cluster',
        context: 'unknown',
      };
    }
  }

}
