/*
Browser test that every admin page loads its data. Each check is something
only shown once the page's request has answered.
*/

import { expect, test } from '@playwright/test';
import { ADMIN, PROJECT_NAME } from './accounts.ts';
import { signIn } from './sign-in.ts';

test('every admin page loads', async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/documents$/);
  await page.goto('/admin/projects');

  const pages = [
    { tab: 'Projects', shows: page.getByText(PROJECT_NAME) },
    { tab: 'Users', shows: page.getByText(ADMIN.email) },
    { tab: 'Pending approvals', shows: page.getByText('No pending requests') },
    {
      tab: 'Recycle bin',
      shows: page.getByRole('tablist', { name: 'Recycle bin contents' }),
    },
    { tab: 'Archive', shows: page.getByText('No archived projects') },
    {
      tab: 'Filter settings',
      shows: page.getByRole('heading', { name: 'Custom filters' }),
    },
  ];
  for (const { tab, shows } of pages) {
    await page.getByRole('link', { name: tab }).click();
    await expect(shows.first()).toBeVisible();
  }
});
