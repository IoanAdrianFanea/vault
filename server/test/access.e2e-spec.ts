/*
End-to-end access checks against the real app and a real SQLite database:
signed-out requests, project isolation between members of different
projects, normal users on admin endpoints, and admin access to everything.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { binaryParser, createTestApp, loadFixture, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';
const ADMIN_ONLY_MESSAGE = 'Only admins can access this resource';

type Method = 'get' | 'post' | 'patch' | 'delete';

// Shapes of the response bodies these tests read. supertest types every body as `any`.
interface IdBody {
  id: string;
}
interface LoginBody {
  accessToken: string;
}
interface DocumentRow {
  id: string;
  projectId: string;
}
interface SearchBody {
  results: Array<{ documentId: string }>;
}
interface TextBody {
  extractedText: string;
}
interface ErrorBody {
  message: string;
}
interface ProjectRow {
  name: string;
}
type StatusCounts = Record<string, number>;

/** Reads a response body as the given shape. */
function bodyOf<T>(res: { body: unknown }): T {
  return res.body as T;
}

describe('Access control (e2e)', () => {
  let t: TestApp;
  let server: App;

  const ids = {
    projectA: '',
    projectB: '',
    admin: '',
    memberA: '',
    memberB: '',
    filter: '',
    docA: '',
    docB: '',
  };
  const tokens = { admin: '', memberA: '', memberB: '' };
  const pdfA = loadFixture('alpha.pdf');
  const pdfB = loadFixture('bravo.pdf');

  /** Admin endpoints that answered a normal user with 400 instead of 403. */
  const adminChecksReturning400: string[] = [];

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  /** Fills `:docA`, `:projectB` and so on in a path template with the seeded ids. */
  const at = (path: string) =>
    path.replace(/:(\w+)/g, (match, key: string) =>
      key in ids ? ids[key as keyof typeof ids] : match,
    );

  async function seedUser(
    email: string,
    role: 'ADMIN' | 'USER',
  ): Promise<string> {
    const user = await t.prisma.user.create({
      data: {
        email,
        fullName: email.split('@')[0],
        passwordHash: await argon2.hash(PASSWORD),
        role,
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    return user.id;
  }

  async function login(email: string): Promise<string> {
    const res = await request(server)
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return bodyOf<LoginBody>(res).accessToken;
  }

  function upload(token: string, projectId: string, name: string, pdf: Buffer) {
    return request(server)
      .post('/documents/upload')
      .set(bearer(token))
      .field('projectId', projectId)
      .attach('file', pdf, { filename: name, contentType: 'application/pdf' });
  }

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;

    ids.admin = await seedUser('admin@vault.test', 'ADMIN');
    ids.memberA = await seedUser('member-a@vault.test', 'USER');
    ids.memberB = await seedUser('member-b@vault.test', 'USER');

    ids.projectA = (
      await t.prisma.project.create({ data: { name: 'Project A' } })
    ).id;
    ids.projectB = (
      await t.prisma.project.create({ data: { name: 'Project B' } })
    ).id;
    await t.prisma.projectMembership.createMany({
      data: [
        { userId: ids.memberA, projectId: ids.projectA },
        { userId: ids.memberB, projectId: ids.projectB },
      ],
    });
    ids.filter = (
      await t.prisma.filterDefinition.create({
        data: { name: 'Reference', type: 'TEXT' },
      })
    ).id;

    tokens.admin = await login('admin@vault.test');
    tokens.memberA = await login('member-a@vault.test');
    tokens.memberB = await login('member-b@vault.test');

    // One document in each project, uploaded through the real endpoint.
    ids.docA = bodyOf<IdBody>(
      await upload(tokens.admin, ids.projectA, 'alpha-report.pdf', pdfA).expect(
        201,
      ),
    ).id;
    ids.docB = bodyOf<IdBody>(
      await upload(tokens.admin, ids.projectB, 'bravo-report.pdf', pdfB).expect(
        201,
      ),
    ).id;
  });

  afterAll(async () => {
    if (adminChecksReturning400.length > 0) {
      console.info(
        `Admin endpoints returning 400 instead of 403 (${adminChecksReturning400.length}):\n` +
          adminChecksReturning400.map((e) => `  ${e}`).join('\n'),
      );
    }
    await t?.close();
  });

  describe('signed out', () => {
    const cases: Array<[Method, string]> = [
      ['get', '/auth/me'],
      ['get', '/documents'],
      ['get', '/documents/search?q=survey'],
      ['get', '/documents/status-counts'],
      ['get', '/documents/:docA'],
      ['get', '/documents/:docA/text'],
      ['get', '/documents/:docA/download'],
      ['post', '/documents/upload'],
      ['delete', '/documents/:docA'],
      ['post', '/documents/bulk-delete'],
      ['post', '/exports'],
      ['get', '/projects'],
      ['get', '/users'],
      ['get', '/filters'],
      ['get', '/recycle-bin'],
      ['get', '/archive'],
    ];

    it.each(cases)('%s %s returns 401', async (method, path) => {
      await request(server)[method](at(path)).expect(401);
    });

    it('rejects an invalid access token with 401', async () => {
      await request(server)
        .get('/documents')
        .set(bearer('not-a-real-token'))
        .expect(401);
    });
  });

  describe('member of project A, reading', () => {
    it("lists A's documents and none of B's", async () => {
      const res = await request(server)
        .get('/documents')
        .set(bearer(tokens.memberA))
        .expect(200);
      const docs = bodyOf<DocumentRow[]>(res);
      const listed = docs.map((d) => d.id);
      expect(listed).toContain(ids.docA);
      expect(listed).not.toContain(ids.docB);
      for (const doc of docs) expect(doc.projectId).toBe(ids.projectA);
    });

    it("finds A's documents in search but not B's", async () => {
      for (const q of ['survey', 'report']) {
        const res = await request(server)
          .get('/documents/search')
          .query({ q })
          .set(bearer(tokens.memberA))
          .expect(200);
        const found = bodyOf<SearchBody>(res).results.map((r) => r.documentId);
        expect(found).toContain(ids.docA);
        expect(found).not.toContain(ids.docB);
      }
    });

    it("counts only A's documents", async () => {
      const member = await request(server)
        .get('/documents/status-counts')
        .set(bearer(tokens.memberA))
        .expect(200);
      const admin = await request(server)
        .get('/documents/status-counts')
        .set(bearer(tokens.admin))
        .expect(200);
      const total = (c: StatusCounts) =>
        Object.values(c).reduce((a, b) => a + b, 0);
      expect(total(bodyOf<StatusCounts>(member))).toBe(1);
      expect(total(bodyOf<StatusCounts>(admin))).toBe(2);
    });

    it('opens, reads the text of and downloads an A document', async () => {
      await request(server)
        .get(`/documents/${ids.docA}`)
        .set(bearer(tokens.memberA))
        .expect(200);
      const text = await request(server)
        .get(`/documents/${ids.docA}/text`)
        .set(bearer(tokens.memberA))
        .expect(200);
      expect(bodyOf<TextBody>(text).extractedText).toContain(
        'Alpha site survey',
      );
      const file = await request(server)
        .get(`/documents/${ids.docA}/download`)
        .set(bearer(tokens.memberA))
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect(Buffer.compare(bodyOf<Buffer>(file), pdfA)).toBe(0);
    });

    it('exports an A document', async () => {
      const res = await request(server)
        .post('/exports')
        .set(bearer(tokens.memberA))
        .send({ documentIds: [ids.docA] })
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect(res.headers['content-type']).toContain('application/zip');
      expect(bodyOf<Buffer>(res).subarray(0, 2).toString()).toBe('PK');
    });

    it.each([
      ['open', 'get', '/documents/:docB'],
      ['read the text of', 'get', '/documents/:docB/text'],
      ['download', 'get', '/documents/:docB/download'],
      ['delete', 'delete', '/documents/:docB'],
    ] as Array<[string, Method, string]>)(
      'gets 404 trying to %s a B document',
      async (_action, method, path) => {
        await request(server)
          [method](at(path))
          .set(bearer(tokens.memberA))
          .expect(404);
      },
    );

    it('gets 404 exporting a B document, alone or with an A document', async () => {
      for (const documentIds of [[ids.docB], [ids.docA, ids.docB]]) {
        await request(server)
          .post('/exports')
          .set(bearer(tokens.memberA))
          .send({ documentIds })
          .expect(404);
      }
    });
  });

  describe('member of project A, writing', () => {
    it('can upload to A', async () => {
      await upload(
        tokens.memberA,
        ids.projectA,
        'alpha-extra.pdf',
        pdfA,
      ).expect(201);
    });

    it('gets 403 uploading to B', async () => {
      await upload(tokens.memberA, ids.projectB, 'sneaky.pdf', pdfA).expect(
        403,
      );
    });

    it('cannot bulk-delete a B document', async () => {
      const res = await request(server)
        .post('/documents/bulk-delete')
        .set(bearer(tokens.memberA))
        .send({ documentIds: [ids.docB] })
        .expect(201);
      expect(res.body).toEqual({ deleted: 0, failed: [ids.docB] });
    });

    it('left the B document in place', async () => {
      const doc = await t.prisma.document.findUnique({
        where: { id: ids.docB },
      });
      expect(doc?.deletedAt).toBeNull();
    });

    it('can delete a document in A', async () => {
      const extra = await upload(
        tokens.memberA,
        ids.projectA,
        'alpha-temp.pdf',
        pdfA,
      ).expect(201);
      await request(server)
        .delete(`/documents/${bodyOf<IdBody>(extra).id}`)
        .set(bearer(tokens.memberA))
        .expect(200);
    });
  });

  describe('member of project B', () => {
    it("sees B's document and gets 404 on A's", async () => {
      const res = await request(server)
        .get('/documents')
        .set(bearer(tokens.memberB))
        .expect(200);
      const listed = bodyOf<DocumentRow[]>(res).map((d) => d.id);
      expect(listed).toContain(ids.docB);
      expect(listed).not.toContain(ids.docA);
      await request(server)
        .get(`/documents/${ids.docA}`)
        .set(bearer(tokens.memberB))
        .expect(404);
    });
  });

  describe('normal user on admin endpoints', () => {
    /** Everything a refused admin request could have changed. */
    const snapshotData = async () => ({
      projects: await t.prisma.project.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          name: true,
          deletedAt: true,
          archivedAt: true,
          archiveOperation: true,
        },
      }),
      memberships: await t.prisma.projectMembership.findMany({
        orderBy: [{ userId: 'asc' }, { projectId: 'asc' }],
        select: { userId: true, projectId: true },
      }),
      users: await t.prisma.user.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          accountStatus: true,
        },
      }),
      filters: await t.prisma.filterDefinition.findMany({
        orderBy: { id: 'asc' },
        select: { id: true, name: true, type: true },
      }),
      documents: await t.prisma.document.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          projectId: true,
          deletedAt: true,
          storageKey: true,
        },
      }),
    });
    let dataBefore: Awaited<ReturnType<typeof snapshotData>>;

    beforeAll(async () => {
      dataBefore = await snapshotData();
    });

    // Every body is valid, so a 400 can only come from the admin check.
    const cases: Array<[Method, string, () => object | undefined]> = [
      ['post', '/projects', () => ({ name: 'Project C' })],
      ['get', '/projects/:projectA', () => undefined],
      ['patch', '/projects/:projectA', () => ({ name: 'Renamed' })],
      ['delete', '/projects/:projectA', () => undefined],
      ['get', '/projects/:projectA/members', () => undefined],
      ['post', '/projects/:projectA/members', () => ({ userId: ids.memberB })],
      ['delete', '/projects/:projectA/members/:memberA', () => undefined],
      ['get', '/users', () => undefined],
      [
        'post',
        '/users',
        () => ({
          email: 'new@vault.test',
          password: 'Temp-password-1',
          fullName: 'New',
          role: 'USER',
        }),
      ],
      ['get', '/users/search?q=member', () => undefined],
      ['get', '/users/pending', () => undefined],
      ['get', '/users/rejected', () => undefined],
      ['post', '/users/:memberB/role', () => ({ role: 'ADMIN' })],
      ['patch', '/users/:memberB', () => ({ fullName: 'Changed' })],
      ['patch', '/users/:memberB/status', () => ({ status: 'REJECTED' })],
      ['delete', '/users/:memberB', () => undefined],
      ['post', '/filters', () => ({ name: 'Drawing number', type: 'TEXT' })],
      ['patch', '/filters/:filter', () => ({ name: 'Renamed' })],
      ['delete', '/filters/:filter', () => undefined],
      ['get', '/recycle-bin', () => undefined],
      ['get', '/recycle-bin/projects', () => undefined],
      ['get', '/recycle-bin/projects/:projectA/documents', () => undefined],
      ['post', '/recycle-bin/projects/:projectA/restore', () => undefined],
      ['delete', '/recycle-bin/projects/:projectA', () => undefined],
      ['post', '/recycle-bin/:docA/restore', () => ({})],
      ['delete', '/recycle-bin/:docA', () => undefined],
      ['get', '/archive', () => undefined],
      ['post', '/archive/:projectA', () => undefined],
      ['post', '/archive/:projectA/restore', () => undefined],
      ['get', '/archive/:projectA/download', () => undefined],
      ['delete', '/archive/:projectA', () => undefined],
    ];

    it.each(cases)('%s %s is refused', async (method, path, body) => {
      const req = request(server)[method](at(path)).set(bearer(tokens.memberA));
      const payload = body();
      const res = await (payload ? req.send(payload) : req);
      expect([400, 403]).toContain(res.status);
      if (res.status === 400) {
        // Make sure the 400 is the admin check and not something else.
        expect(bodyOf<ErrorBody>(res).message).toBe(ADMIN_ONLY_MESSAGE);
        adminChecksReturning400.push(`${method.toUpperCase()} ${path}`);
      }
    });

    it("gets 403 reading another user's profile", async () => {
      await request(server)
        .get(`/users/${ids.memberB}`)
        .set(bearer(tokens.memberA))
        .expect(403);
    });

    it('changed nothing', async () => {
      expect(await snapshotData()).toEqual(dataBefore);
    });
  });

  describe('admin', () => {
    it('sees both projects', async () => {
      const res = await request(server)
        .get('/projects')
        .set(bearer(tokens.admin))
        .expect(200);
      const names = bodyOf<ProjectRow[]>(res).map((p) => p.name);
      expect(names).toEqual(expect.arrayContaining(['Project A', 'Project B']));
    });

    it('lists and searches documents in both projects', async () => {
      const list = await request(server)
        .get('/documents')
        .set(bearer(tokens.admin))
        .expect(200);
      const listed = bodyOf<DocumentRow[]>(list).map((d) => d.id);
      expect(listed).toEqual(expect.arrayContaining([ids.docA, ids.docB]));

      const search = await request(server)
        .get('/documents/search')
        .query({ q: 'survey' })
        .set(bearer(tokens.admin))
        .expect(200);
      const found = bodyOf<SearchBody>(search).results.map((r) => r.documentId);
      expect(found).toEqual(expect.arrayContaining([ids.docA, ids.docB]));
    });

    it('opens, reads and downloads documents in both projects', async () => {
      for (const [id, pdf] of [
        [ids.docA, pdfA],
        [ids.docB, pdfB],
      ] as Array<[string, Buffer]>) {
        await request(server)
          .get(`/documents/${id}`)
          .set(bearer(tokens.admin))
          .expect(200);
        await request(server)
          .get(`/documents/${id}/text`)
          .set(bearer(tokens.admin))
          .expect(200);
        const file = await request(server)
          .get(`/documents/${id}/download`)
          .set(bearer(tokens.admin))
          .buffer(true)
          .parse(binaryParser)
          .expect(200);
        expect(Buffer.compare(bodyOf<Buffer>(file), pdf)).toBe(0);
      }
    });

    it('exports documents from both projects together', async () => {
      await request(server)
        .post('/exports')
        .set(bearer(tokens.admin))
        .send({ documentIds: [ids.docA, ids.docB] })
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
    });

    it('uploads to both projects', async () => {
      await upload(tokens.admin, ids.projectA, 'admin-a.pdf', pdfA).expect(201);
      await upload(tokens.admin, ids.projectB, 'admin-b.pdf', pdfB).expect(201);
    });

    it.each([
      '/users',
      '/projects/:projectB',
      '/projects/:projectB/members',
      '/recycle-bin',
      '/archive',
    ])('passes the admin check on GET %s', async (path) => {
      await request(server).get(at(path)).set(bearer(tokens.admin)).expect(200);
    });
  });

  describe('email', () => {
    it('sent no emails during the whole run', () => {
      // EmailService is replaced by a stub, and nothing in these tests should email anyone.
      expect(t.sentEmails).toEqual([]);
    });
  });
});
