/*
End-to-end check for the health check: it answers without sign-in.
*/

import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

describe('Health check (e2e)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t?.close();
  });

  it('returns 200 without sign-in when the database answers', async () => {
    const res = await request(t.app.getHttpServer() as App)
      .get('/health')
      .expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
