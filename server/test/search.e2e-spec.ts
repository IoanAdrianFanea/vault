/*
End-to-end check for search: a document with no extracted text, such as a
photo, is still found by its filename.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

describe('Search (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';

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
  });

  afterAll(async () => {
    await t?.close();
  });

  it('finds a document with no extracted text by its filename', async () => {
    const project = await t.prisma.project.create({ data: { name: 'Site' } });
    const photo = await t.prisma.document.create({
      data: {
        projectId: project.id,
        originalFilename: 'roof-photo.jpg',
        storageKey: 'unused',
        mimeType: 'image/jpeg',
        sizeBytes: 10,
        status: 'PROCESSED',
      },
    });

    const res = await request(server)
      .get('/documents/search')
      .query({ q: 'roof' })
      .set({ Authorization: `Bearer ${token}` })
      .expect(200);

    const found = (res.body as { results: { documentId: string }[] }).results;
    expect(found.map((r) => r.documentId)).toEqual([photo.id]);
  });
});
