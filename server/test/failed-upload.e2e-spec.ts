/*
End-to-end checks for uploads that fail before the file is safely stored: the
upload reports an error and leaves no document row and no stored file, so
trying again doesn't create a duplicate.
*/

import * as argon2 from 'argon2';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  BLOB_STORE,
  type BlobStore,
} from '../src/storage/blob-store.interface';
import {
  ACTIVE_PREFIX,
  activeDocumentKey,
  documentFileName,
} from '../src/storage/storage-keys';
import { createTestApp, loadFixture, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

/**
 * Every document file in the app's storage (the harness runs in a temporary
 * folder). Documents live under active/; the app's own backups sit elsewhere.
 */
function storedFiles(): string[] {
  const walk = (dir: string): string[] =>
    fs.existsSync(dir)
      ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
          const full = path.join(dir, entry.name);
          return entry.isDirectory() ? walk(full) : [full];
        })
      : [];
  return walk(path.resolve('storage', ACTIVE_PREFIX));
}

describe('Failed uploads (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';
  let projectId = '';
  const pdf = loadFixture('charlie.pdf');

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
    await t.prisma.user.create({
      data: {
        email: 'admin@vault.test',
        fullName: 'admin',
        passwordHash: await argon2.hash(PASSWORD),
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    projectId = (await t.prisma.project.create({ data: { name: 'Project' } }))
      .id;
    const login = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@vault.test', password: PASSWORD })
      .expect(200);
    token = (login.body as { accessToken: string }).accessToken;
  });

  afterAll(async () => {
    await t?.close();
  });

  function upload() {
    return request(server)
      .post('/documents/upload')
      .set({ Authorization: `Bearer ${token}` })
      .field('projectId', projectId)
      .attach('file', pdf, {
        filename: 'charlie.pdf',
        contentType: 'application/pdf',
      });
  }

  async function expectNothingLeftBehind() {
    expect(await t.prisma.document.count()).toBe(0);
    expect(await t.prisma.documentText.count()).toBe(0);
    expect(storedFiles()).toEqual([]);
  }

  it('leaves nothing behind when the file cannot be stored', async () => {
    const store = t.app.get<BlobStore>(BLOB_STORE);
    // The disk fills partway: part of the file is written, then saving fails.
    const spy = vi
      .spyOn(store, 'saveFile')
      .mockImplementationOnce(async (project, documentId) => {
        await store.writeStream(
          activeDocumentKey(project, documentFileName(documentId, '.pdf')),
          Readable.from([pdf.subarray(0, 100)]),
        );
        throw new Error('Disk full');
      });

    try {
      const res = await upload();
      expect(res.status).toBeGreaterThanOrEqual(500);
    } finally {
      spy.mockRestore();
    }
    await expectNothingLeftBehind();
  });

  it('removes the stored file when saving its location fails', async () => {
    const spy = vi
      .spyOn(t.prisma.document, 'update')
      .mockRejectedValueOnce(new Error('Database is locked'));

    try {
      const res = await upload();
      expect(res.status).toBeGreaterThanOrEqual(500);
    } finally {
      spy.mockRestore();
    }
    await expectNothingLeftBehind();
  });

  it('trying again after a failure creates exactly one document', async () => {
    await upload().expect(201);
    expect(await t.prisma.document.count()).toBe(1);
    expect(storedFiles()).toHaveLength(1);
  });
});
