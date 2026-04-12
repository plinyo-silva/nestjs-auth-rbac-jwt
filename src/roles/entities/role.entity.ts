import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RoleEnum } from '../../common/enums/role.enum';
import { User } from '../../users/entities/user.entity';

@Entity('roles')
export class Role {
  @ApiProperty({
    description: 'Unique identifier (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({
    description: 'Role name (ADMIN or USER)',
    enum: RoleEnum,
    example: 'ADMIN',
  })
  @Column({ type: 'varchar', unique: true })
  name: RoleEnum;

  @ApiProperty({
    description: 'Users with this role',
    type: () => [User],
  })
  @ManyToMany(() => User, (user) => user.roles)
  users: User[];

  @ApiProperty({
    description: 'Timestamp when role was created',
    example: '2024-01-15T10:30:00Z',
  })
  @CreateDateColumn()
  createdAt: Date;

  @ApiProperty({
    description: 'Timestamp when role was last updated',
    example: '2024-01-15T10:30:00Z',
  })
  @UpdateDateColumn()
  updatedAt: Date;
}
