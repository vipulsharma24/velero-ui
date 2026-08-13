import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Patch,
  Query,
} from '@nestjs/common';

import {
  CreateScheduleRequest,
  VeleroService,
} from './velero.service';

@Controller('schedules')
export class ScheduleController {
  constructor(
    private readonly veleroService: VeleroService,
  ) {}

  @Get()
  async getSchedules(
    @Query('namespace') namespace?: string,
  ) {
    return this.veleroService.getSchedules(namespace);
  }

  @Get(':name')
  async getSchedule(@Param('name') name: string) {
    return this.veleroService.getSchedule(name);
  }

  @Post()
  async createSchedule(
    @Body() request: CreateScheduleRequest,
  ) {
    return this.veleroService.createSchedule(request);
  }

  @Patch(':name/pause')
  async pauseSchedule(@Param('name') name: string) {
    return this.veleroService.pauseSchedule(name);
  }

  @Patch(':name/resume')
  async resumeSchedule(@Param('name') name: string) {
    return this.veleroService.resumeSchedule(name);
  }

  @Delete(':name')
  async deleteSchedule(@Param('name') name: string) {
    return this.veleroService.deleteSchedule(name);
  }
}
