/*
Routes marked @Public() can be used without signing in. Every other route
needs a valid access token, because JwtAuthGuard runs on every request
(registered as APP_GUARD in AppModule).
*/

import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiSecurity } from '@nestjs/swagger';

export const IS_PUBLIC = 'isPublic';

/**
 * Lets anyone use this route without signing in. The empty security
 * requirement marks the route as open in the OpenAPI description.
 */
export const Public = () =>
  applyDecorators(SetMetadata(IS_PUBLIC, true), ApiSecurity({}));
