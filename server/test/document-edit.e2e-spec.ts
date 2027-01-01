/*
End-to-end checks for editing a document with PATCH /documents/:id: renaming
keeps the extension, moving also moves the stored file, and the access rules
match upload's: 404 for a document outside the user's projects, 403 for a
target project they don't belong to, 400 for one that can't take changes.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  BLOB_STORE,
  type BlobStore,
} from '../src/storage/blob-store.interface';
import { createTestApp, loadFixture, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

describe('Editing a document (e2e)', () => {
  let t: TestApp;
  let server: App;
  let blobStore: BlobStore;
  const tokens = { admin: '', member: '', outsider: '' };
  const ids = { home: '', other: '', notMine: '', archived: '' };

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  const signIn = async (email: string): Promise<string> => {
    const res = await request(server)
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };

  /** Uploads alpha.pdf to the home project as the member. */
  const uploadDocument = async (): Promise<string> => {
    const res = await request(server)
      .post('/documents/upload')
      .set(bearer(tokens.member))
      .field('projectId', ids.home)
      .attach('file', loadFixture('alpha.pdf'), {
        filename: 'scan_0042.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    return (res.body as { id: string }).id;
  };

  const stored = (id: string) =>
    t.prisma.document.findUniqueOrThrow({
      where: { id },
      select: { originalFilename: true, projectId: true, storageKey: true },
    });

  const edit = (token: string, id: string, body: object) =>
    request(server).patch(`/documents/${id}`).set(bearer(token)).send(body);

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
    blobStore = t.app.get<BlobStore>(BLOB_STORE);

    const passwordHash = await argon2.hash(PASSWORD);
    const user = (email: string, role: 'ADMIN' | 'USER') =>
      t.prisma.user.create({
        data: {
          email,
          fullName: email,
          passwordHash,
          role,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date(),
        },
      });
    await user('admin@vault.test', 'ADMIN');
    const member = await user('member@vault.test', 'USER');
    await user('outsider@vault.test', 'USER');

    const project = (name: string, archived = false) =>
      t.prisma.project.create({
        data: { name, ...(archived && { archivedAt: new Date() }) },
      });
    ids.home = (await project('Home')).id;
    ids.other = (await project('Other')).id;
    ids.notMine = (await project('Not mine')).id;
    ids.archived = (await project('Archived', true)).id;
    for (const projectId of [ids.home, ids.other, ids.archived]) {
      await t.prisma.projectMembership.create({
        data: { userId: member.id, projectId },
      });
    }

    tokens.admin = await signIn('admin@vault.test');
    tokens.member = await signIn('member@vault.test');
    tokens.outsider = await signIn('outsider@vault.test');
  });

  afterAll(async () => {
    await t?.close();
  });

  it('renames a document and keeps its file where it is', async () => {
    const id = await uploadDocument();
    const before = await stored(id);

    const res = await edit(tokens.member, id, {
      originalFilename: '  Invoice 0412.pdf ',
    }).expect(200);

    expect((res.body as { originalFilename: string }).originalFilename).toBe(
      'Invoice 0412.pdf',
    );
    expect(await stored(id)).toEqual({
      ...before,
      originalFilename: 'Invoice 0412.pdf',
    });
  });

  it.each([
    ['blank', '   '],
    ['a new extension', 'Invoice 0412.png'],
    ['no extension', 'Invoice 0412'],
    ['a slash', 'site/Invoice 0412.pdf'],
  ])('refuses a name with %s with 400', async (_case, originalFilename) => {
    const id = await uploadDocument();
    await edit(tokens.member, id, { originalFilename }).expect(400);
    expect((await stored(id)).originalFilename).toBe('scan_0042.pdf');
  });

  it('moves a document and its file to another project', async () => {
    const id = await uploadDocument();
    const before = await stored(id);

    const res = await edit(tokens.member, id, { projectId: ids.other }).expect(
      200,
    );

    expect((res.body as { projectName: string }).projectName).toBe('Other');
    const after = await stored(id);
    expect(after.projectId).toBe(ids.other);
    expect(after.storageKey).toBe(
      before.storageKey.replace(ids.home, ids.other),
    );
    expect(await blobStore.exists(after.storageKey)).toBe(true);
    expect(await blobStore.exists(before.storageKey)).toBe(false);

    const download = await request(server)
      .get(`/documents/${id}/download`)
      .set(bearer(tokens.member))
      .buffer(true)
      .expect(200);
    expect(
      Buffer.compare(download.body as Buffer, loadFixture('alpha.pdf')),
    ).toBe(0);
  });

  it('renames and moves in one request', async () => {
    const id = await uploadDocument();

    await edit(tokens.member, id, {
      originalFilename: 'Site survey.pdf',
      projectId: ids.other,
    }).expect(200);

    expect(await stored(id)).toMatchObject({
      originalFilename: 'Site survey.pdf',
      projectId: ids.other,
    });
  });

  it("gets 403 moving to a project the member doesn't belong to, and nothing changes", async () => {
    const id = await uploadDocument();
    const before = await stored(id);

    await edit(tokens.member, id, { projectId: ids.notMine }).expect(403);

    expect(await stored(id)).toEqual(before);
    expect(await blobStore.exists(before.storageKey)).toBe(true);
  });

  it.each([
    ['archived', () => ids.archived],
    ['missing', () => 'no-such-project'],
  ])('gets 400 moving to an %s project', async (_case, target) => {
    const id = await uploadDocument();
    const before = await stored(id);

    await edit(tokens.member, id, { projectId: target() }).expect(400);

    expect(await stored(id)).toEqual(before);
  });

  it("gets 404 editing a document outside the user's projects", async () => {
    const id = await uploadDocument();
    await edit(tokens.outsider, id, {
      originalFilename: 'Mine now.pdf',
    }).expect(404);
  });

  it('gets 400 with nothing to change', async () => {
    const id = await uploadDocument();
    await edit(tokens.member, id, {}).expect(400);
  });

  it('lets an admin move a document to any project', async () => {
    const id = await uploadDocument();
    await edit(tokens.admin, id, { projectId: ids.notMine }).expect(200);
    expect((await stored(id)).projectId).toBe(ids.notMine);
  });
});
