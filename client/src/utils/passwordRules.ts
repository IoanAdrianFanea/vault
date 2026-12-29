/*
The password rules the client checks and displays, mirroring the server's
password policy. Used by the password checklist and the forms that set a
password.
*/


/** Minimum length of every password, including temporary ones set by an admin. */
export const PASSWORD_MIN_LENGTH = 10;

export const TEMPORARY_PASSWORD_TOO_SHORT_MESSAGE = `Temporary password must be at least ${PASSWORD_MIN_LENGTH} characters.`;

export interface PasswordRule {
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (p: string) => p.length >= PASSWORD_MIN_LENGTH,
  },
  { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number', test: (p: string) => /[0-9]/.test(p) },
  { label: 'One special character', test: (p: string) => /[!@#$%^&*()\-_=+[\]{};':",.<>?/\\|`~]/.test(p) },
];

export function meetsPasswordRules(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}
