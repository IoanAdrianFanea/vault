/*
The single definition of the password policy. IsStrongPassword applies to every
self-chosen password field, with a user-facing error message for each rule.
IsTemporaryPassword applies to passwords an admin sets: only the same minimum
length, because the user must replace it at their next sign-in.
*/


import { applyDecorators } from '@nestjs/common';
import { IsString, MinLength, Matches } from 'class-validator';

/** Minimum length of every password, whether chosen by the user or an admin. */
export const PASSWORD_MIN_LENGTH = 10;

/**
 * Reusable strong-password decorator.
 *
 * Rules:
 *  - At least 10 characters
 *  - At least one uppercase letter (A-Z)
 *  - At least one lowercase letter (a-z)
 *  - At least one number (0-9)
 *  - At least one special character
 */
export function IsStrongPassword() {
  return applyDecorators(
    IsString(),
    MinLength(PASSWORD_MIN_LENGTH, {
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long`,
    }),
    Matches(/[A-Z]/, {
      message: 'Password must contain at least one uppercase letter',
    }),
    Matches(/[a-z]/, {
      message: 'Password must contain at least one lowercase letter',
    }),
    Matches(/[0-9]/, {
      message: 'Password must contain at least one number',
    }),
    Matches(/[!@#$%^&*()\-_=+\[\]{};':",.<>?/\\|`~]/, {
      message: 'Password must contain at least one special character',
    }),
  );
}

/** A temporary password set by an admin: the minimum length only. */
export function IsTemporaryPassword() {
  return applyDecorators(
    IsString(),
    MinLength(PASSWORD_MIN_LENGTH, {
      message: `Temporary password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    }),
  );
}
