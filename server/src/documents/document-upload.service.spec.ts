/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { UserRole, DocumentStatus } from '@prisma/client';
import { DocumentUploadService } from './document-upload.service';
import { ProjectAccessService } from '../projects/project-access.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { BlobStore } from '../storage/blob-store.interface';
import type { ExtractionService } from './extraction.service';

describe('DocumentUploadService', () => {
  let uploadService: DocumentUploadService;
  let mockPrisma: any;
  let mockExtractionService: any;
  let mockBlobStore: any;

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: vi.fn(),
      },
      project: {
        findFirst: vi.fn(),
        count: vi.fn(),
      },
      projectMembership: {
        findUnique: vi.fn(),
      },
      document: {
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

    uploadService = new DocumentUploadService(
      mockPrisma as PrismaService,
      mockExtractionService as ExtractionService,
      mockBlobStore as BlobStore,
      new ProjectAccessService(mockPrisma as PrismaService),
    );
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
