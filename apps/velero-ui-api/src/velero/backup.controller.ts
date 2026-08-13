import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';

import {
  CreateBackupRequest,
  VeleroService,
} from './velero.service';

@Controller('backups')
export class BackupController {
  constructor(
    private readonly veleroService: VeleroService,
  ) {}

  @Get()
  async getBackups(
    @Query('namespace') namespace?: string,
  ) {
    return this.veleroService.getBackups(namespace);
  }

  @Get('namespaces')
  async getNamespaces() {
    return this.veleroService.getNamespaces();
  }

  @Get('storage-locations')
  async getStorageLocations() {
    return this.veleroService.getStorageLocations();
  }

  @Post('storage-locations')
  async createStorageLocation(@Body() body: Record<string, unknown>) {
    return this.veleroService.createBackupStorageLocation(body);
  }

  @Get(':name')
  async getBackup(@Param('name') name: string) {
    return this.veleroService.getBackup(name);
  }

  @Post()
  async createBackup(
    @Body() request: CreateBackupRequest,
  ) {
    return this.veleroService.createBackup(request);
  }

  @Delete(':name')
  async deleteBackup(@Param('name') name: string) {
    return this.veleroService.deleteBackup(name);
  }

  @Get(':name/verify')
  async verifyBackup(@Param('name') name: string) {
    return this.veleroService.verifyBackupIntegrity(name);
  }

  @Get(':name/validation')
  async getValidation(@Param('name') name: string) {
    return this.veleroService.getBackupValidation(name);
  }

  @Post(':name/dry-run')
  async createDryRun(@Param('name') name: string) {
    return this.veleroService.createDryRunRestore(
      name,
      `dry-run-${name}`,
    );
  }

  @Get(':name/dry-runs')
  async getDryRuns(@Param('name') name: string) {
    return this.veleroService.getDryRunRestores(name);
  }
}
