/*
Unit tests for the file side of moving a document, at moments the end-to-end
tests can't reach: the database update failing after the copy, and another
move of the same document saving at the same time. A file the document uses
is never deleted.
*/

import { UserRole } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import type { BlobStore } from '../storage/blob-store.interface';
import type { DocumentReadService } from './document-read.service';
import { DocumentEditService } from './document-edit.service';

const OLD_KEY = 'active/p1/doc-1.pdf';
const NEW_KEY = 'active/p2/doc-1.pdf';

/**
 * A move of doc-1 from p1 to p2 by an admin. `saveMove` stands in for the
 * transaction; `keyAfterwards` is where the row points once it has run.
 */
function setUpMove(options: {
  saveMove: () => Promise<void>;
  keyAfterwards: string;
}) {
  const files = new Map([[OLD_KEY, Buffer.from('%PDF')]]);
  const blobStore = {
    copyFile: vi.fn((fromKey: string, toKey: string) => {
      files.set(toKey, files.get(fromKey)!);
      return Promise.resolve();
    }),
    deleteFile: vi.fn((key: string) => {
      files.delete(key);
      return Promise.resolve();
    }),
  };
  const prisma = {
    user: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ id: 'admin', role: UserRole.ADMIN }),
    },
    document: {
      findFirst: vi.fn().mockResolvedValue({
        projectId: 'p1',
        originalFilename: 'scan.pdf',
        storageKey: OLD_KEY,
      }),
      findUnique: vi
        .fn()
        .mockResolvedValue({ storageKey: options.keyAfterwards }),
    },
    project: { findFirst: vi.fn().mockResolvedValue({ id: 'p2' }) },
    $transaction: vi.fn(options.saveMove),
  } as unknown as PrismaService;
  const service = new DocumentEditService(
    prisma,
    new ProjectAccessService(prisma),
    { getDocument: vi.fn() } as unknown as DocumentReadService,
    blobStore as unknown as BlobStore,
  );
  const move = () =>
    service.updateDocument('doc-1', 'admin', { projectId: 'p2' });
  return { files, move };
}

describe('DocumentEditService', () => {
  it('removes the copy and keeps the original when saving a move fails', async () => {
    const { files, move } = setUpMove({
      saveMove: () => Promise.reject(new Error('database is locked')),
      keyAfterwards: OLD_KEY,
    });

    await expect(move()).rejects.toThrow('database is locked');

    expect([...files.keys()]).toEqual([OLD_KEY]);
  });

  it('keeps the copy when another move of the same document saved it first', async () => {
    const { files, move } = setUpMove({
      saveMove: () => Promise.reject(new Error('conflict')),
      keyAfterwards: NEW_KEY,
    });

    await expect(move()).rejects.toThrow('conflict');

    expect(files.has(NEW_KEY)).toBe(true);
  });

  it('keeps the old file when a later move put the document back there', async () => {
    const { files, move } = setUpMove({
      saveMove: () => Promise.resolve(),
      keyAfterwards: OLD_KEY,
    });

    await move();

    expect(files.has(OLD_KEY)).toBe(true);
  });
});
