/*
Request body for changing a user's role.
*/

import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class SetUserDto {
  @IsEnum(UserRole)
  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role: UserRole;
}
