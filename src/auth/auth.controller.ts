import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtRefreshGuard } from '../common/guards/jwt-refresh.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/create-auth.dto';
import { RegisterDto } from './dto/update-auth.dto';
import type { RequestUser } from './interfaces/jwt-payload.interface';
import { Tokens } from './interfaces/tokens.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Register a new user account.
   * Returns a pair of JWT access + refresh tokens.
   */
  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() dto: RegisterDto): Promise<Tokens> {
    return this.authService.register(dto);
  }

  /**
   * Authenticate with email & password.
   * Returns a pair of JWT access + refresh tokens.
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<Tokens> {
    return this.authService.login(dto);
  }

  /**
   * Obtain a fresh access token using a valid refresh token.
   * Send the refresh token as `Authorization: Bearer <refresh_token>`.
   */
  @Public()
  @UseGuards(JwtRefreshGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refreshTokens(
    @GetUser() user: { id: string; refreshToken: string },
  ): Promise<Tokens> {
    return this.authService.refreshTokens(user.id, user.refreshToken);
  }

  /**
   * Invalidate the current refresh token (logout).
   * Requires a valid access token.
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@GetUser('id') userId: string): Promise<void> {
    return this.authService.logout(userId);
  }

  /**
   * Return the current authenticated user's identity from the JWT payload.
   */
  @Get('profile')
  getProfile(@GetUser() user: RequestUser): RequestUser {
    return user;
  }
}
