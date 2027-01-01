/*
End-to-end checks for ZIP exports and project archives: files with the same
name get unique names, files missing from storage are listed in
MISSING_FILES.txt while the rest are exported, and a stored file that can't be
read ends the export or the archive cleanly instead of leaving it hanging or
leaving files open.
*/

import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { Readable } from 'stream';
import request from 'supertest';
import type { App } from 'supertest/types';
import yauzl from 'yauzl';
import {
  BLOB_STORE,
  type BlobStore,
} from '../src/storage/blob-store.interface';
import {
  activeDocumentKey,
  COMPRESSED_SUFFIX,
} from '../src/storage/storage-keys';
import { binaryParser, createTestApp, TestApp } from './e2e-app';

const PASSWORD = 'Correct-horse-battery-9';

/** Reads every entry of a ZIP into a map of entry name to content. */
function unzip(zip: Buffer): Promise<Map<string, Buffer>> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(zip, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) return reject(err ?? new Error('Not a zip'));
      const entries = new Map<string, Buffer>();
      zipfile.on('error', reject);
      zipfile.on('end', () => resolve(entries));
      zipfile.on('entry', (entry: yauzl.Entry) => {
        zipfile.openReadStream(entry, (streamErr, stream) => {
          if (streamErr || !stream) {
            return reject(streamErr ?? new Error('Unreadable entry'));
          }
          const chunks: Buffer[] = [];
          stream.on('data', (chunk: Buffer) => chunks.push(chunk));
          stream.on('end', () => {
            entries.set(entry.fileName, Buffer.concat(chunks));
            zipfile.readEntry();
          });
        });
      });
      zipfile.readEntry();
    });
  });
}

describe('ZIP exports (e2e)', () => {
  let t: TestApp;
  let server: App;
  let store: BlobStore;
  let token = '';
  let projectId = '';

  /** Creates a document row with the given name and stored file key. */
  const addDocument = async (name: string, storageKey: string) =>
    (
      await t.prisma.document.create({
        data: {
          projectId,
          originalFilename: name,
          storageKey,
          mimeType: 'application/pdf',
          sizeBytes: 10,
          status: 'PROCESSED',
        },
      })
    ).id;

  /** Creates a document and stores its file, as an upload would. */
  const addStoredDocument = async (name: string, content: Buffer) => {
    const id = await addDocument(name, '');
    const { storageKey } = await store.saveFile(
      projectId,
      id,
      content,
      'application/pdf',
    );
    await t.prisma.document.update({ where: { id }, data: { storageKey } });
    return id;
  };

  /** Creates a document whose stored file is corrupt, so it can't be read. */
  const addCorruptDocument = async (project: string, name: string) => {
    const key = activeDocumentKey(project, `${name}${COMPRESSED_SUFFIX}`);
    await store.writeStream(key, Readable.from([Buffer.from('not gzip data')]));
    return (
      await t.prisma.document.create({
        data: {
          projectId: project,
          originalFilename: name,
          storageKey: key,
          mimeType: 'application/pdf',
          sizeBytes: 10,
          status: 'PROCESSED',
        },
      })
    ).id;
  };

  const exportDocuments = (documentIds: string[]) =>
    request(server)
      .post('/exports')
      .set({ Authorization: `Bearer ${token}` })
      .send({ documentIds })
      .buffer(true)
      .parse(binaryParser);

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
    store = t.app.get<BlobStore>(BLOB_STORE);
    await t.prisma.user.create({
      data: {
        email: 'admin@vault.test',
        fullName: 'admin',
        passwordHash: await argon2.hash(PASSWORD),
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    projectId = (await t.prisma.project.create({ data: { name: 'Project' } }))
      .id;
    const login = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@vault.test', password: PASSWORD })
      .expect(200);
    token = (login.body as { accessToken: string }).accessToken;
  });

  afterAll(async () => {
    await t?.close();
  });

  it('gives files with the same name unique names', async () => {
    const first = Buffer.from('%PDF-1.7 first');
    const second = Buffer.from('%PDF-1.7 second');
    const ids = [
      await addStoredDocument('report.pdf', first),
      await addStoredDocument('report.pdf', second),
    ];

    const entries = await unzip(
      (await exportDocuments(ids).expect(200)).body as Buffer,
    );

    expect([...entries.keys()].sort()).toEqual([
      'report (2).pdf',
      'report.pdf',
    ]);
    expect([...entries.values()].map(String).sort()).toEqual(
      [first, second].map(String).sort(),
    );
  });

  it('exports the rest and lists missing files in MISSING_FILES.txt', async () => {
    const present = await addStoredDocument('present.pdf', Buffer.from('%PDF'));
    const missing = await addDocument(
      'lost.pdf',
      activeDocumentKey(projectId, 'not-stored.pdf'),
    );

    const entries = await unzip(
      (await exportDocuments([present, missing]).expect(200)).body as Buffer,
    );

    expect([...entries.keys()].sort()).toEqual([
      'MISSING_FILES.txt',
      'present.pdf',
    ]);
    expect(String(entries.get('MISSING_FILES.txt'))).toContain('lost.pdf');
  });

  it('ends the request when a stored file cannot be read', async () => {
    const key = activeDocumentKey(projectId, `corrupt.pdf${COMPRESSED_SUFFIX}`);
    await store.writeStream(key, Readable.from([Buffer.from('not gzip data')]));
    const corrupt = await addDocument('corrupt.pdf', key);

    const outcome = await exportDocuments([corrupt])
      .timeout(10_000)
      .then(
        (res) => `answered ${res.status}`,
        (err: { timeout?: number; message: string }) =>
          err.timeout ? 'hung' : 'connection ended with an error',
      );

    expect(outcome).not.toBe('hung');
    expect(outcome).not.toBe('answered 200');
  });

  it('closes every stored file when the export fails', async () => {
    const broken = await addCorruptDocument(projectId, 'broken.pdf');
    // Large enough that archiver can't buffer them whole, so they stay open
    // until read. Random bytes, so storage doesn't compress them.
    const others = [
      await addStoredDocument('one.pdf', randomBytes(1_000_000)),
      await addStoredDocument('two.pdf', randomBytes(1_000_000)),
    ];
    const spy = vi.spyOn(store, 'createReadStream');
    let opened: Readable[] = [];

    try {
      await exportDocuments([broken, ...others])
        .timeout(10_000)
        .then(
          () => undefined,
          () => undefined,
        );
      opened = spy.mock.results.map((result) => result.value as Readable);
    } finally {
      spy.mockRestore();
    }

    expect(opened).toHaveLength(3);
    await vi.waitFor(() =>
      expect(opened.every((source) => source.destroyed)).toBe(true),
    );
  });

  it('fails an archive cleanly when a stored file cannot be read', async () => {
    const archived = (
      await t.prisma.project.create({ data: { name: 'To archive' } })
    ).id;
    await addCorruptDocument(archived, 'broken.pdf');

    await request(server)
      .post(`/archive/${archived}`)
      .set({ Authorization: `Bearer ${token}` })
      .timeout(10_000)
      .expect(409);

    const project = await t.prisma.project.findUniqueOrThrow({
      where: { id: archived },
    });
    expect(project.archivedAt).toBeNull();
    expect(project.archiveOperation).toBeNull();
  });
});
