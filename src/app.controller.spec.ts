import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: AppService;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
    appService = app.get<AppService>(AppService);
  });

  describe('GET /', () => {
    it('should return health check with application info', () => {
      const result = appController.getHealthCheck();

      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('application');
      expect(result.application).toHaveProperty('name');
      expect(result.application).toHaveProperty('version');
      expect(result.application).toHaveProperty('description');
      expect(result).toHaveProperty('environment');
      expect(result.environment).toHaveProperty('nodeVersion');
      expect(result.environment).toHaveProperty('platform');
      expect(result.environment).toHaveProperty('uptime');
    });

    it('should have valid timestamp in ISO format', () => {
      const result = appController.getHealthCheck();
      const timestamp = new Date(result.timestamp);
      expect(timestamp.toString()).not.toBe('Invalid Date');
    });

    it('should have positive uptime', () => {
      const result = appController.getHealthCheck();
      expect(result.environment.uptime).toBeGreaterThan(0);
    });
  });
});
