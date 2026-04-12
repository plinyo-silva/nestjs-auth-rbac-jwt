import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/** Used for the POST /auth/login endpoint */
export class LoginDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
