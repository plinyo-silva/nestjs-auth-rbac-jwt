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
import type { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RoleEnum } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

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
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  /** List all users — ADMIN only. */
  @Roles(RoleEnum.ADMIN)
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  /**
   * Get a user by ID.
   * ADMIN can access any user; USER can only access their own profile.
   */
  @Get(':id')
  findOne(@Param('id') id: string, @GetUser() me: RequestUser) {
    this.assertSelfOrAdmin(me, id);
    return this.usersService.findOne(id);
  }

  /**
   * Update a user.
   * ADMIN can update any user; USER can only update their own profile.
   */
  @Patch(':id')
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
