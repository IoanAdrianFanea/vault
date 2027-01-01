/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { UserRole, DocumentStatus } from '@prisma/client';
import { DocumentReadService } from './document-read.service';
import { DocumentUploadService } from './document-upload.service';
import { ProjectAccessService } from '../projects/project-access.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { BlobStore } from '../storage/blob-store.interface';
import type { ExtractionService } from './extraction.service';

describe('Document services', () => {
  let service: DocumentReadService;
  let uploadService: DocumentUploadService;
  let mockPrisma: any;
  let mockExtractionService: any;
  let mockBlobStore: any;

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn((queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
      user: {
        findUnique: vi.fn(),
      },
      project: {
        findFirst: vi.fn(),
        count: vi.fn(),
      },
      projectMembership: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      document: {
        count: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      documentText: {
        upsert: vi.fn(),
      },
    };

    mockExtractionService = {
      extractTextFromPdfBuffer: vi.fn(),
      extractTextFromImageBuffer: vi.fn(),
    };

    mockBlobStore = {
      saveFile: vi
        .fn()
        .mockResolvedValue({ storageKey: 'active/proj/doc.pdf' }),
      deleteFile: vi.fn(),
    };

    const projectAccess = new ProjectAccessService(mockPrisma as PrismaService);
    service = new DocumentReadService(
      mockPrisma as PrismaService,
      projectAccess,
    );
    uploadService = new DocumentUploadService(
      mockPrisma as PrismaService,
      mockExtractionService as ExtractionService,
      mockBlobStore as BlobStore,
      projectAccess,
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

  describe('uploadDocument', () => {
    const mockFile: Express.Multer.File = {
      fieldname: 'file',
      originalname: 'report.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 test content'),
      size: 100,
      stream: null as any,
      destination: '',
      filename: '',
      path: '',
    };

    it('passes uploadedByEmail and uploadedByName to document.create', async () => {
      mockPrisma.project.findFirst.mockResolvedValue({ id: 'proj-1' });
      mockPrisma.project.count.mockResolvedValue(1);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        role: UserRole.ADMIN,
        email: 'uploader@test.local',
        fullName: '  Alice Uploader  ',
      });
      mockPrisma.document.create.mockResolvedValue({ id: 'doc-1' });
      mockExtractionService.extractTextFromPdfBuffer.mockResolvedValue({
        text: 'some extracted text',
        pageCount: 1,
      });

      await uploadService.uploadDocument('user-1', mockFile, 'proj-1');

      expect(mockPrisma.document.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          uploadedById: 'user-1',
          uploadedByEmail: 'uploader@test.local',
          uploadedByName: 'Alice Uploader',
        }),
      });
    });

    it('keeps the upload and marks it FAILED with a user-facing message when PDF extraction fails', async () => {
      mockPrisma.project.findFirst.mockResolvedValue({ id: 'proj-1' });
      mockPrisma.project.count.mockResolvedValue(1);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        role: UserRole.ADMIN,
        email: 'uploader@test.local',
        fullName: 'Alice',
      });
      mockPrisma.document.create.mockResolvedValue({ id: 'doc-fail-1' });
      mockExtractionService.extractTextFromPdfBuffer.mockRejectedValue(
        new Error('Corrupt PDF syntax at offset 0x42'),
      );

      await expect(
        uploadService.uploadDocument('user-1', mockFile, 'proj-1'),
      ).resolves.toEqual({ id: 'doc-fail-1', status: DocumentStatus.FAILED });

      expect(mockPrisma.document.update).toHaveBeenCalledWith({
        where: { id: 'doc-fail-1' },
        data: {
          status: DocumentStatus.FAILED,
          errorMessage: "Couldn't read text from this file.",
        },
      });
    });
  });
});
