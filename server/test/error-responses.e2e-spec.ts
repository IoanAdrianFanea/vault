/*
End-to-end checks that refused requests about projects, members, users and
filters answer with the right status code and a clear message, instead of
500, or 200 with nothing in it. Each section uses its own projects.
*/

import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

interface ProjectBody {
  id: string;
  name: string;
}
interface ErrorBody {
  message: string | string[];
}

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;
const messageOf = (res: { body: unknown }): string =>
  [bodyOf<ErrorBody>(res).message].flat().join(' ');

describe('Error responses (e2e)', () => {
  let t: TestApp;
  let server: App;
  let token = '';
  let userId = '';
  const bearer = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
    const passwordHash = await argon2.hash(PASSWORD);
    const createUser = (email: string, role: 'ADMIN' | 'USER') =>
      t.prisma.user.create({
        data: {
          email,
          fullName: email.split('@')[0],
          passwordHash,
          role,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date(),
        },
      });
    await createUser('admin@vault.test', 'ADMIN');
    userId = (await createUser('user@vault.test', 'USER')).id;
    const login = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@vault.test', password: PASSWORD })
      .expect(200);
    token = bodyOf<{ accessToken: string }>(login).accessToken;
  });

  afterAll(async () => {
    await t?.close();
  });

  const createProject = (name: string) =>
    request(server).post('/projects').set(bearer()).send({ name });
  const renameProject = (id: string, name: string) =>
    request(server).patch(`/projects/${id}`).set(bearer()).send({ name });
  const newProject = async (name: string) =>
    bodyOf<ProjectBody>(await createProject(name).expect(201));

  describe('duplicate project names', () => {
    it('refuses the name of an active project with 409', async () => {
      await newProject('Alpha');

      const res = await createProject('Alpha');

      expect(res.status).toBe(409);
      expect(messageOf(res)).toMatch(/already exists/i);
    });

    it('refuses the name of a project in the recycle bin, and says so', async () => {
      const project = await newProject('Bravo');
      await request(server)
        .delete(`/projects/${project.id}`)
        .set(bearer())
        .expect(200);

      const res = await createProject('Bravo');

      expect(res.status).toBe(409);
      expect(messageOf(res)).toMatch(/recycle bin/i);
    });

    it('refuses the name of an archived project, and says so', async () => {
      const project = await newProject('Charlie');
      await t.prisma.project.update({
        where: { id: project.id },
        data: { archivedAt: new Date() },
      });

      const res = await createProject('Charlie');

      expect(res.status).toBe(409);
      expect(messageOf(res)).toMatch(/archive/i);
    });

    it('refuses to rename a project to a name already in use', async () => {
      const project = await newProject('Delta');

      await renameProject(project.id, 'Alpha').expect(409);
    });
  });

  describe('adding project members', () => {
    let projectId = '';
    const addMember = (body: object) =>
      request(server)
        .post(`/projects/${projectId}/members`)
        .set(bearer())
        .send(body);

    beforeAll(async () => {
      projectId = (await newProject('Members')).id;
    });

    it('refuses to add the same member twice with 409', async () => {
      await addMember({ userId }).expect(201);

      const res = await addMember({ userId });

      expect(res.status).toBe(409);
      expect(messageOf(res)).toMatch(/already a member/i);
    });

    it('answers 404 for a user that does not exist', async () => {
      const res = await addMember({ userId: 'no-such-user' });

      expect(res.status).toBe(404);
      expect(messageOf(res)).toMatch(/user not found/i);
    });

    it('answers 400 for an empty body', async () => {
      await addMember({}).expect(400);
    });
  });

  it('refuses to create a user with an unknown role', async () => {
    const res = await request(server).post('/users').set(bearer()).send({
      email: 'boss@vault.test',
      password: 'Temporary-pass-1',
      fullName: 'Boss',
      role: 'BOSS',
    });

    expect(res.status).toBe(400);
    expect(messageOf(res)).toMatch(/role must be USER or ADMIN/i);
  });

  describe('blank project and filter names', () => {
    it('refuses to create or rename a project with a blank name', async () => {
      const project = await newProject('Named');

      const created = await createProject('   ');
      const renamed = await renameProject(project.id, '   ');

      for (const res of [created, renamed]) {
        expect(res.status).toBe(400);
        expect(messageOf(res)).toMatch(/project name can't be blank/i);
      }
    });

    it('refuses to create or rename a filter with a blank name', async () => {
      const filter = await t.prisma.filterDefinition.create({
        data: { name: 'Client', type: 'TEXT' },
      });

      const created = await request(server)
        .post('/filters')
        .set(bearer())
        .send({ name: '   ', type: 'TEXT' });
      const renamed = await request(server)
        .patch(`/filters/${filter.id}`)
        .set(bearer())
        .send({ name: '   ' });

      for (const res of [created, renamed]) {
        expect(res.status).toBe(400);
        expect(messageOf(res)).toMatch(/filter name can't be blank/i);
      }
    });
  });

  describe('records that are not there', () => {
    it('answers 404 for a project that does not exist', async () => {
      const res = await request(server)
        .get('/projects/no-such-project')
        .set(bearer());

      expect(res.status).toBe(404);
      expect(messageOf(res)).toMatch(/project not found/i);
    });

    it('answers 404 for a user that does not exist', async () => {
      const res = await request(server)
        .get('/users/no-such-user')
        .set(bearer());

      expect(res.status).toBe(404);
      expect(messageOf(res)).toMatch(/user not found/i);
    });

    it('answers 404 for the members of a project that does not exist', async () => {
      await request(server)
        .get('/projects/no-such-project/members')
        .set(bearer())
        .expect(404);
    });

    it('answers 404 for a project in the recycle bin', async () => {
      const deleted = await t.prisma.project.create({
        data: { name: 'Deleted', deletedAt: new Date() },
      });

      await request(server)
        .get(`/projects/${deleted.id}`)
        .set(bearer())
        .expect(404);
    });

    it('answers 404 when removing a user who is not a member, and removes one who is', async () => {
      const projectId = (await newProject('Lookups')).id;
      const remove = () =>
        request(server)
          .delete(`/projects/${projectId}/members/${userId}`)
          .set(bearer());

      const notMember = await remove();
      expect(notMember.status).toBe(404);
      expect(messageOf(notMember)).toMatch(/(isn't|not) a member/i);

      await t.prisma.projectMembership.create({ data: { projectId, userId } });
      await remove().expect(200);
    });
  });

  describe('project name matching', () => {
    it('trims the name when creating a project', async () => {
      expect((await newProject('  Foxtrot  ')).name).toBe('Foxtrot');
    });

    it('treats names that differ only in case as the same', async () => {
      await createProject('FOXTROT').expect(409);
    });

    it('lets a project change the case of its own name', async () => {
      const project = await newProject('India');

      await renameProject(project.id, 'INDIA').expect(200);
    });
  });
});
