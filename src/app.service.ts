import { Injectable } from '@nestjs/common';
import { readFileSync } from 'fs';
import { resolve } from 'path';

export interface HealthCheckResponse {
  status: 'ok';
  timestamp: string;
  application: {
    name: string;
    version: string;
    description: string;
  };
  environment: {
    nodeVersion: string;
    platform: string;
    uptime: number;
  };
}

@Injectable()
export class AppService {
  private packageJson: any;

  constructor() {
    this.loadPackageJson();
  }

  private loadPackageJson(): void {
    try {
      const packagePath = resolve(__dirname, '../package.json');
      const packageContent = readFileSync(packagePath, 'utf-8');
      this.packageJson = JSON.parse(packageContent);
    } catch (error) {
      this.packageJson = { name: 'nestjs-auth-rbac-jwt', version: 'unknown' };
    }
  }

  getHealthCheck(): HealthCheckResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      application: {
        name: this.packageJson.name || 'nestjs-auth-rbac-jwt',
        version: this.packageJson.version || 'unknown',
        description: this.packageJson.description || '',
      },
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        uptime: process.uptime(),
      },
    };
  }
}
