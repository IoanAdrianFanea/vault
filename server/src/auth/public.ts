/*
Routes marked @Public() can be used without signing in. Every other route
needs a valid access token, because JwtAuthGuard runs on every request
(registered as APP_GUARD in AppModule).
*/

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/** Lets anyone use this route without signing in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
