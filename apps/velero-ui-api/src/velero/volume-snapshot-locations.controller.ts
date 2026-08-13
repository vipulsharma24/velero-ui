import {
  Body,
  Controller,
  Get,
  Post,
} from '@nestjs/common';

import {
  VeleroService,
} from './velero.service';

@Controller('volume-snapshot-locations')
export class VolumeSnapshotLocationsController {
  constructor(
    private readonly veleroService: VeleroService,
  ) {}

  @Get()
  async getVolumeSnapshotLocations() {
    return this.veleroService.getVolumeSnapshotLocations();
  }

  @Post()
  async createVolumeSnapshotLocation(@Body() body: Record<string, unknown>) {
    return this.veleroService.createVolumeSnapshotLocation(body);
  }
}
