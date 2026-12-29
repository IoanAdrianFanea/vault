/*
Users with a temporary password (User.mustChangePassword) may only change it,
stay signed in, load their own profile and log out. JwtAuthGuard answers every
other request with 403 and PASSWORD_CHANGE_REQUIRED; routes they may use are
marked with @AllowWithTemporaryPassword().
*/

import { ForbiddenException, SetMetadata } from '@nestjs/common';

export const PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED';
export const PASSWORD_CHANGE_REQUIRED_MESSAGE =
  'Change your password to continue.';

export const ALLOW_WITH_TEMPORARY_PASSWORD = 'allowWithTemporaryPassword';

/** Lets a user who must change their password use this route. */
export const AllowWithTemporaryPassword = () =>
  SetMetadata(ALLOW_WITH_TEMPORARY_PASSWORD, true);

export function passwordChangeRequired(): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: PASSWORD_CHANGE_REQUIRED,
    message: PASSWORD_CHANGE_REQUIRED_MESSAGE,
  });
}
