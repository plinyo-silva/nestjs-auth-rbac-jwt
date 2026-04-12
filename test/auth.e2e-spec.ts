/**
 * Authentication E2E tests
 *
 * Uses SQLite in-memory to avoid a real PostgreSQL dependency.
 * Argon2 is mocked to keep tests fast (hashing would add several seconds each).
 */

// ── Argon2 mock (must be declared before any imports that use it) ─────────────
jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('$argon2id$test-hash'),
  verify: jest.fn().mockResolvedValue(true),
  argon2id: 2,
}));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import request from 'supertest';
import { App } from 'supertest/types';

import { TypeOrmModule as TypeOrmFeature } from '@nestjs/typeorm';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { JwtRefreshStrategy } from '../src/auth/strategies/jwt-refresh.strategy';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { Role } from '../src/roles/entities/role.entity';
import { RolesService } from '../src/roles/roles.service';
import { User } from '../src/users/entities/user.entity';
import { UsersService } from '../src/users/users.service';

// ── Helpers ───────────────────────────────────────────────────────────────────
async function buildApp(): Promise<INestApplication<App>> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      TypeOrmModule.forRoot({
        type: 'better-sqlite3',
        database: ':memory:',
        entities: [User, Role],
        synchronize: true,
        dropSchema: true,
      }),
      TypeOrmFeature.forFeature([User, Role]),
      PassportModule.register({ defaultStrategy: 'jwt' }),
      JwtModule.registerAsync({
        inject: [ConfigService],
        useFactory: (cfg: ConfigService) => ({
          secret: cfg.get('JWT_ACCESS_SECRET', 'test-access-secret'),
          signOptions: { expiresIn: '15m' },
        }),
      }),
    ],
    controllers: [AuthController],
    providers: [
      AuthService,
      UsersService,
      RolesService,
      JwtStrategy,
      JwtRefreshStrategy,
      { provide: APP_GUARD, useClass: JwtAuthGuard },
    ],
  }).compile();

  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}

// ── Test suite ────────────────────────────────────────────────────────────────
describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  const REGISTER_DTO = {
    email: 'alice@example.com',
    username: 'alice',
    password: 'Password1!',
  };
  const LOGIN_DTO = {
    email: REGISTER_DTO.email,
    password: REGISTER_DTO.password,
  };

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    // Reset verify mock to return true by default before each test
    (argon2.verify as jest.Mock).mockResolvedValue(true);
  });

  // ── POST /auth/register ────────────────────────────────────────────────────
  describe('POST /auth/register', () => {
    it('should register a new user and return tokens (201)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(REGISTER_DTO)
        .expect(201);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should reject duplicate email with 409', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(REGISTER_DTO)
        .expect(409);
    });

    it('should reject invalid email with 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'not-an-email',
          username: 'test',
          password: 'Password1!',
        })
        .expect(400);
    });

    it('should reject a weak password with 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'weak@example.com',
          username: 'weak',
          password: 'password',
        })
        .expect(400);
    });

    it('should reject extra unknown fields with 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...REGISTER_DTO, email: 'extra@example.com', unknown: 'field' })
        .expect(400);
    });
  });

  // ── POST /auth/login ───────────────────────────────────────────────────────
  describe('POST /auth/login', () => {
    it('should login and return tokens (200)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send(LOGIN_DTO)
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should reject wrong password with 401', async () => {
      (argon2.verify as jest.Mock).mockResolvedValueOnce(false);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: LOGIN_DTO.email, password: 'WrongPass1!' })
        .expect(401);
    });

    it('should reject unknown email with 401', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'ghost@example.com', password: 'Password1!' })
        .expect(401);
    });

    it('should return 400 for missing fields', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'alice@example.com' })
        .expect(400);
    });
  });

  // ── GET /auth/profile ──────────────────────────────────────────────────────
  describe('GET /auth/profile', () => {
    it('should return the user profile when authenticated (200)', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send(LOGIN_DTO);

      const { accessToken } = loginRes.body as { accessToken: string };

      const res = await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('email', REGISTER_DTO.email);
    });

    it('should return 401 without a token', async () => {
      await request(app.getHttpServer()).get('/auth/profile').expect(401);
    });

    it('should return 401 with an invalid token', async () => {
      await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', 'Bearer invalidtoken')
        .expect(401);
    });
  });

  // ── POST /auth/logout ──────────────────────────────────────────────────────
  describe('POST /auth/logout', () => {
    it('should invalidate the token (200)', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send(LOGIN_DTO);

      const { accessToken } = loginRes.body as { accessToken: string };

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('should return 401 when called without a token', async () => {
      await request(app.getHttpServer()).post('/auth/logout').expect(401);
    });
  });

  // ── POST /auth/refresh ─────────────────────────────────────────────────────
  describe('POST /auth/refresh', () => {
    it('should issue new tokens when called with a valid refresh token (200)', async () => {
      // Login to get tokens
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send(LOGIN_DTO);

      const { refreshToken } = loginRes.body as { refreshToken: string };

      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Authorization', `Bearer ${refreshToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should return 401 with an invalid refresh token', async () => {
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Authorization', 'Bearer not-a-valid-token')
        .expect(401);
    });
  });
});
