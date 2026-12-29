/*
Request body for an admin editing a user's name, email or temporary password.
*/


import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { normalizeEmail } from '../../common/email.util';
import { IsTemporaryPassword } from '../../auth/dto/password-policy.decorator';

/**
 * DTO for admin editing any user's profile.
 * Password is a simple minimum-length temporary password — user is forced to change it on next login.
 */
export class AdminEditUserDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsTemporaryPassword()
  password?: string;
}
