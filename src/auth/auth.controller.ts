import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtRefreshGuard } from '../common/guards/jwt-refresh.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/create-auth.dto';
import { TokensDto } from './dto/tokens.dto';
import { RegisterDto } from './dto/update-auth.dto';
import type { RequestUser } from './interfaces/jwt-payload.interface';
import { Tokens } from './interfaces/tokens.interface';

@ApiTags('Auth')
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
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Create a new user account with email and password. User gets USER role by default.',
  })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully',
    type: TokensDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or email/username already exists',
  })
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
  @ApiOperation({
    summary: 'Login user',
    description:
      'Authenticate user with email and password. Returns access and refresh tokens.',
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    type: TokensDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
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
  @ApiOperation({
    summary: 'Refresh access token',
    description:
      'Get a new access token using a valid refresh token. Send the refresh token in Authorization header.',
  })
  @ApiBearerAuth('refresh-token')
  @ApiResponse({
    status: 200,
    description: 'Tokens refreshed successfully',
    type: TokensDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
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
  @ApiOperation({
    summary: 'Logout user',
    description: 'Invalidate the refresh token and logout the user.',
  })
  @ApiBearerAuth('access-token')
  @ApiResponse({ status: 200, description: 'Logout successful' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  logout(@GetUser('id') userId: string): Promise<void> {
    return this.authService.logout(userId);
  }

  /**
   * Return the current authenticated user's identity from the JWT payload.
   */
  @Get('profile')
  @ApiOperation({
    summary: 'Get current user profile',
    description:
      'Retrieve the current authenticated user profile information from the JWT token.',
  })
  @ApiBearerAuth('access-token')
  @ApiResponse({
    status: 200,
    description: 'User profile retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getProfile(@GetUser() user: RequestUser): RequestUser {
    return user;
  }
}
