import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import { ARGON2_OPTIONS } from '../common/constants';
import { Role } from '../roles/entities/role.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';

type SafeUser = Omit<User, 'password' | 'hashedRefreshToken'>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(dto: CreateUserDto, roles: Role[] = []): Promise<SafeUser> {
    await this.assertEmailAvailable(dto.email);
    await this.assertUsernameAvailable(dto.username);

    const hashed = await argon2.hash(dto.password, ARGON2_OPTIONS);
    const user = this.userRepository.create({
      ...dto,
      password: hashed,
      roles,
    });
    const saved = await this.userRepository.save(user);
    return this.stripSensitive(saved);
  }

  async findAll(): Promise<SafeUser[]> {
    const users = await this.userRepository.find();
    // eslint-disable-next-line @typescript-eslint/unbound-method
    return users.map(this.stripSensitive);
  }

  async findOne(id: string): Promise<SafeUser> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return this.stripSensitive(user);
  }

  /** Returns the full entity including password (only for internal auth use). */
  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { email } });
  }

  /** Returns the full entity including hashedRefreshToken (only for internal auth use). */
  async findByIdWithRefreshToken(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  async update(id: string, dto: UpdateUserDto): Promise<SafeUser> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);

    if (dto.password) {
      dto = {
        ...dto,
        password: await argon2.hash(dto.password, ARGON2_OPTIONS),
      };
    }

    Object.assign(user, dto);
    const saved = await this.userRepository.save(user);
    return this.stripSensitive(saved);
  }

  async remove(id: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    await this.userRepository.remove(user);
  }

  /** Stores a hashed refresh token (or null on logout). Internal use only. */
  async updateRefreshToken(
    id: string,
    hashedRefreshToken: string | null,
  ): Promise<void> {
    await this.userRepository.update(id, { hashedRefreshToken });
  }

  // ─── Private helpers ─────────────────────────────────────────────────────

  private stripSensitive(user: User): SafeUser {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, hashedRefreshToken, ...safe } = user;
    return safe;
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    const existing = await this.userRepository.findOne({ where: { email } });
    if (existing) throw new ConflictException('Email already in use');
  }

  private async assertUsernameAvailable(username: string): Promise<void> {
    const existing = await this.userRepository.findOne({ where: { username } });
    if (existing) throw new ConflictException('Username already in use');
  }
}
