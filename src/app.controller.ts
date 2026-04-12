import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { HealthCheckResponse } from './app.service';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Health Check',
    description: 'Get application health status and version information',
  })
  @ApiResponse({
    status: 200,
    description: 'Application is healthy and running',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        timestamp: { type: 'string', example: '2024-01-15T10:30:00Z' },
        application: {
          type: 'object',
          properties: {
            name: { type: 'string', example: 'nestjs-auth-rbac-jwt' },
            version: { type: 'string', example: '0.1.0' },
            description: { type: 'string' },
          },
        },
        environment: {
          type: 'object',
          properties: {
            nodeVersion: { type: 'string', example: 'v20.10.0' },
            platform: { type: 'string', example: 'linux' },
            uptime: { type: 'number', example: 1234.56 },
          },
        },
      },
    },
  })
  getHealthCheck(): HealthCheckResponse {
    return this.appService.getHealthCheck();
  }
}
