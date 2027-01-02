/*
Browser test for a document's life: upload a PDF, find it by its text,
download it, delete it, and restore it from the admin recycle bin.
*/

import { expect, test } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN, PROJECT_NAME } from './accounts.ts';
import { signIn } from './sign-in.ts';

// A one-page PDF whose text is "Alpha site survey", from the server's tests.
const PDF = fs.readFileSync(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../server/test/fixtures/alpha.pdf',
  ),
);
const FILE_NAME = 'site-survey.pdf';

test('upload, search, download, delete and restore a document', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/documents$/);
  const row = page.getByRole('button', { name: `Preview ${FILE_NAME}` });

  await test.step('upload', async () => {
    await page.goto('/upload');
    await page.locator('input[type="file"]').setInputFiles({
      name: FILE_NAME,
      mimeType: 'application/pdf',
      buffer: PDF,
    });
    await page.getByLabel('Project').selectOption({ label: PROJECT_NAME });
    await page.getByRole('button', { name: 'Upload 1 file' }).click();

    await expect(page).toHaveURL(/\/documents$/);
    await expect(row).toBeVisible();
  });

  await test.step('search by its text', async () => {
    const search = page.getByLabel('Search files or document text').first();
    await search.fill('survey');
    await search.press('Enter');

    // Search filters the documents list and shows where the text matched.
    await expect(page).toHaveURL(/\/documents\?keyword=survey$/);
    await expect(row).toBeVisible();
    await expect(
      page.getByRole('table', { name: 'Documents' }).getByText('Alpha site survey'),
    ).toBeVisible();
  });

  await test.step('download', async () => {
    await page.goto('/documents');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: `Download ${FILE_NAME}` }).click();

    expect((await download).suggestedFilename()).toBe(FILE_NAME);
  });

  await test.step('delete', async () => {
    await page.getByRole('checkbox', { name: `Select ${FILE_NAME}` }).check();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete' })
      .click();

    await expect(row).toBeHidden();
  });

  await test.step('restore from the recycle bin', async () => {
    await page.goto('/admin/recycle-bin');
    await page.getByRole('button', { name: `Restore ${FILE_NAME}` }).click();
    await expect(
      page.getByText(`"${FILE_NAME}" was restored to ${PROJECT_NAME}.`),
    ).toBeVisible();

    await page.goto('/documents');
    await expect(row).toBeVisible();
  });
});
