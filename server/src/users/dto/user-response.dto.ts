/*
A user as the user endpoints return it: the fields in `userSelect`
(UsersService), never the password hash or tokens.
*/

import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus, UserRole } from '@prisma/client';

export class UserDto {
  id: string;
  email: string;
  fullName: string | null;
  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role: UserRole;
  @ApiProperty({ enum: AccountStatus, enumName: 'AccountStatus' })
  accountStatus: AccountStatus;
  createdAt: Date;
}
