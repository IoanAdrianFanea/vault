/*
@CurrentUser() gives a route the signed-in user that JwtAuthGuard loaded:
@CurrentUser() user: User for the whole record, or @CurrentUser('id')
userId: string for one field. Every route without @Public() has a user.
*/

import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { User } from '@prisma/client';

export const CurrentUser = createParamDecorator(
  (field: keyof User | undefined, context: ExecutionContext) => {
    const { user } = context.switchToHttp().getRequest<{ user: User }>();
    return field ? user[field] : user;
  },
);
