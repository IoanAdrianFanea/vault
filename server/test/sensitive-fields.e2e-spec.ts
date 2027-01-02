/*
End-to-end sweep: calls the endpoints that return users, profiles, projects
and documents, and checks no response contains a password hash, an email
verification token or a refresh token, by field name or by value.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, loadFixture, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';
const FORBIDDEN_FIELDS = [
  'passwordHash',
  'emailVerificationToken',
  'tokenHash',
  'refreshToken',
];
// Stands in for the hash stored while a changed email waits to be verified.
const PENDING_VERIFICATION_HASH = 'f'.repeat(64);

type Method = 'get' | 'post' | 'patch';
interface Call {
  who: 'admin' | 'member';
  method: Method;
  path: string;
  body?: object;
}

interface LoginBody {
  accessToken: string;
}
interface IdBody {
  id: string;
}

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/** Every key anywhere in a JSON value. */
function keysIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysIn);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, inner]) => [
      key,
      ...keysIn(inner),
    ]);
  }
  return [];
}

describe('Sensitive fields in responses (e2e)', () => {
  let t: TestApp;
  let server: App;
  const ids = { admin: '', member: '', project: '', document: '' };
  const tokens = { admin: '', member: '' };
  const refreshCookies: string[] = [];
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function seedUser(email: string, role: 'ADMIN' | 'USER') {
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

  async function signIn(email: string) {
    const res = await request(server)
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    const cookies = [res.headers['set-cookie'] ?? []].flat();
    refreshCookies.push(...cookies.map((c) => c.split(';')[0].split('=')[1]));
    return bodyOf<LoginBody>(res).accessToken;
  }

  /** The secret values stored right now, none of which may ever be returned. */
  async function storedSecrets(): Promise<string[]> {
    const users = await t.prisma.user.findMany();
    const sessions = await t.prisma.refreshToken.findMany();
    return [
      ...users.map((u) => u.passwordHash),
      ...users.flatMap((u) =>
        u.emailVerificationToken ? [u.emailVerificationToken] : [],
      ),
      ...sessions.map((s) => s.tokenHash),
      ...refreshCookies,
    ];
  }

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;

    ids.admin = await seedUser('admin@vault.test', 'ADMIN');
    ids.member = await seedUser('member@vault.test', 'USER');
    ids.project = (
      await t.prisma.project.create({ data: { name: 'Project' } })
    ).id;
    await t.prisma.projectMembership.create({
      data: { projectId: ids.project, userId: ids.member },
    });

    tokens.admin = await signIn('admin@vault.test');
    tokens.member = await signIn('member@vault.test');

    const upload = await request(server)
      .post('/documents/upload')
      .set(bearer(tokens.admin))
      .field('projectId', ids.project)
      .attach('file', loadFixture('alpha.pdf'), {
        filename: 'alpha.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    ids.document = bodyOf<IdBody>(upload).id;

    // The member changed their email and has not verified it yet: the user
    // record now holds a verification token hash, while they stay signed in.
    await t.prisma.user.update({
      where: { id: ids.member },
      data: {
        emailVerifiedAt: null,
        emailVerificationToken: PENDING_VERIFICATION_HASH,
      },
    });
  });

  afterAll(async () => {
    await t?.close();
  });

  const calls: Call[] = [
    { who: 'member', method: 'get', path: '/auth/me' },
    {
      who: 'member',
      method: 'patch',
      path: '/auth/me',
      body: { fullName: 'Member Renamed' },
    },
    { who: 'member', method: 'get', path: '/projects' },
    { who: 'member', method: 'get', path: '/documents' },
    { who: 'member', method: 'get', path: '/documents/:document' },
    {
      who: 'member',
      method: 'patch',
      path: '/documents/:document',
      body: { originalFilename: 'alpha renamed.pdf' },
    },
    { who: 'member', method: 'get', path: '/documents?mainFilter=survey' },
    { who: 'admin', method: 'get', path: '/auth/me' },
    { who: 'admin', method: 'get', path: '/users' },
    { who: 'admin', method: 'get', path: '/users/:member' },
    { who: 'admin', method: 'get', path: '/users/search?q=member' },
    { who: 'admin', method: 'get', path: '/users/pending' },
    { who: 'admin', method: 'get', path: '/users/rejected' },
    {
      who: 'admin',
      method: 'patch',
      path: '/users/:member',
      body: { fullName: 'Member By Admin' },
    },
    {
      who: 'admin',
      method: 'post',
      path: '/users',
      body: {
        email: 'created@vault.test',
        password: 'Temporary-pass-1',
        fullName: 'Created User',
        role: 'USER',
      },
    },
    { who: 'admin', method: 'get', path: '/projects/:project' },
    { who: 'admin', method: 'get', path: '/projects/:project/members' },
    { who: 'admin', method: 'get', path: '/recycle-bin' },
    { who: 'admin', method: 'get', path: '/recycle-bin/projects' },
    { who: 'admin', method: 'get', path: '/archive' },
  ];

  it.each(calls.map((call) => [call.who, call.method, call.path, call]))(
    '%s %s %s returns no hashes or tokens',
    async (_who, _method, _path, call) => {
      const path = call.path.replace(
        /:(\w+)/g,
        (_m, key: string) => ids[key as keyof typeof ids],
      );
      let req = request(server)
        [call.method](path)
        .set(bearer(tokens[call.who]));
      if (call.body) req = req.send(call.body);
      const res = await req;

      expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
      const leakedFields = keysIn(res.body).filter((key) =>
        FORBIDDEN_FIELDS.includes(key),
      );
      expect(leakedFields).toEqual([]);
      for (const secret of await storedSecrets()) {
        expect(res.text).not.toContain(secret);
      }
    },
  );

  it('login and refresh return only the access token in the body', async () => {
    const agent = request.agent(server);
    const login = await agent
      .post('/auth/login')
      .send({ email: 'admin@vault.test', password: PASSWORD })
      .expect(200);
    expect(Object.keys(login.body as object).sort()).toEqual([
      'accessToken',
      'mustChangePassword',
    ]);

    const refresh = await agent.post('/auth/refresh').expect(200);
    expect(Object.keys(refresh.body as object)).toEqual(['accessToken']);
  });
});
