import { Test, TestingModule } from '@nestjs/testing';
import { RoleEnum } from '../common/enums/role.enum';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

// ── Fixtures ──────────────────────────────────────────────────────────────────
const mockRole = {
  id: 'role-uuid',
  name: RoleEnum.USER,
  users: [],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockRolesService: Partial<RolesService> = {
  create: jest.fn().mockResolvedValue(mockRole),
  findAll: jest.fn().mockResolvedValue([mockRole]),
  findOne: jest.fn().mockResolvedValue(mockRole),
  update: jest.fn().mockResolvedValue({ ...mockRole, name: RoleEnum.ADMIN }),
  remove: jest.fn().mockResolvedValue(undefined),
};

// ── Test suite ────────────────────────────────────────────────────────────────
describe('RolesController', () => {
  let controller: RolesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RolesController],
      providers: [{ provide: RolesService, useValue: mockRolesService }],
    }).compile();

    controller = module.get(RolesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  describe('create()', () => {
    it('should delegate to rolesService.create', async () => {
      const result = await controller.create({ name: RoleEnum.USER });
      expect(mockRolesService.create).toHaveBeenCalledWith({
        name: RoleEnum.USER,
      });
      expect(result).toEqual(mockRole);
    });
  });

  describe('findAll()', () => {
    it('should return all roles', async () => {
      const result = await controller.findAll();
      expect(mockRolesService.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockRole]);
    });
  });

  describe('findOne()', () => {
    it('should return a single role by id', async () => {
      const result = await controller.findOne('role-uuid');
      expect(mockRolesService.findOne).toHaveBeenCalledWith('role-uuid');
      expect(result).toEqual(mockRole);
    });
  });

  describe('update()', () => {
    it('should update the role', async () => {
      const result = await controller.update('role-uuid', {
        name: RoleEnum.ADMIN,
      });
      expect(mockRolesService.update).toHaveBeenCalledWith('role-uuid', {
        name: RoleEnum.ADMIN,
      });
      expect(result.name).toBe(RoleEnum.ADMIN);
    });
  });

  describe('remove()', () => {
    it('should remove the role', async () => {
      await controller.remove('role-uuid');
      expect(mockRolesService.remove).toHaveBeenCalledWith('role-uuid');
    });
  });
});
