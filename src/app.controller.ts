import { Controller, Get } from '@nestjs/common';
import type { HealthCheckResponse } from './app.service';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  getHealthCheck(): HealthCheckResponse {
    return this.appService.getHealthCheck();
  }
}
