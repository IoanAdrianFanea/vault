/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { UserRole, DocumentStatus } from '@prisma/client';
import { DocumentReadService } from './document-read.service';
import { ProjectAccessService } from '../projects/project-access.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('DocumentReadService', () => {
  let service: DocumentReadService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn((queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
      user: {
        findUnique: vi.fn(),
      },
      projectMembership: {
        findMany: vi.fn(),
      },
      document: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
    };

    service = new DocumentReadService(
      mockPrisma as PrismaService,
      new ProjectAccessService(mockPrisma as PrismaService),
    );
  });

  describe('listDocuments', () => {
    it('maps uploadedBy snapshot when relation is null, and live relation wins over snapshot', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'admin-id',
        role: UserRole.ADMIN,
      });

      mockPrisma.document.findMany.mockResolvedValue([
        {
          id: 'doc-1',
          projectId: 'p-1',
          project: { name: 'Project 1' },
          originalFilename: 'deleted-user-doc.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          uploadedAt: new Date(),
          status: DocumentStatus.PROCESSED,
          errorMessage: null,
          uploadedBy: null,
          uploadedByEmail: 'gone@site.test',
        },
        {
          id: 'doc-2',
          projectId: 'p-1',
          project: { name: 'Project 1' },
          originalFilename: 'active-user-doc.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          uploadedAt: new Date(),
          status: DocumentStatus.PROCESSED,
          errorMessage: null,
          uploadedBy: { email: 'live@site.test' },
          uploadedByEmail: 'old-snapshot@site.test',
        },
      ]);

      const result = await service.listDocuments('admin-id', {});

      expect(result.items).toHaveLength(2);
      expect(result.items[0].uploadedByEmail).toBe('gone@site.test');
      expect(result.items[1].uploadedByEmail).toBe('live@site.test');
    });
  });
});
