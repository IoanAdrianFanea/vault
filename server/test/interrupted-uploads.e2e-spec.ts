/*
End-to-end checks for uploads interrupted by a restart. On startup, documents
left on PROCESSING or UPLOADED that have a stored file are marked FAILED and
keep their file; leftover rows without a file are removed, together with any
file that was saved before the row recorded it. Other documents are untouched.
*/

import type { OnApplicationBootstrap } from '@nestjs/common';
import type { DocumentStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import * as fs from 'fs';
import * as path from 'path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DocumentUploadService } from '../src/documents/document-upload.service';
import {
  BLOB_STORE,
  type BlobStore,
} from '../src/storage/blob-store.interface';
import { ACTIVE_PREFIX } from '../src/storage/storage-keys';
import { binaryParser, createTestApp, loadFixture, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

/** Every document file in the app's storage (see failed-upload.e2e-spec.ts). */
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

describe('Uploads interrupted by a restart (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';
  let projectId = '';
  const pdf = loadFixture('charlie.pdf');
  const ids = {
    processingWithFile: '',
    uploadedWithFile: '',
    uploadedFileNotRecorded: '',
    uploadedWithoutFile: '',
    processed: '',
    alreadyFailed: '',
  };

  /** Seeds a document row, optionally stores its file, as an upload would. */
  async function seed(
    status: DocumentStatus,
    file: 'recorded' | 'saved-not-recorded' | 'none',
    errorMessage?: string,
  ): Promise<string> {
    const doc = await t.prisma.document.create({
      data: {
        projectId,
        originalFilename: `${status.toLowerCase()}.pdf`,
        storageKey: '',
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
        status,
        errorMessage,
      },
    });
    if (file !== 'none') {
      const store = t.app.get<BlobStore>(BLOB_STORE);
      const { storageKey } = await store.saveFile(
        projectId,
        doc.id,
        pdf,
        'application/pdf',
      );
      if (file === 'recorded') {
        await t.prisma.document.update({
          where: { id: doc.id },
          data: { storageKey },
        });
      }
    }
    return doc.id;
  }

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

    ids.processingWithFile = await seed('PROCESSING', 'recorded');
    ids.uploadedWithFile = await seed('UPLOADED', 'recorded');
    ids.uploadedFileNotRecorded = await seed('UPLOADED', 'saved-not-recorded');
    ids.uploadedWithoutFile = await seed('UPLOADED', 'none');
    ids.processed = await seed('PROCESSED', 'recorded');
    ids.alreadyFailed = await seed('FAILED', 'none', 'An older failure.');
    expect(storedFiles()).toHaveLength(4);

    // Run the start-up step Nest runs when the app boots.
    const documents = t.app.get<
      DocumentUploadService,
      Partial<OnApplicationBootstrap>
    >(DocumentUploadService);
    await documents.onApplicationBootstrap?.();
  });

  afterAll(async () => {
    await t?.close();
  });

  const find = (id: string) =>
    t.prisma.document.findUnique({
      where: { id },
      select: { status: true, errorMessage: true },
    });

  it.each([['processingWithFile'], ['uploadedWithFile']] as const)(
    'marks %s FAILED and keeps its file',
    async (key) => {
      const doc = await find(ids[key]);
      expect(doc?.status).toBe('FAILED');
      expect(doc?.errorMessage).toMatch(/interrupted by a restart/i);

      const download = await request(server)
        .get(`/documents/${ids[key]}/download`)
        .set({ Authorization: `Bearer ${token}` })
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect(Buffer.compare(download.body as Buffer, pdf)).toBe(0);
    },
  );

  it('removes leftover rows that have no stored file, and any unrecorded file', async () => {
    expect(await find(ids.uploadedWithoutFile)).toBeNull();
    expect(await find(ids.uploadedFileNotRecorded)).toBeNull();
    // Left: the two interrupted documents and the processed one.
    expect(storedFiles()).toHaveLength(3);
  });

  it('leaves processed and already failed documents alone', async () => {
    expect(await find(ids.processed)).toEqual({
      status: 'PROCESSED',
      errorMessage: null,
    });
    expect(await find(ids.alreadyFailed)).toEqual({
      status: 'FAILED',
      errorMessage: 'An older failure.',
    });
  });
});
