/*
Request body for setting a user's account status to active, pending or
rejected.
*/

import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { AccountStatus } from '@prisma/client';

export class UpdateAccountStatusDto {
  @IsEnum(AccountStatus, {
    message: 'status must be ACTIVE, PENDING, or REJECTED',
  })
  @ApiProperty({ enum: AccountStatus, enumName: 'AccountStatus' })
  status: AccountStatus;
}
