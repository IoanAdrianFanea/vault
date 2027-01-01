/*
End-to-end checks for response details found while writing the OpenAPI
contract.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, loadFixture, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

describe('API responses (e2e)', () => {
  let t: TestApp;
  let server: App;
  let auth: { Authorization: string };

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
    auth = {
      Authorization: `Bearer ${(login.body as { accessToken: string }).accessToken}`,
    };
  });

  afterAll(async () => {
    await t?.close();
  });

  it('returns an archived project instead of failing on its archive size', async () => {
    const project = await t.prisma.project.create({
      data: {
        name: 'Archived',
        archivedAt: new Date(),
        archiveSizeBytes: 123n,
      },
    });

    const res = await request(server)
      .get(`/projects/${project.id}`)
      .set(auth)
      .expect(200);
    expect(res.body).toMatchObject({ id: project.id, name: 'Archived' });
  });

  it('returns only the project summary after a rename or a delete', async () => {
    const project = await t.prisma.project.create({ data: { name: 'Before' } });
    const summaryFields = ['_count', 'createdAt', 'id', 'name'];

    const renamed = await request(server)
      .patch(`/projects/${project.id}`)
      .set(auth)
      .send({ name: 'After' })
      .expect(200);
    expect(Object.keys(renamed.body as object).sort()).toEqual(summaryFields);

    const deleted = await request(server)
      .delete(`/projects/${project.id}`)
      .set(auth)
      .expect(200);
    expect(Object.keys(deleted.body as object).sort()).toEqual(summaryFields);
  });

  it('answers 200, not 201, to actions that create nothing', async () => {
    const user = await t.prisma.user.create({
      data: {
        email: 'user@vault.test',
        passwordHash: '',
        accountStatus: 'ACTIVE',
      },
    });
    await request(server)
      .post(`/users/${user.id}/role`)
      .set(auth)
      .send({ role: 'ADMIN' })
      .expect(200);

    const project = await t.prisma.project.create({ data: { name: 'Site' } });
    const upload = await request(server)
      .post('/documents/upload')
      .set(auth)
      .field('projectId', project.id)
      .attach('file', loadFixture('alpha.pdf'), 'alpha.pdf')
      .expect(201);
    const documentId = (upload.body as { id: string }).id;

    await request(server)
      .post('/documents/bulk-delete')
      .set(auth)
      .send({ documentIds: [documentId] })
      .expect(200);
    await request(server)
      .post(`/recycle-bin/${documentId}/restore`)
      .set(auth)
      .send({})
      .expect(200);

    await request(server)
      .delete(`/projects/${project.id}`)
      .set(auth)
      .expect(200);
    await request(server)
      .post(`/recycle-bin/projects/${project.id}/restore`)
      .set(auth)
      .expect(200);
  });

  it('keeps a page count of 0', async () => {
    const project = await t.prisma.project.create({ data: { name: 'Pages' } });
    const document = await t.prisma.document.create({
      data: {
        projectId: project.id,
        originalFilename: 'empty.pdf',
        storageKey: 'unused',
        mimeType: 'application/pdf',
        sizeBytes: 10,
        status: 'PROCESSED',
        text: { create: { extractedText: '', pageCount: 0 } },
      },
    });

    const res = await request(server)
      .get(`/documents/${document.id}`)
      .set(auth)
      .expect(200);
    expect((res.body as { pageCount: number | null }).pageCount).toBe(0);
  });
});
