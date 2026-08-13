import { Module } from '@nestjs/common';
import { VeleroController } from './velero.controller';
import { BackupController } from './backup.controller';
import { RestoreController } from './restore.controller';
import { ScheduleController } from './schedule.controller';
import { VolumeSnapshotLocationsController } from './volume-snapshot-locations.controller';
import { VeleroService } from './velero.service';

@Module({
  controllers: [
    VeleroController,
    BackupController,
    RestoreController,
    ScheduleController,
    VolumeSnapshotLocationsController,
  ],
  providers: [VeleroService],
})
export class VeleroModule {}
