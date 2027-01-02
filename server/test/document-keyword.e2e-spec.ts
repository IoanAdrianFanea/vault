/*
End-to-end checks for the keyword filter on the document list: each matching
document comes with a snippet of where the keyword matched, in its text or, for
a document with no text such as a photo, in its file name.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

interface ListPage {
  items: { id: string; snippet?: string }[];
  total: number;
}

describe('Document list keyword filter (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';
  let projectId = '';

  const list = async (query: Record<string, string>): Promise<ListPage> => {
    const res = await request(server)
      .get('/documents')
      .query(query)
      .set({ Authorization: `Bearer ${token}` })
      .expect(200);
    return res.body as ListPage;
  };

  const createDocument = (originalFilename: string, extractedText?: string) =>
    t.prisma.document.create({
      data: {
        projectId,
        originalFilename,
        storageKey: 'unused',
        mimeType: extractedText ? 'application/pdf' : 'image/jpeg',
        sizeBytes: 10,
        status: 'PROCESSED',
        ...(extractedText && { text: { create: { extractedText } } }),
      },
    });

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
    const login = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@vault.test', password: PASSWORD })
      .expect(200);
    token = (login.body as { accessToken: string }).accessToken;
    projectId = (await t.prisma.project.create({ data: { name: 'Site' } })).id;
  });

  afterAll(async () => {
    await t?.close();
  });

  it('marks where the keyword matched in the text, and only with a keyword', async () => {
    const report = await createDocument(
      'weekly.pdf',
      'Notes from site.\n\nThe Concrete pour on level 2 went well.',
    );

    const filtered = await list({ mainFilter: 'concrete' });
    expect(filtered.items).toEqual([
      expect.objectContaining({
        id: report.id,
        snippet:
          'Notes from site. The <mark>Concrete</mark> pour on level 2 went well.',
      }),
    ]);

    const unfiltered = await list({});
    expect(unfiltered.items[0]).not.toHaveProperty('snippet');
  });

  it('finds a document with no text by its file name', async () => {
    const photo = await createDocument('roof-photo.jpg');

    const filtered = await list({ mainFilter: 'roof' });
    expect(filtered.items).toEqual([
      expect.objectContaining({
        id: photo.id,
        snippet: 'Filename: <mark>roof</mark>-photo.jpg',
      }),
    ]);
  });
});
