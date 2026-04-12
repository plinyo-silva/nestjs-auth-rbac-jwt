import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { ARGON2_OPTIONS } from '../common/constants';
import { RoleEnum } from '../common/enums/role.enum';
import { RolesService } from '../roles/roles.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/create-auth.dto';
import { RegisterDto } from './dto/update-auth.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { Tokens } from './interfaces/tokens.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<Tokens> {
    // Ensure default USER role exists (idempotent)
    let userRole = await this.rolesService.findByName(RoleEnum.USER);
    if (!userRole) {
      userRole = await this.rolesService.create({ name: RoleEnum.USER });
    }

    const user = await this.usersService.create(
      { email: dto.email, username: dto.username, password: dto.password },
      [userRole],
    );

    const roleNames: string[] = user.roles?.map((r) => r.name as string) ?? [
      RoleEnum.USER,
    ];

    const tokens = await this.generateTokens(user.id, user.email, roleNames);
    await this.persistRefreshToken(user.id, tokens.refreshToken);
    return tokens;
  }

  async login(dto: LoginDto): Promise<Tokens> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const passwordMatches = await argon2.verify(user.password, dto.password);
    if (!passwordMatches)
      throw new UnauthorizedException('Invalid credentials');

    const roleNames = user.roles?.map((r) => r.name as string) ?? [];
    const tokens = await this.generateTokens(user.id, user.email, roleNames);
    await this.persistRefreshToken(user.id, tokens.refreshToken);
    return tokens;
  }

  async logout(userId: string): Promise<void> {
    await this.usersService.updateRefreshToken(userId, null);
  }

  async refreshTokens(userId: string, refreshToken: string): Promise<Tokens> {
    const user = await this.usersService.findByIdWithRefreshToken(userId);
    if (!user?.hashedRefreshToken)
      throw new ForbiddenException('Access denied');

    const tokenMatches = await argon2.verify(
      user.hashedRefreshToken,
      refreshToken,
    );
    if (!tokenMatches) throw new ForbiddenException('Access denied');

    const roleNames = user.roles?.map((r) => r.name as string) ?? [];
    const tokens = await this.generateTokens(user.id, user.email, roleNames);
    await this.persistRefreshToken(user.id, tokens.refreshToken);
    return tokens;
  }

  private async generateTokens(
    userId: string,
    email: string,
    roles: string[],
  ): Promise<Tokens> {
    const payload: JwtPayload = { sub: userId, email, roles };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>(
          'JWT_ACCESS_SECRET',
          'default-access-secret',
        ),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', '15m'),
      }),
      this.jwtService.signAsync(
        { sub: userId },
        {
          secret: this.config.get<string>(
            'JWT_REFRESH_SECRET',
            'default-refresh-secret',
          ),
          expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '7d'),
        },
      ),
    ]);

    return { accessToken, refreshToken };
  }

  private async persistRefreshToken(
    userId: string,
    refreshToken: string,
  ): Promise<void> {
    const hashed = await argon2.hash(refreshToken, ARGON2_OPTIONS);
    await this.usersService.updateRefreshToken(userId, hashed);
  }
}
