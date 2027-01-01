/*
Request body for an admin creating a user account directly, with a temporary
password and a role.
*/

import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsString } from 'class-validator';
import { normalizeEmail } from '../../common/email.util';
import { IsTemporaryPassword } from '../../auth/dto/password-policy.decorator';

export class CreateUserDto {
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail()
  email: string;

  @IsTemporaryPassword()
  password: string;

  @IsString()
  fullName: string;

  @IsEnum(UserRole, { message: 'role must be USER or ADMIN' })
  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role: UserRole;
}
