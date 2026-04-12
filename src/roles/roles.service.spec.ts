import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoleEnum } from '../common/enums/role.enum';
import { Role } from './entities/role.entity';
import { RolesService } from './roles.service';

// ── Fixture ───────────────────────────────────────────────────────────────────
const makeRole = (overrides: Partial<Role> = {}): Role =>
  ({
    id: 'role-uuid',
    name: RoleEnum.USER,
    users: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as Role;

// ── Test suite ────────────────────────────────────────────────────────────────
describe('RolesService', () => {
  let service: RolesService;
  let repo: jest.Mocked<Repository<Role>>;

  beforeEach(async () => {
    const mockRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
    } as unknown as jest.Mocked<Repository<Role>>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: getRepositoryToken(Role), useValue: mockRepo },
      ],
    }).compile();

    service = module.get(RolesService);
    repo = module.get(getRepositoryToken(Role));
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(service).toBeDefined());

  // ── create ───────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('should create and return a new role', async () => {
      repo.findOne.mockResolvedValue(null);
      repo.create.mockReturnValue(makeRole());
      repo.save.mockResolvedValue(makeRole());

      const result = await service.create({ name: RoleEnum.USER });

      expect(repo.save).toHaveBeenCalled();
      expect(result.name).toBe(RoleEnum.USER);
    });

    it('should throw ConflictException when role already exists', async () => {
      repo.findOne.mockResolvedValue(makeRole());

      await expect(service.create({ name: RoleEnum.USER })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ── findAll ───────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('should return an array of roles', async () => {
      repo.find.mockResolvedValue([
        makeRole(),
        makeRole({ name: RoleEnum.ADMIN }),
      ]);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
    });
  });

  // ── findOne ───────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('should return the role for a valid id', async () => {
      repo.findOne.mockResolvedValue(makeRole());

      const result = await service.findOne('role-uuid');

      expect(result.id).toBe('role-uuid');
    });

    it('should throw NotFoundException for unknown id', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.findOne('unknown')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── findByName ────────────────────────────────────────────────────────────
  describe('findByName()', () => {
    it('should return the role for a known name', async () => {
      repo.findOne.mockResolvedValue(makeRole());
      expect(await service.findByName(RoleEnum.USER)).toBeDefined();
    });

    it('should return null when role does not exist', async () => {
      repo.findOne.mockResolvedValue(null);
      expect(await service.findByName(RoleEnum.ADMIN)).toBeNull();
    });
  });

  // ── update ────────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('should update and return the role', async () => {
      repo.findOne.mockResolvedValue(makeRole());
      repo.save.mockResolvedValue(makeRole({ name: RoleEnum.ADMIN }));

      const result = await service.update('role-uuid', {
        name: RoleEnum.ADMIN,
      });

      expect(result.name).toBe(RoleEnum.ADMIN);
    });

    it('should throw NotFoundException for unknown id', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.update('unknown', { name: RoleEnum.ADMIN }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────
  describe('remove()', () => {
    it('should remove the role', async () => {
      const role = makeRole();
      repo.findOne.mockResolvedValue(role);
      repo.remove.mockResolvedValue(role);

      await service.remove('role-uuid');

      expect(repo.remove).toHaveBeenCalledWith(role);
    });

    it('should throw NotFoundException when role not found', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove('unknown')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
