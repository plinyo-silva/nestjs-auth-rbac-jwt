import { Test, TestingModule } from '@nestjs/testing';
import { RoleEnum } from '../common/enums/role.enum';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

const MOCK_TOKENS = { accessToken: 'access-jwt', refreshToken: 'refresh-jwt' };

const mockAuthService: Partial<AuthService> = {
  register: jest.fn().mockResolvedValue(MOCK_TOKENS),
  login: jest.fn().mockResolvedValue(MOCK_TOKENS),
  logout: jest.fn().mockResolvedValue(undefined),
  refreshTokens: jest.fn().mockResolvedValue(MOCK_TOKENS),
};

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get(AuthController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register()', () => {
    it('should call authService.register and return tokens', async () => {
      const dto = {
        email: 'user@example.com',
        username: 'tester',
        password: 'Password1!',
      };
      const result = await controller.register(dto);
      expect(mockAuthService.register).toHaveBeenCalledWith(dto);
      expect(result).toEqual(MOCK_TOKENS);
    });
  });

  describe('login()', () => {
    it('should call authService.login and return tokens', async () => {
      const dto = { email: 'user@example.com', password: 'Password1!' };
      const result = await controller.login(dto);
      expect(mockAuthService.login).toHaveBeenCalledWith(dto);
      expect(result).toEqual(MOCK_TOKENS);
    });
  });

  describe('logout()', () => {
    it('should call authService.logout with the user id', async () => {
      await controller.logout('user-uuid');
      expect(mockAuthService.logout).toHaveBeenCalledWith('user-uuid');
    });
  });

  describe('refreshTokens()', () => {
    it('should call authService.refreshTokens with id and token', async () => {
      const user = { id: 'user-uuid', refreshToken: 'raw-refresh' };
      const result = await controller.refreshTokens(user);
      expect(mockAuthService.refreshTokens).toHaveBeenCalledWith(
        user.id,
        user.refreshToken,
      );
      expect(result).toEqual(MOCK_TOKENS);
    });
  });

  describe('getProfile()', () => {
    it('should return the current user from JWT payload', () => {
      const user = {
        id: 'user-uuid',
        email: 'user@example.com',
        roles: [RoleEnum.USER],
      };
      expect(controller.getProfile(user)).toEqual(user);
    });
  });
});
