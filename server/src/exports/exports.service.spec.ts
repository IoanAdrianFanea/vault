/*
Unit test for ExportsService: a failure inside the ZIP library must not become
an unhandled promise rejection, which would stop the server.
*/

import type { PrismaService } from '../prisma/prisma.service';
import type { ProjectAccessService } from '../projects/project-access.service';
import type { BlobStore } from '../storage/blob-store.interface';
import { ExportsService } from './exports.service';

// archiver's finalize() returns a promise that is rejected when the ZIP
// library itself fails. The ZIP stream reports the same error to its reader.
vi.mock('archiver', () => ({
  default: () => ({
    append: vi.fn(),
    destroy: vi.fn(),
    on: vi.fn(),
    finalize: () => Promise.reject(new Error('ZIP library failure')),
  }),
}));

describe('ExportsService', () => {
  it('does not leave a failed ZIP finalize unhandled', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);

    const prisma = {
      document: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { id: 'doc-1', storageKey: 'key-1', originalFilename: 'a.pdf' },
          ]),
      },
    } as unknown as PrismaService;
    const blobStore = {
      exists: vi.fn().mockResolvedValue(true),
      createReadStream: vi.fn().mockReturnValue({ on: vi.fn() }),
    } as unknown as BlobStore;
    const projectAccess = {
      findUser: vi.fn().mockResolvedValue({ id: 'user-1', role: 'ADMIN' }),
      getAccessibleProjectIds: vi.fn().mockResolvedValue(null),
    } as unknown as ProjectAccessService;
    const service = new ExportsService(prisma, blobStore, projectAccess);

    try {
      await service.exportDocuments(['doc-1'], 'user-1');
      // Unhandled rejections are reported after the current task ends.
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });
});
