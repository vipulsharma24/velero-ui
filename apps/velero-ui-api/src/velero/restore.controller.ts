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
  CreateRestoreRequest,
  VeleroService,
} from './velero.service';

@Controller('restores')
export class RestoreController {
  constructor(
    private readonly veleroService: VeleroService,
  ) {}

  @Get()
  async getRestores(
    @Query('namespace') namespace?: string,
  ) {
    return this.veleroService.getRestores(namespace);
  }

  @Get(':name')
  async getRestore(@Param('name') name: string) {
    return this.veleroService.getRestore(name);
  }

  @Post()
  async createRestore(
    @Body() request: CreateRestoreRequest,
  ) {
    return this.veleroService.createRestore(request);
  }

  @Delete(':name')
  async deleteRestore(@Param('name') name: string) {
    return this.veleroService.deleteRestore(name);
  }
}
