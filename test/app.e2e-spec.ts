import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';

/**
 * Lightweight sanity test: only the root endpoint is tested, using a module
 * that does not connect to a real database.
 */
describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [],
          synchronize: true,
          dropSchema: true,
        }),
      ],
      controllers: [AppController],
      providers: [AppService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterAll(() => app.close());

  it('GET / should return 200 with health check info (public route)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('status', 'ok');
        expect(res.body).toHaveProperty('timestamp');
        expect(res.body).toHaveProperty('application');
        expect(res.body.application).toHaveProperty('name');
        expect(res.body.application).toHaveProperty('version');
        expect(res.body).toHaveProperty('environment');
        expect(res.body.environment).toHaveProperty('nodeVersion');
        expect(res.body.environment).toHaveProperty('platform');
        expect(res.body.environment).toHaveProperty('uptime');
      });
  });
});
