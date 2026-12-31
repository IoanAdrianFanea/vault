/*
Route guard for @Roles(...). Runs on every route after JwtAuthGuard (both are
APP_GUARD in AppModule). Routes without @Roles(...) are let through; on the
others, a user without one of the listed roles gets 403.
*/

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { User, UserRole } from '@prisma/client';
import { ROLES } from '../roles';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES,
      [context.getHandler(), context.getClass()],
    );
    if (!roles) return true;

    const { user } = context.switchToHttp().getRequest<{ user?: User }>();
    if (user && roles.includes(user.role)) return true;
    throw new ForbiddenException('Only admins can access this resource');
  }
}
