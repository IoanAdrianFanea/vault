/*
End-to-end checks for users who must change a temporary password: every
endpoint answers 403 with a PASSWORD_CHANGE_REQUIRED code, except those needed
to change the password, stay signed in, load their own profile and log out.
The flag is read from the database on every request, not from the token.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Temporary-password-1';
const NEW_PASSWORD = 'Brand-new-password-2';
const CODE = 'PASSWORD_CHANGE_REQUIRED';

type Method = 'get' | 'post' | 'patch' | 'delete';

interface LoginBody {
  accessToken: string;
  mustChangePassword: boolean;
}
interface ErrorBody {
  code?: string;
  message: string;
}

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

describe('Temporary password (e2e)', () => {
  let t: TestApp;
  let server: App;
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function seedUser(
    email: string,
    role: 'ADMIN' | 'USER',
    mustChangePassword: boolean,
  ): Promise<string> {
    const user = await t.prisma.user.create({
      data: {
        email,
        fullName: email.split('@')[0],
        passwordHash: await argon2.hash(PASSWORD),
        role,
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
        mustChangePassword,
      },
    });
    return user.id;
  }

  /** Signs in with a cookie-keeping agent, so /auth/refresh can be called. */
  async function signIn(email: string, password = PASSWORD) {
    const agent = request.agent(server);
    const res = await agent
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return { agent, token: bodyOf<LoginBody>(res).accessToken };
  }

  function expectPasswordChangeRequired(res: request.Response) {
    expect(res.status).toBe(403);
    expect(bodyOf<ErrorBody>(res).code).toBe(CODE);
    expect(bodyOf<ErrorBody>(res).message).toMatch(/change your password/i);
  }

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await t?.close();
  });

  describe('a user with a temporary password', () => {
    // One sign-in for the whole block: logins are rate-limited per email.
    let session: Awaited<ReturnType<typeof signIn>>;

    beforeAll(async () => {
      await seedUser('temp-user@vault.test', 'USER', true);
      session = await signIn('temp-user@vault.test');
    });

    const blocked: Array<[Method, string]> = [
      ['get', '/documents'],
      ['get', '/documents/search?q=survey'],
      ['get', '/documents/status-counts'],
      ['post', '/documents/upload'],
      ['patch', '/documents/any-document'],
      ['post', '/exports'],
      ['get', '/projects'],
      ['patch', '/auth/me'],
    ];

    it.each(blocked)(
      'gets 403 PASSWORD_CHANGE_REQUIRED on %s %s',
      async (method, path) => {
        const res = await request(server)
          [method](path)
          .set(bearer(session.token));
        expectPasswordChangeRequired(res);
      },
    );

    it('is told at sign-in that the password must change', async () => {
      const res = await request(server)
        .post('/auth/login')
        .send({ email: 'temp-user@vault.test', password: PASSWORD })
        .expect(200);
      expect(bodyOf<LoginBody>(res).mustChangePassword).toBe(true);
    });

    it('can load their own profile', async () => {
      await request(server)
        .get('/auth/me')
        .set(bearer(session.token))
        .expect(200);
    });

    it('can stay signed in by refreshing the access token', async () => {
      await session.agent.post('/auth/refresh').expect(200);
    });

    // Last in the block: logging out ends every session of this user.
    it('can log out', async () => {
      await session.agent
        .post('/auth/logout')
        .set(bearer(session.token))
        .expect(204);
    });
  });

  it('an admin with a temporary password is blocked from admin endpoints too', async () => {
    await seedUser('temp-admin@vault.test', 'ADMIN', true);
    const { token } = await signIn('temp-admin@vault.test');
    for (const path of ['/users', '/recycle-bin', '/archive']) {
      expectPasswordChangeRequired(
        await request(server).get(path).set(bearer(token)),
      );
    }
  });

  it('after changing the password, the same access token works everywhere', async () => {
    await seedUser('changer@vault.test', 'USER', true);
    const { token } = await signIn('changer@vault.test');
    expectPasswordChangeRequired(
      await request(server).get('/projects').set(bearer(token)),
    );

    await request(server)
      .patch('/auth/me/password')
      .set(bearer(token))
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(204);

    await request(server).get('/projects').set(bearer(token)).expect(200);
    await request(server).get('/documents').set(bearer(token)).expect(200);
  });

  it('reads the flag from the database: setting it blocks a token issued before', async () => {
    const id = await seedUser('flagged-later@vault.test', 'USER', false);
    const { token } = await signIn('flagged-later@vault.test');
    await request(server).get('/projects').set(bearer(token)).expect(200);

    await t.prisma.user.update({
      where: { id },
      data: { mustChangePassword: true },
    });

    expectPasswordChangeRequired(
      await request(server).get('/projects').set(bearer(token)),
    );
  });
});
