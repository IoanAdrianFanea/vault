/*
End-to-end checks for paging the document list: 50 documents a page with a
total of all matches, a stable order across pages for every sort, invalid page
numbers, and a total that only counts what the user may see.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';
// More than one page in the big project, a few in the small one.
const BIG_PROJECT_DOCS = 60;
const SMALL_PROJECT_DOCS = 3;

interface ListPage {
  items: { id: string; projectId: string }[];
  total: number;
  page: number;
  pageSize: number;
}

describe('Document list paging (e2e)', () => {
  let t: TestApp;
  let server: App;
  const tokens = { admin: '', member: '' };
  const ids = { bigProject: '', smallProject: '' };

  const signIn = async (email: string): Promise<string> => {
    const res = await request(server)
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };

  const listPage = async (
    token: string,
    query: Record<string, string | number>,
  ): Promise<ListPage> => {
    const res = await request(server)
      .get('/documents')
      .query(query)
      .set({ Authorization: `Bearer ${token}` })
      .expect(200);
    return res.body as ListPage;
  };

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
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

    const big = await t.prisma.project.create({ data: { name: 'Big' } });
    const small = await t.prisma.project.create({ data: { name: 'Small' } });
    ids.bigProject = big.id;
    ids.smallProject = small.id;
    await t.prisma.projectMembership.create({
      data: { userId: member.id, projectId: small.id },
    });

    // Few names, dates and statuses, so every sort order has many ties.
    const uploadedAt = new Date('2026-06-01T09:00:00Z');
    const documents = (projectId: string, count: number) =>
      Array.from({ length: count }, (_, i) => ({
        projectId,
        originalFilename: `Delivery note ${i % 3}.pdf`,
        storageKey: 'unused',
        mimeType: 'application/pdf',
        sizeBytes: 10,
        uploadedAt,
        status: i % 2 ? ('FAILED' as const) : ('PROCESSED' as const),
      }));
    await t.prisma.document.createMany({
      data: [
        ...documents(big.id, BIG_PROJECT_DOCS),
        ...documents(small.id, SMALL_PROJECT_DOCS),
      ],
    });

    tokens.admin = await signIn('admin@vault.test');
    tokens.member = await signIn('member@vault.test');
  });

  afterAll(async () => {
    await t?.close();
  });

  it('returns 50 documents a page with the total of all matches', async () => {
    const first = await listPage(tokens.admin, {});
    expect(first.items).toHaveLength(50);
    expect(first).toMatchObject({
      total: BIG_PROJECT_DOCS + SMALL_PROJECT_DOCS,
      page: 1,
      pageSize: 50,
    });

    const second = await listPage(tokens.admin, { page: 2 });
    expect(second.items).toHaveLength(
      BIG_PROJECT_DOCS + SMALL_PROJECT_DOCS - 50,
    );
    expect(second.page).toBe(2);
  });

  it.each([
    'upload-newest',
    'upload-oldest',
    'name-asc',
    'name-desc',
    'status',
  ])('sorted %s, the pages hold every document once', async (sortBy) => {
    const first = await listPage(tokens.admin, { sortBy, page: 1 });
    const second = await listPage(tokens.admin, { sortBy, page: 2 });
    const listed = [...first.items, ...second.items].map((d) => d.id);
    expect(new Set(listed).size).toBe(BIG_PROJECT_DOCS + SMALL_PROJECT_DOCS);
  });

  it('returns no documents past the last page, with the total', async () => {
    const page = await listPage(tokens.admin, { page: 3 });
    expect(page.items).toEqual([]);
    expect(page.total).toBe(BIG_PROJECT_DOCS + SMALL_PROJECT_DOCS);
  });

  it('counts only documents that match the filters', async () => {
    const page = await listPage(tokens.admin, {
      projectId: ids.bigProject,
      status: 'FAILED',
    });
    expect(page.total).toBe(BIG_PROJECT_DOCS / 2);
  });

  it.each(['0', '-1', '1.5', 'abc'])(
    'rejects page=%s with 400',
    async (page) => {
      await request(server)
        .get('/documents')
        .query({ page })
        .set({ Authorization: `Bearer ${tokens.admin}` })
        .expect(400);
    },
  );

  it("counts only the member's own projects", async () => {
    const page = await listPage(tokens.member, {});
    expect(page.total).toBe(SMALL_PROJECT_DOCS);
    expect(page.items.every((d) => d.projectId === ids.smallProject)).toBe(
      true,
    );
  });
});
