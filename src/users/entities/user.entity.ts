import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Role } from '../../roles/entities/role.entity';

@Entity('users')
export class User {
  @ApiProperty({
    description: 'Unique identifier (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({
    description: 'User email address (unique)',
    example: 'john.doe@example.com',
  })
  @Column({ type: 'varchar', unique: true })
  email: string;

  @ApiProperty({
    description: 'Username (unique, 3-30 characters)',
    example: 'johndoe',
  })
  @Column({ type: 'varchar', unique: true })
  username: string;

  @ApiProperty({
    description: 'Hashed password (Argon2id)',
    example: '$argon2id$v=19$m=65536,t=3,p=4$...',
  })
  @Column({ type: 'varchar' })
  password: string;

  @ApiProperty({
    description: 'Hashed refresh token (nullable)',
    example: '$argon2id$v=19$m=65536,t=3,p=4$...',
    nullable: true,
  })
  @Column({ type: 'varchar', nullable: true, default: null })
  hashedRefreshToken: string | null;

  @ApiProperty({
    description: 'User account status',
    example: true,
  })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({
    description: 'User roles (eager loaded)',
    type: () => [Role],
    example: [{ id: '550e8400-e29b-41d4-a716-446655440000', name: 'ADMIN' }],
  })
  @ManyToMany(() => Role, { eager: true })
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id', referencedColumnName: 'id' },
  })
  roles: Role[];

  @ApiProperty({
    description: 'Timestamp when user was created',
    example: '2024-01-15T10:30:00Z',
  })
  @CreateDateColumn()
  createdAt: Date;

  @ApiProperty({
    description: 'Timestamp when user was last updated',
    example: '2024-01-15T10:30:00Z',
  })
  @UpdateDateColumn()
  updatedAt: Date;
}
