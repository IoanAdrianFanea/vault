/*
The accounts and project that e2e/start-server.ts creates in the test
database, shared with the tests that sign in with them.
*/

export const ADMIN = {
  email: 'admin@vault.test',
  password: 'Admin-password-1',
};

/** A user an admin created with a temporary password. */
export const NEW_USER = {
  email: 'new.user@vault.test',
  password: 'Temporary-pass-1',
  newPassword: 'Chosen-password-2',
};

export const PROJECT_NAME = 'Smoke project';
