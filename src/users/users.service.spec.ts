import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoleEnum } from '../common/enums/role.enum';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

// ── Argon2 mock ──────────────────────────────────────────────────────────────
jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('$argon2id$hashed'),
  argon2id: 2,
}));

import * as argon2 from 'argon2';

// ── Fixtures ──────────────────────────────────────────────────────────────────
const makeUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'user-uuid',
    email: 'user@example.com',
    username: 'testuser',
    password: '$argon2id$original-hash',
    hashedRefreshToken: null,
    isActive: true,
    roles: [{ id: 'r1', name: RoleEnum.USER }],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as unknown as User;

// ── Test suite ────────────────────────────────────────────────────────────────
describe('UsersService', () => {
  let service: UsersService;
  let repo: jest.Mocked<Repository<User>>;

  beforeEach(async () => {
    const mockRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
    } as unknown as jest.Mocked<Repository<User>>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: mockRepo },
      ],
    }).compile();

    service = module.get(UsersService);
    repo = module.get(getRepositoryToken(User));
  });

  afterEach(() => jest.clearAllMocks());

  // ── create ─────────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('should hash password and return safe user (no password/token fields)', async () => {
      repo.findOne.mockResolvedValue(null); // email & username both available
      repo.create.mockReturnValue(makeUser());
      repo.save.mockResolvedValue(makeUser());

      const result = await service.create({
        email: 'user@example.com',
        username: 'testuser',
        password: 'Password1!',
      });

      expect(argon2.hash).toHaveBeenCalledWith(
        'Password1!',
        expect.any(Object),
      );
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('hashedRefreshToken');
      expect(result.email).toBe('user@example.com');
    });

    it('should throw ConflictException when email is already taken', async () => {
      repo.findOne.mockResolvedValueOnce(makeUser()); // email collision

      await expect(
        service.create({
          email: 'dup@example.com',
          username: 'new',
          password: 'Password1!',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when username is already taken', async () => {
      repo.findOne
        .mockResolvedValueOnce(null) // email OK
        .mockResolvedValueOnce(makeUser()); // username collision

      await expect(
        service.create({
          email: 'new@example.com',
          username: 'taken',
          password: 'Password1!',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ── findAll ────────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('should return an array of safe users', async () => {
      repo.find.mockResolvedValue([makeUser()]);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(result[0]).not.toHaveProperty('password');
    });
  });

  // ── findOne ────────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('should return a safe user by id', async () => {
      repo.findOne.mockResolvedValue(makeUser());

      const result = await service.findOne('user-uuid');

      expect(result.id).toBe('user-uuid');
      expect(result).not.toHaveProperty('password');
    });

    it('should throw NotFoundException when user is not found', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.findOne('unknown-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── findByEmail ────────────────────────────────────────────────────────────
  describe('findByEmail()', () => {
    it('should return the full user entity (with password)', async () => {
      repo.findOne.mockResolvedValue(makeUser());

      const result = await service.findByEmail('user@example.com');

      expect(result).toBeDefined();
      expect(result?.password).toBeDefined();
    });

    it('should return null when user is not found', async () => {
      repo.findOne.mockResolvedValue(null);
      expect(await service.findByEmail('ghost@example.com')).toBeNull();
    });
  });

  // ── update ─────────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('should update and return the safe user', async () => {
      const updated = makeUser({ username: 'renamed' });
      repo.findOne.mockResolvedValue(makeUser());
      repo.save.mockResolvedValue(updated);

      const result = await service.update('user-uuid', { username: 'renamed' });

      expect(result.username).toBe('renamed');
      expect(result).not.toHaveProperty('password');
    });

    it('should hash new password when it is provided', async () => {
      repo.findOne.mockResolvedValue(makeUser());
      repo.save.mockResolvedValue(makeUser({ password: '$argon2id$hashed' }));

      await service.update('user-uuid', { password: 'NewPass1!' });

      expect(argon2.hash).toHaveBeenCalledWith('NewPass1!', expect.any(Object));
    });

    it('should throw NotFoundException when user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.update('unknown-id', { username: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── remove ─────────────────────────────────────────────────────────────────
  describe('remove()', () => {
    it('should remove the user', async () => {
      const user = makeUser();
      repo.findOne.mockResolvedValue(user);
      repo.remove.mockResolvedValue(user);

      await service.remove('user-uuid');

      expect(repo.remove).toHaveBeenCalledWith(user);
    });

    it('should throw NotFoundException when user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove('unknown-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── updateRefreshToken ─────────────────────────────────────────────────────
  describe('updateRefreshToken()', () => {
    it('should call repository update with given values', async () => {
      repo.update.mockResolvedValue({} as any);

      await service.updateRefreshToken('user-uuid', '$argon2id$hash');

      expect(repo.update).toHaveBeenCalledWith('user-uuid', {
        hashedRefreshToken: '$argon2id$hash',
      });
    });

    it('should accept null (logout case)', async () => {
      repo.update.mockResolvedValue({} as any);

      await service.updateRefreshToken('user-uuid', null);

      expect(repo.update).toHaveBeenCalledWith('user-uuid', {
        hashedRefreshToken: null,
      });
    });
  });
});
