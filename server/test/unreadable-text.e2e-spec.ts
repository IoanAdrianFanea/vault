/*
End-to-end checks for uploads whose text can't be read: the upload still
succeeds, the file is kept and can be opened and downloaded, and the document
is marked FAILED with a reason users can see.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { ExtractionService } from '../src/documents/extraction.service';
import { binaryParser, createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

// Starts like a PDF, so the upload's file check accepts it, but can't be read.
const BROKEN_PDF = Buffer.from(`%PDF-1.7\n${'not really a pdf '.repeat(200)}`);
// The smallest valid PNG: one transparent pixel.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

interface UploadBody {
  id: string;
  status: string;
}
interface DocumentBody {
  status: string;
  errorMessage: string | null;
}

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

describe('Uploads whose text cannot be read (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';
  let projectId = '';
  const bearer = () => ({ Authorization: `Bearer ${token}` });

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
    token = bodyOf<{ accessToken: string }>(login).accessToken;
  });

  afterAll(async () => {
    await t?.close();
  });

  function upload(bytes: Buffer, filename: string, contentType: string) {
    return request(server)
      .post('/documents/upload')
      .set(bearer())
      .field('projectId', projectId)
      .attach('file', bytes, { filename, contentType });
  }

  /** Checks the document is FAILED with a reason, and still opens and downloads. */
  async function expectKeptButUnreadable(id: string, bytes: Buffer) {
    const doc = await request(server)
      .get(`/documents/${id}`)
      .set(bearer())
      .expect(200);
    expect(bodyOf<DocumentBody>(doc).status).toBe('FAILED');
    expect(bodyOf<DocumentBody>(doc).errorMessage).toMatch(
      /couldn't read text/i,
    );

    const download = await request(server)
      .get(`/documents/${id}/download`)
      .set(bearer())
      .buffer(true)
      .parse(binaryParser)
      .expect(200);
    expect(Buffer.compare(download.body as Buffer, bytes)).toBe(0);
  }

  it('keeps a PDF whose text cannot be read, and the upload succeeds', async () => {
    const res = await upload(BROKEN_PDF, 'broken.pdf', 'application/pdf');

    expect(res.status).toBe(201);
    expect(bodyOf<UploadBody>(res).status).toBe('FAILED');
    await expectKeptButUnreadable(bodyOf<UploadBody>(res).id, BROKEN_PDF);
  });

  it('keeps an image whose text cannot be read, and marks it so users can see', async () => {
    const extraction = t.app.get(ExtractionService);
    const spy = vi
      .spyOn(extraction, 'extractTextFromImageBuffer')
      .mockRejectedValueOnce(new Error('OCR worker crashed'));

    try {
      const res = await upload(PNG, 'photo.png', 'image/png');

      expect(res.status).toBe(201);
      expect(bodyOf<UploadBody>(res).status).toBe('FAILED');
      await expectKeptButUnreadable(bodyOf<UploadBody>(res).id, PNG);
    } finally {
      spy.mockRestore();
    }
  });

  it('creates exactly one document per upload', async () => {
    const before = await t.prisma.document.count();
    await upload(BROKEN_PDF, 'again.pdf', 'application/pdf');
    expect(await t.prisma.document.count()).toBe(before + 1);
  });
});
