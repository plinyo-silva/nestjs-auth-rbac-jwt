import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RoleEnum } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * Create a user directly (admin operation).
   * The new user receives no role by default — assign roles separately.
   */
  @Roles(RoleEnum.ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new user',
    description:
      'Admin-only endpoint to create a user directly. User gets no role by default.',
  })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: User,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - only admins can create users',
  })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  /** List all users — ADMIN only. */
  @Roles(RoleEnum.ADMIN)
  @Get()
  @ApiOperation({
    summary: 'List all users',
    description: 'Retrieve all users in the system. Admin-only endpoint.',
  })
  @ApiResponse({
    status: 200,
    description: 'Users list retrieved successfully',
    type: [User],
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - only admins can list users',
  })
  findAll() {
    return this.usersService.findAll();
  }

  /**
   * Get a user by ID.
   * ADMIN can access any user; USER can only access their own profile.
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Get user by ID',
    description:
      'Retrieve a single user by ID. Admins can view any user, regular users can only view their own profile.',
  })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'User ID',
  })
  @ApiResponse({
    status: 200,
    description: 'User found',
    type: User,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - cannot access other user profiles',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  findOne(@Param('id') id: string, @GetUser() me: RequestUser) {
    this.assertSelfOrAdmin(me, id);
    return this.usersService.findOne(id);
  }

  /**
   * Update a user.
   * ADMIN can update any user; USER can only update their own profile.
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Update a user',
    description:
      'Update user profile. Admins can update any user, regular users can only update their own profile.',
  })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'User ID',
  })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully',
    type: User,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - cannot update other user profiles',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @GetUser() me: RequestUser,
  ) {
    this.assertSelfOrAdmin(me, id);
    return this.usersService.update(id, dto);
  }

  /** Delete a user — ADMIN only. */
  @Roles(RoleEnum.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a user',
    description: 'Delete a user from the system. Admin-only endpoint.',
  })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'User ID',
  })
  @ApiResponse({ status: 204, description: 'User deleted successfully' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - only admins can delete users',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }

  private assertSelfOrAdmin(me: RequestUser, targetId: string): void {
    const isAdmin = me.roles.includes(RoleEnum.ADMIN);
    if (!isAdmin && me.id !== targetId) {
      throw new ForbiddenException('Access to this resource is denied');
    }
  }
}
