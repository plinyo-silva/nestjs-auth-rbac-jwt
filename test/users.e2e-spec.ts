/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/**
 * Users RBAC E2E tests
 *
 * Verifies that:
 *  - ADMIN can list all users, read/update/delete any user
 *  - USER can only read and update their own profile
 *  - Unauthenticated requests are rejected with 401
 *  - Forbidden cross-user access is rejected with 403
 *
 * Uses SQLite in-memory + Argon2 mock for speed.
 */

// ── Argon2 mock ───────────────────────────────────────────────────────────────
jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('$argon2id$test-hash'),
  verify: jest.fn().mockResolvedValue(true),
  argon2id: 2,
}));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';

import { TypeOrmModule as TypeOrmFeature } from '@nestjs/typeorm';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { JwtRefreshStrategy } from '../src/auth/strategies/jwt-refresh.strategy';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { RoleEnum } from '../src/common/enums/role.enum';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { Role } from '../src/roles/entities/role.entity';
import { RolesService } from '../src/roles/roles.service';
import { User } from '../src/users/entities/user.entity';
import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';

// ── Helper: bootstrap a minimal app ──────────────────────────────────────────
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
    controllers: [AuthController, UsersController],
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
  // RolesGuard needs the Reflector from the app's DI container
  app.useGlobalGuards(new RolesGuard(app.get(Reflector)));
  await app.init();
  return app;
}

// ── Test suite ────────────────────────────────────────────────────────────────
describe('Users RBAC (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let userToken: string;
  let userId: string;

  // Seed an ADMIN and a regular USER manually using the DB via services.
  beforeAll(async () => {
    app = await buildApp();

    // Register regular user (gets USER role automatically)
    await request(app.getHttpServer()).post('/auth/register').send({
      email: 'user@example.com',
      username: 'regularuser',
      password: 'Password1!',
    });

    const loginUserRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'user@example.com', password: 'Password1!' });

    userToken = (loginUserRes.body as { accessToken: string }).accessToken;

    // To create an admin we seed through the RolesService + UsersService directly
    const rolesService = app.get(RolesService);
    const usersService = app.get(UsersService);

    let adminRole = await rolesService.findByName(RoleEnum.ADMIN);
    if (!adminRole)
      adminRole = await rolesService.create({ name: RoleEnum.ADMIN });

    // Create admin user with ADMIN role
    await usersService.create(
      {
        email: 'admin@example.com',
        username: 'adminuser',
        password: 'Password1!',
      },
      [adminRole],
    );

    const loginAdminRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'Password1!' });

    adminToken = (loginAdminRes.body as { accessToken: string }).accessToken;

    // Capture the regular user's id for self-access tests
    const profileRes = await request(app.getHttpServer())
      .get('/auth/profile')
      .set('Authorization', `Bearer ${userToken}`);
    userId = (profileRes.body as { id: string }).id;
  });

  afterAll(() => app.close());

  // ── GET /users ─────────────────────────────────────────────────────────────
  describe('GET /users', () => {
    it('ADMIN should list all users (200)', async () => {
      const res = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('USER should be rejected with 403', async () => {
      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });

    it('should return 401 without token', async () => {
      await request(app.getHttpServer()).get('/users').expect(401);
    });
  });

  // ── GET /users/:id ─────────────────────────────────────────────────────────
  describe('GET /users/:id', () => {
    it('ADMIN should access any user profile (200)', async () => {
      await request(app.getHttpServer())
        .get(`/users/${userId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });

    it('USER should access their own profile (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/users/${userId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body).not.toHaveProperty('password');
      expect(res.body).not.toHaveProperty('hashedRefreshToken');
    });

    it("USER should not access another user's profile (403)", async () => {
      const adminProfileRes = await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', `Bearer ${adminToken}`);
      const adminId = (adminProfileRes.body as { id: string }).id;

      await request(app.getHttpServer())
        .get(`/users/${adminId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });

    it('should return 404 for a non-existent user', async () => {
      await request(app.getHttpServer())
        .get('/users/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });

  // ── PATCH /users/:id ───────────────────────────────────────────────────────
  describe('PATCH /users/:id', () => {
    it('USER should update their own profile (200)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/users/${userId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ username: 'updateduser' })
        .expect(200);

      expect(res.body.username).toBe('updateduser');
    });

    it("USER should not update another user's profile (403)", async () => {
      const adminProfileRes = await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', `Bearer ${adminToken}`);
      const adminId = (adminProfileRes.body as { id: string }).id;

      await request(app.getHttpServer())
        .patch(`/users/${adminId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ username: 'hack' })
        .expect(403);
    });

    it('ADMIN should update any user (200)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/users/${userId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'adminrenamed' })
        .expect(200);

      expect(res.body.username).toBe('adminrenamed');
    });
  });

  // ── DELETE /users/:id ──────────────────────────────────────────────────────
  describe('DELETE /users/:id', () => {
    it('USER should not delete any user (403)', async () => {
      await request(app.getHttpServer())
        .delete(`/users/${userId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });

    it('ADMIN should delete a user (204)', async () => {
      // Register a throwaway user
      await request(app.getHttpServer()).post('/auth/register').send({
        email: 'todelete@example.com',
        username: 'todelete',
        password: 'Password1!',
      });

      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'todelete@example.com', password: 'Password1!' });

      const tempProfile = await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', `Bearer ${loginRes.body.accessToken}`);

      const tempId = (tempProfile.body as { id: string }).id;

      await request(app.getHttpServer())
        .delete(`/users/${tempId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);
    });
  });
});
