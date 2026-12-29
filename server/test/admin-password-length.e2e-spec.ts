/*
End-to-end checks that temporary passwords set by an admin, when creating a
user or resetting one, meet the same minimum length as the change-password
form: 10 characters.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';
const NINE_CHARACTERS = 'abcdefghi';
const TEN_CHARACTERS = 'abcdefghij';
const TOO_SHORT_MESSAGE = 'Temporary password must be at least 10 characters';

interface LoginBody {
  accessToken: string;
}
interface ErrorBody {
  message: string | string[];
}

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;
const messagesOf = (res: { body: unknown }): string[] =>
  [bodyOf<ErrorBody>(res).message].flat();

describe('Admin-set password length (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';
  let userId = '';
  const bearer = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
    const passwordHash = await argon2.hash(PASSWORD);
    for (const [email, role] of [
      ['admin@vault.test', 'ADMIN'],
      ['user@vault.test', 'USER'],
    ] as const) {
      const user = await t.prisma.user.create({
        data: {
          email,
          fullName: email.split('@')[0],
          passwordHash,
          role,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date(),
        },
      });
      if (role === 'USER') userId = user.id;
    }
    const res = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@vault.test', password: PASSWORD })
      .expect(200);
    token = bodyOf<LoginBody>(res).accessToken;
  });

  afterAll(async () => {
    await t?.close();
  });

  const newUser = (email: string, password: string) => ({
    email,
    password,
    fullName: 'New User',
    role: 'USER',
  });

  it('refuses to create a user with a 9-character password', async () => {
    const res = await request(server)
      .post('/users')
      .set(bearer())
      .send(newUser('short@vault.test', NINE_CHARACTERS))
      .expect(400);
    expect(messagesOf(res)).toContain(TOO_SHORT_MESSAGE);
    expect(
      await t.prisma.user.findUnique({ where: { email: 'short@vault.test' } }),
    ).toBeNull();
  });

  it('creates a user with a 10-character password', async () => {
    await request(server)
      .post('/users')
      .set(bearer())
      .send(newUser('long-enough@vault.test', TEN_CHARACTERS))
      .expect(201);
  });

  it('refuses to reset a password to 9 characters', async () => {
    const res = await request(server)
      .patch(`/users/${userId}`)
      .set(bearer())
      .send({ password: NINE_CHARACTERS })
      .expect(400);
    expect(messagesOf(res)).toContain(TOO_SHORT_MESSAGE);
  });

  it('resets a password to 10 characters', async () => {
    await request(server)
      .patch(`/users/${userId}`)
      .set(bearer())
      .send({ password: TEN_CHARACTERS })
      .expect(200);
  });
});
