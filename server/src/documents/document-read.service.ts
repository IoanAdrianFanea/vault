/*
Reading documents: listing with filters and sorting, status counts, and
single documents with their text. Non-admins only see documents from
projects they belong to, and soft-deleted documents never appear. Uploads are
in DocumentUploadService, search in DocumentSearchService and deletion in
DocumentDeleteService.
*/

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import { DocumentStatus, type Prisma } from '@prisma/client';
import {
  type DocumentsSortBy,
  type ListDocumentsQueryDto,
} from './dto/list-documents-query.dto';
import { LIVE_PROJECT_WHERE } from '../projects/project-visibility';
import { buildSearchSnippet } from './search-snippet';

export const DOCUMENTS_PAGE_SIZE = 50;

@Injectable()
export class DocumentReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  /**
   * Get a single document by ID
   */
  async getDocument(documentId: string, userId: string) {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);

    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        deletedAt: null,
        project: LIVE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
      include: {
        project: { select: { name: true } },
        text: {
          select: {
            extractedAt: true,
            extractedText: true,
            pageCount: true,
          },
        },
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    // Create a preview of the extracted text (first 150 characters)
    const textPreview = document.text?.extractedText
      ? document.text.extractedText.substring(0, 150) +
        (document.text.extractedText.length > 150 ? '...' : '')
      : null;

    return {
      id: document.id,
      projectId: document.projectId,
      projectName: document.project.name,
      originalFilename: document.originalFilename,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      uploadedAt: document.uploadedAt,
      status: document.status,
      errorMessage: document.errorMessage,
      extractedAt: document.text?.extractedAt ?? null,
      pageCount: document.text?.pageCount ?? null,
      textPreview,
    };
  }

  /**
   * Build document filters for list and counts
   */
  private buildDocumentsWhere(
    query: ListDocumentsQueryDto,
    options: {
      includeStatus?: boolean;
      allowedProjectIds?: string[] | null;
    } = {},
  ): Prisma.DocumentWhereInput {
    const whereClauses: Prisma.DocumentWhereInput[] = [];

    // Soft-deleted documents are never visible through any read path.
    whereClauses.push({ deletedAt: null });
    whereClauses.push({ project: LIVE_PROJECT_WHERE });

    if (
      options.allowedProjectIds !== undefined &&
      options.allowedProjectIds !== null
    ) {
      whereClauses.push({ projectId: { in: options.allowedProjectIds } });
    }

    if (query.projectId) {
      whereClauses.push({ projectId: query.projectId });
    }

    const mainFilterTerm = query.mainFilter?.trim();
    if (mainFilterTerm) {
      whereClauses.push({
        OR: [
          {
            originalFilename: {
              contains: mainFilterTerm,
            },
          },
          {
            text: {
              is: {
                extractedText: {
                  contains: mainFilterTerm,
                },
              },
            },
          },
        ],
      });
    }

    if (options.includeStatus !== false && query.status) {
      whereClauses.push({ status: query.status });
    }

    return whereClauses.length > 0 ? { AND: whereClauses } : {};
  }

  /**
   * One page of documents with optional filters/sorting, and how many match
   */
  async listDocuments(userId: string, query: ListDocumentsQueryDto) {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);
    const where = this.buildDocumentsWhere(query, { allowedProjectIds });

    const orderBy = this.getDocumentsOrderBy(query.sortBy);
    const page = query.page ?? 1;
    // With a keyword, each row also gets a snippet of where the keyword matched.
    const keyword = query.mainFilter?.trim() || null;

    const [total, documents] = await this.prisma.$transaction([
      this.prisma.document.count({ where }),
      this.prisma.document.findMany({
        where,
        orderBy,
        skip: (page - 1) * DOCUMENTS_PAGE_SIZE,
        take: DOCUMENTS_PAGE_SIZE,
        select: {
          id: true,
          projectId: true,
          originalFilename: true,
          mimeType: true,
          sizeBytes: true,
          uploadedAt: true,
          status: true,
          errorMessage: true,
          uploadedByEmail: true,
          uploadedBy: {
            select: {
              email: true,
            },
          },
          project: {
            select: {
              name: true,
            },
          },
          text: keyword ? { select: { extractedText: true } } : false,
        },
      }),
    ]);

    const items = documents.map((doc) => ({
      id: doc.id,
      projectId: doc.projectId,
      projectName: doc.project.name,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      uploadedAt: doc.uploadedAt,
      status: doc.status,
      errorMessage: doc.errorMessage,
      uploadedByEmail: doc.uploadedBy?.email ?? doc.uploadedByEmail ?? null,
      ...(keyword && {
        snippet: buildSearchSnippet(
          doc.originalFilename,
          doc.text?.extractedText,
          keyword,
        ),
      }),
    }));
    return { items, total, page, pageSize: DOCUMENTS_PAGE_SIZE };
  }

  async getStatusCounts(userId: string, query: ListDocumentsQueryDto) {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);
    const where = this.buildDocumentsWhere(query, {
      includeStatus: false,
      allowedProjectIds,
    });

    const rows = await this.prisma.document.groupBy({
      by: ['status'],
      where,
      _count: { status: true },
    });

    const counts = {
      UPLOADED: 0,
      QUEUED: 0,
      PROCESSING: 0,
      PROCESSED: 0,
      FAILED: 0,
    } as Record<DocumentStatus, number>;

    for (const row of rows) {
      counts[row.status] = row._count.status;
    }

    return counts;
  }

  /**
   * The id comes last in every order, so documents with the same name, date
   * or status keep one fixed order and none repeats or goes missing between
   * pages.
   */
  private getDocumentsOrderBy(
    sortBy?: DocumentsSortBy,
  ): Prisma.DocumentOrderByWithRelationInput[] {
    switch (sortBy) {
      case 'upload-oldest':
        return [{ uploadedAt: 'asc' }, { id: 'asc' }];
      case 'name-asc':
        return [{ originalFilename: 'asc' }, { id: 'asc' }];
      case 'name-desc':
        return [{ originalFilename: 'desc' }, { id: 'desc' }];
      case 'status':
        return [{ status: 'asc' }, { uploadedAt: 'desc' }, { id: 'desc' }];
      case 'upload-newest':
      default:
        return [{ uploadedAt: 'desc' }, { id: 'desc' }];
    }
  }

  /**
   * Get extracted text for a document
   */
  async getDocumentText(documentId: string, userId: string) {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);

    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        deletedAt: null,
        project: LIVE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
      include: {
        text: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    if (!document.text) {
      throw new NotFoundException('No extracted text available');
    }

    return {
      documentId: document.id,
      extractedText: document.text.extractedText,
      extractedAt: document.text.extractedAt,
    };
  }
}
