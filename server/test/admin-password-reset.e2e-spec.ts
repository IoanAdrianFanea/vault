/*
End-to-end checks for an admin setting a new temporary password for a user:
every existing session of that user ends, and nobody else's does, even when
one of those sessions is being renewed at the same moment.
*/

import type { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';
const RESET_PASSWORD = 'Reset-password-12';

interface LoginBody {
  accessToken: string;
}
interface ErrorBody {
  code?: string;
}

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

describe('Admin password reset (e2e)', () => {
  let t: TestApp;
  let server: App;
  let userId = '';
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

  /** Signs in with a cookie-keeping agent, so /auth/refresh can be called. */
  async function signIn(email: string, password = PASSWORD) {
    const agent = request.agent(server);
    const res = await agent
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return { agent, token: bodyOf<LoginBody>(res).accessToken };
  }

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
    await seedUser('admin@vault.test', 'ADMIN');
    userId = await seedUser('user@vault.test', 'USER');
  });

  afterAll(async () => {
    await t?.close();
  });

  it('editing only the name keeps the user signed in', async () => {
    const admin = await signIn('admin@vault.test');
    const user = await signIn('user@vault.test');

    await request(server)
      .patch(`/users/${userId}`)
      .set(bearer(admin.token))
      .send({ fullName: 'Renamed User' })
      .expect(200);

    await user.agent.post('/auth/refresh').expect(200);
  });

  it("setting a new password ends all of the user's sessions", async () => {
    const admin = await signIn('admin@vault.test');
    const laptop = await signIn('user@vault.test');
    const phone = await signIn('user@vault.test');

    await request(server)
      .patch(`/users/${userId}`)
      .set(bearer(admin.token))
      .send({ password: RESET_PASSWORD })
      .expect(200);

    // Neither device can get a new access token any more.
    await laptop.agent.post('/auth/refresh').expect(401);
    await phone.agent.post('/auth/refresh').expect(401);

    // The access token they still hold only reaches the password change.
    const res = await request(server)
      .get('/documents')
      .set(bearer(laptop.token));
    expect(res.status).toBe(403);
    expect(bodyOf<ErrorBody>(res).code).toBe('PASSWORD_CHANGE_REQUIRED');

    // The admin's own session is untouched.
    await admin.agent.post('/auth/refresh').expect(200);
  });

  it('the user can sign in with the new password', async () => {
    await signIn('user@vault.test', RESET_PASSWORD);
  });

  it('a session renewed at the same moment as the reset ends too', async () => {
    const racerId = await seedUser('racer@vault.test', 'USER');
    const admin = await signIn('admin@vault.test');
    const racer = await signIn('racer@vault.test');

    // Force the worst timing: the admin's reset lands right after the refresh
    // has claimed the old session, before it has finished renewing.
    const sessions = t.prisma.refreshToken;
    const claim = sessions.updateMany.bind(sessions) as (
      args: Prisma.RefreshTokenUpdateManyArgs,
    ) => Promise<Prisma.BatchPayload>;
    let resetDone = false;
    const spy = vi.spyOn(sessions, 'updateMany').mockImplementation((async (
      args: Prisma.RefreshTokenUpdateManyArgs,
    ) => {
      const result = await claim(args);
      if (!resetDone && args.where?.id) {
        resetDone = true;
        await request(server)
          .patch(`/users/${racerId}`)
          .set(bearer(admin.token))
          .send({ password: RESET_PASSWORD })
          .expect(200);
      }
      return result;
    }) as never);

    try {
      await racer.agent.post('/auth/refresh');
    } finally {
      spy.mockRestore();
    }
    expect(resetDone).toBe(true);

    // No session of the racer survives the reset.
    await racer.agent.post('/auth/refresh').expect(401);
    expect(
      await t.prisma.refreshToken.count({
        where: { userId: racerId, revokedAt: null },
      }),
    ).toBe(0);
  });
});
