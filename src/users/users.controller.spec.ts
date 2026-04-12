import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { RoleEnum } from '../common/enums/role.enum';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

// ── Fixtures ──────────────────────────────────────────────────────────────────
const adminUser = {
  id: 'admin-uuid',
  email: 'admin@example.com',
  roles: [RoleEnum.ADMIN],
};
const regularUser = {
  id: 'user-uuid',
  email: 'user@example.com',
  roles: [RoleEnum.USER],
};

const safeUser = {
  id: 'user-uuid',
  email: 'user@example.com',
  username: 'testuser',
  isActive: true,
  roles: [{ id: 'r1', name: RoleEnum.USER }],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUsersService: Partial<UsersService> = {
  create: jest.fn().mockResolvedValue(safeUser),
  findAll: jest.fn().mockResolvedValue([safeUser]),
  findOne: jest.fn().mockResolvedValue(safeUser),
  update: jest.fn().mockResolvedValue(safeUser),
  remove: jest.fn().mockResolvedValue(undefined),
};

// ── Test suite ────────────────────────────────────────────────────────────────
describe('UsersController', () => {
  let controller: UsersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    }).compile();

    controller = module.get(UsersController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  // ── create ─────────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('should delegate to usersService.create', async () => {
      const dto = {
        email: 'new@example.com',
        username: 'newuser',
        password: 'Password1!',
      };
      const result = await controller.create(dto);
      expect(mockUsersService.create).toHaveBeenCalledWith(dto);
      expect(result).toEqual(safeUser);
    });
  });

  // ── findAll ────────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('should return the full user list', async () => {
      const result = await controller.findAll();
      expect(mockUsersService.findAll).toHaveBeenCalled();
      expect(result).toEqual([safeUser]);
    });
  });

  // ── findOne ────────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('should allow ADMIN to access any profile', async () => {
      await controller.findOne('some-other-uuid', adminUser as any);
      expect(mockUsersService.findOne).toHaveBeenCalledWith('some-other-uuid');
    });

    it('should allow USER to access their own profile', async () => {
      await controller.findOne(regularUser.id, regularUser as any);
      expect(mockUsersService.findOne).toHaveBeenCalledWith(regularUser.id);
    });

    it('should throw ForbiddenException when USER tries to access another profile', async () => {
      expect(() =>
        controller.findOne('other-uuid', regularUser as any),
      ).toThrow(ForbiddenException);
    });
  });

  // ── update ─────────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('should allow ADMIN to update any user', async () => {
      await controller.update('any-uuid', { username: 'x' }, adminUser as any);
      expect(mockUsersService.update).toHaveBeenCalledWith('any-uuid', {
        username: 'x',
      });
    });

    it('should allow USER to update their own profile', async () => {
      await controller.update(
        regularUser.id,
        { username: 'new' },
        regularUser as any,
      );
      expect(mockUsersService.update).toHaveBeenCalledWith(regularUser.id, {
        username: 'new',
      });
    });

    it('should throw ForbiddenException when USER tries to update another user', async () => {
      expect(() =>
        controller.update('other-uuid', {}, regularUser as any),
      ).toThrow(ForbiddenException);
    });
  });

  // ── remove ─────────────────────────────────────────────────────────────────
  describe('remove()', () => {
    it('should delegate to usersService.remove', async () => {
      await controller.remove('user-uuid');
      expect(mockUsersService.remove).toHaveBeenCalledWith('user-uuid');
    });
  });
});
