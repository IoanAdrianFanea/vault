/*
Route guard that requires a valid access token via the Passport JWT strategy.
Applied to every protected controller. It also blocks users who must change a
temporary password, except on routes marked @AllowWithTemporaryPassword(). The
flag comes from the user record the strategy loads on every request, not from
the token.
*/


import { Injectable, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { User } from '@prisma/client';
import {
  ALLOW_WITH_TEMPORARY_PASSWORD,
  passwordChangeRequired,
} from '../temporary-password';

// Guard to protect routes with JWT authentication
// Use with @UseGuards(JwtAuthGuard) decorator on controllers/routes
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authenticated = (await super.canActivate(context)) as boolean;
    if (!authenticated) return false;

    const { user } = context.switchToHttp().getRequest<{ user?: User }>();
    const allowed = this.reflector.getAllAndOverride<boolean | undefined>(
      ALLOW_WITH_TEMPORARY_PASSWORD,
      [context.getHandler(), context.getClass()],
    );
    if (user?.mustChangePassword && !allowed) {
      throw passwordChangeRequired();
    }
    return true;
  }
}
