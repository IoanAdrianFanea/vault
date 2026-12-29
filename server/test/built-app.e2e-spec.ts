/*
Smoke tests against the compiled server running as its own Node process (see
built-app.ts). Run `npx nest build` first.
*/

import * as argon2 from 'argon2';
import { BuiltApp, startBuiltApp } from './built-app';
import { loadFixture } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

describe('Built server (e2e)', () => {
  let app: BuiltApp;
  let token = '';
  let projectId = '';

  beforeAll(async () => {
    app = await startBuiltApp();

    await app.prisma.user.create({
      data: {
        email: 'admin@vault.test',
        fullName: 'admin',
        passwordHash: await argon2.hash(PASSWORD),
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    projectId = (await app.prisma.project.create({ data: { name: 'Project' } }))
      .id;

    const login = await fetch(`${app.url}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@vault.test', password: PASSWORD }),
    });
    expect(login.status).toBe(200);
    token = ((await login.json()) as { accessToken: string }).accessToken;
  });

  afterAll(async () => {
    await app?.stop();
  });

  it('starts and refuses signed-out requests', async () => {
    const res = await fetch(`${app.url}/documents`);
    expect(res.status).toBe(401);
  });

  // Small uploads arrive as a slice of a shared memory block. pdf-parse 1 read
  // past the slice and failed with "Illegal character" or "bad XRef entry",
  // which only showed in a plain Node process like this one.
  it('reads the text of small PDFs uploaded one after another', async () => {
    const pdf = loadFixture('charlie.pdf');
    for (let i = 1; i <= 5; i++) {
      const form = new FormData();
      form.append('projectId', projectId);
      form.append(
        'file',
        new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }),
        `charlie-${i}.pdf`,
      );
      const res = await fetch(`${app.url}/documents/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      expect(res.status, `upload ${i}: ${app.output().slice(-500)}`).toBe(201);
    }

    const documents = await app.prisma.document.findMany({
      select: { status: true, text: { select: { extractedText: true } } },
    });
    expect(documents).toHaveLength(5);
    for (const doc of documents) {
      expect(doc.status).toBe('PROCESSED');
      expect(doc.text?.extractedText).toBe('Charlie site survey');
    }
  });
});
