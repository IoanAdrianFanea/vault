/*
Responses of the auth endpoints. The refresh token never appears here: it
travels only in the HttpOnly cookie.
*/

import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

export class AccessTokenDto {
  accessToken: string;
}

export class LoginResponseDto extends AccessTokenDto {
  /** True when the user signed in with a temporary password and must change it first. */
  mustChangePassword: boolean;
}

/**
 * The signed-in user's own profile, as /auth/me returns it. Listed field by
 * field so hashes, tokens and internal flags never reach the response.
 */
export class UserProfileDto {
  id: string;
  email: string;
  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role: UserRole;
  fullName: string | null;
  language: string | null;
  timezone: string | null;
  createdAt: Date;
}
