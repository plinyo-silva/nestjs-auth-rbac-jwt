import { IsEnum, IsNotEmpty } from 'class-validator';
import { RoleEnum } from '../../common/enums/role.enum';

export class CreateRoleDto {
  @IsEnum(RoleEnum)
  @IsNotEmpty()
  name: RoleEnum;
}
