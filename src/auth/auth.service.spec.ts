import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { RoleEnum } from '../common/enums/role.enum';
import { RolesService } from '../roles/roles.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

// ── Argon2 mock ─────────────────────────────────────────────────────────────
jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('$argon2id$hashed'),
  verify: jest.fn().mockResolvedValue(true),
  argon2id: 2,
}));

import * as argon2 from 'argon2';

// ── Fixtures ─────────────────────────────────────────────────────────────────
const mockRole = {
  id: 'role-uuid',
  name: RoleEnum.USER,
  users: [],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const safeUser = {
  id: 'user-uuid',
  email: 'user@example.com',
  username: 'testuser',
  roles: [mockRole],
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const fullUser = {
  ...safeUser,
  password: '$argon2id$hashed-password',
  hashedRefreshToken: null,
};

// ── Test suite ────────────────────────────────────────────────────────────────
describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let rolesService: jest.Mocked<RolesService>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            create: jest.fn(),
            findByEmail: jest.fn(),
            findByIdWithRefreshToken: jest.fn(),
            updateRefreshToken: jest.fn(),
          },
        },
        {
          provide: RolesService,
          useValue: {
            findByName: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: string) => def ?? 'test-secret'),
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    usersService = module.get(UsersService);
    rolesService = module.get(RolesService);
    jwtService = module.get(JwtService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── register ───────────────────────────────────────────────────────────────
  describe('register()', () => {
    it('should register a user and return tokens', async () => {
      rolesService.findByName.mockResolvedValue(mockRole as any);
      usersService.create.mockResolvedValue(safeUser as any);
      usersService.updateRefreshToken.mockResolvedValue();

      const result = await service.register({
        email: 'user@example.com',
        username: 'testuser',
        password: 'Password1!',
      });

      expect(rolesService.findByName).toHaveBeenCalledWith(RoleEnum.USER);
      expect(usersService.create).toHaveBeenCalledWith(
        {
          email: 'user@example.com',
          username: 'testuser',
          password: 'Password1!',
        },
        [mockRole],
      );
      expect(usersService.updateRefreshToken).toHaveBeenCalledWith(
        safeUser.id,
        '$argon2id$hashed',
      );
      expect(result).toEqual({
        accessToken: 'signed-jwt-token',
        refreshToken: 'signed-jwt-token',
      });
    });

    it('should create the USER role when it does not exist yet', async () => {
      rolesService.findByName.mockResolvedValue(null);
      rolesService.create.mockResolvedValue(mockRole as any);
      usersService.create.mockResolvedValue(safeUser as any);
      usersService.updateRefreshToken.mockResolvedValue();

      await service.register({
        email: 'user@example.com',
        username: 'testuser',
        password: 'Password1!',
      });

      expect(rolesService.create).toHaveBeenCalledWith({ name: RoleEnum.USER });
    });

    it('should propagate ConflictException from UsersService', async () => {
      rolesService.findByName.mockResolvedValue(mockRole as any);
      usersService.create.mockRejectedValue(
        new ConflictException('Email already in use'),
      );

      await expect(
        service.register({
          email: 'dup@example.com',
          username: 'dup',
          password: 'Password1!',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ── login ──────────────────────────────────────────────────────────────────
  describe('login()', () => {
    it('should return tokens for valid credentials', async () => {
      usersService.findByEmail.mockResolvedValue(fullUser as any);
      usersService.updateRefreshToken.mockResolvedValue();

      const result = await service.login({
        email: 'user@example.com',
        password: 'Password1!',
      });

      expect(argon2.verify).toHaveBeenCalledWith(
        fullUser.password,
        'Password1!',
      );
      expect(result).toEqual({
        accessToken: 'signed-jwt-token',
        refreshToken: 'signed-jwt-token',
      });
    });

    it('should throw UnauthorizedException when user not found', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(
        service.login({ email: 'ghost@example.com', password: 'Password1!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when password is wrong', async () => {
      usersService.findByEmail.mockResolvedValue(fullUser as any);
      (argon2.verify as jest.Mock).mockResolvedValueOnce(false);

      await expect(
        service.login({ email: 'user@example.com', password: 'WrongPass1!' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ── logout ─────────────────────────────────────────────────────────────────
  describe('logout()', () => {
    it('should clear the stored refresh token', async () => {
      usersService.updateRefreshToken.mockResolvedValue();

      await service.logout('user-uuid');

      expect(usersService.updateRefreshToken).toHaveBeenCalledWith(
        'user-uuid',
        null,
      );
    });
  });

  // ── refreshTokens ──────────────────────────────────────────────────────────
  describe('refreshTokens()', () => {
    it('should return new tokens when refresh token is valid', async () => {
      usersService.findByIdWithRefreshToken.mockResolvedValue({
        ...fullUser,
        hashedRefreshToken: '$argon2id$hashed-rt',
      } as any);
      usersService.updateRefreshToken.mockResolvedValue();

      const result = await service.refreshTokens(
        'user-uuid',
        'raw-refresh-token',
      );

      expect(argon2.verify).toHaveBeenCalledWith(
        '$argon2id$hashed-rt',
        'raw-refresh-token',
      );
      expect(result).toEqual({
        accessToken: 'signed-jwt-token',
        refreshToken: 'signed-jwt-token',
      });
    });

    it('should throw ForbiddenException when user has no stored refresh token', async () => {
      usersService.findByIdWithRefreshToken.mockResolvedValue({
        ...fullUser,
        hashedRefreshToken: null,
      } as any);

      await expect(
        service.refreshTokens('user-uuid', 'some-token'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when user is not found', async () => {
      usersService.findByIdWithRefreshToken.mockResolvedValue(null);

      await expect(
        service.refreshTokens('user-uuid', 'some-token'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when token hash does not match', async () => {
      usersService.findByIdWithRefreshToken.mockResolvedValue({
        ...fullUser,
        hashedRefreshToken: '$argon2id$hashed-rt',
      } as any);
      (argon2.verify as jest.Mock).mockResolvedValueOnce(false);

      await expect(
        service.refreshTokens('user-uuid', 'tampered-token'),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
