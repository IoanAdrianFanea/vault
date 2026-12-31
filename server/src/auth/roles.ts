/*
@Roles(...) limits a route or controller to users with one of the given roles.
RolesGuard checks it on every request, after JwtAuthGuard has loaded the user,
and answers other users with 403.
*/

import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@prisma/client';

export const ROLES = 'roles';

/** Lets only users with one of these roles use this route. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);
