import { Controller, Get } from '@nestjs/common';

import { VeleroService } from './velero.service';

@Controller()
export class VeleroController {
  constructor(
    private readonly veleroService: VeleroService,
  ) {}

  @Get('/cluster-info')
  async getClusterInfo() {
    return this.veleroService.getClusterInfo();
  }
}
