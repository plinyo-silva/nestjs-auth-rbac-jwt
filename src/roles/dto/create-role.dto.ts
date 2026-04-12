import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { RoleEnum } from '../../common/enums/role.enum';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Role name (ADMIN for administrators, USER for regular users)',
    enum: RoleEnum,
    example: 'ADMIN',
  })
  @IsEnum(RoleEnum)
  @IsNotEmpty()
  name: RoleEnum;
}
