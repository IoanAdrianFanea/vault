/*
Browser tests for signing in: an admin reaches the documents list, and a user
with a temporary password must choose a new one first.
*/

import { expect, test } from '@playwright/test';
import { ADMIN, NEW_USER } from './accounts.ts';
import { signIn } from './sign-in.ts';

test('an admin signs in and sees the documents list', async ({ page }) => {
  await signIn(page, ADMIN);

  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByText(/^Showing \d+ documents?$/)).toBeVisible();
});

test('a user with a temporary password must change it first', async ({
  page,
}) => {
  await signIn(page, NEW_USER);

  await expect(page).toHaveURL(/\/change-password$/);
  await page
    .getByLabel('Current (temporary) password')
    .fill(NEW_USER.password);
  await page.getByLabel('New password').fill(NEW_USER.newPassword);
  await page.getByRole('button', { name: 'Update password' }).click();

  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByText(/^Showing \d+ documents?$/)).toBeVisible();
});
