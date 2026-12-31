/*
Document business logic: listing with filters and sorting, status counts,
and single documents with their text. Non-admins only see documents from
projects they belong to, and soft-deleted documents never appear. Uploads are
in DocumentUploadService, search in DocumentSearchService and deletion in
DocumentDeleteService.
*/


import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import {
  DocumentStatus,
  type FilterDefinition,
  type Prisma,
} from '@prisma/client';
import {
  type DocumentsSortBy,
  type ListDocumentsQueryDto,
} from './dto/list-documents-query.dto';
import { LIVE_PROJECT_WHERE } from '../projects/project-visibility';
import {
  buildCustomFilterWhereClauses,
  parseQueryCustomFilters,
} from './filter-values.util';

// Documents business logic
@Injectable()
export class DocumentsService {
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
        filterValues: {
          include: {
            filterDefinition: {
              select: { id: true, name: true, type: true },
            },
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
      projectName: document.project.name,
      originalFilename: document.originalFilename,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      uploadedAt: document.uploadedAt,
      status: document.status,
      errorMessage: document.errorMessage,
      extractedAt: document.text?.extractedAt || null,
      pageCount: document.text?.pageCount || null,
      textPreview,
      filterValues: document.filterValues.map((value) => ({
        filterDefinitionId: value.filterDefinition.id,
        name: value.filterDefinition.name,
        type: value.filterDefinition.type,
        value:
          value.valueText ??
          (value.valueNumber !== null ? String(value.valueNumber) : null) ??
          (value.valueDate ? value.valueDate.toISOString() : null),
      })),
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
      filterDefinitions?: FilterDefinition[];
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

    // Admin-configurable custom filters (Phase 3) — one AND-clause per active filter.
    const customFilters = parseQueryCustomFilters(query.customFilters);
    if (Object.keys(customFilters).length > 0 && options.filterDefinitions) {
      whereClauses.push(
        ...buildCustomFilterWhereClauses(
          options.filterDefinitions,
          customFilters,
        ),
      );
    }

    if (options.includeStatus !== false && query.status) {
      whereClauses.push({ status: query.status });
    }

    return whereClauses.length > 0 ? { AND: whereClauses } : {};
  }

  /**
   * Fetch filter definitions only when the query actually references custom filters,
   * to avoid an unnecessary query on the (very common) unfiltered case.
   */
  private async getFilterDefinitionsIfNeeded(
    query: ListDocumentsQueryDto,
  ): Promise<FilterDefinition[]> {
    if (!query.customFilters) return [];
    return this.prisma.filterDefinition.findMany();
  }

  /**
   * List all documents with optional filters/sorting
   */
  async listDocuments(userId: string, query: ListDocumentsQueryDto) {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);
    const filterDefinitions = await this.getFilterDefinitionsIfNeeded(query);
    const where = this.buildDocumentsWhere(query, {
      allowedProjectIds,
      filterDefinitions,
    });

    const orderBy = this.getDocumentsOrderBy(query.sortBy);

    const documents = await this.prisma.document.findMany({
      where,
      orderBy,
      take: 50,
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
      },
    });

    return documents.map((doc) => ({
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
    }));
  }

  async getStatusCounts(userId: string, query: ListDocumentsQueryDto) {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);
    const filterDefinitions = await this.getFilterDefinitionsIfNeeded(query);
    const where = this.buildDocumentsWhere(query, {
      includeStatus: false,
      allowedProjectIds,
      filterDefinitions,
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

  private getDocumentsOrderBy(
    sortBy?: DocumentsSortBy,
  ): Prisma.DocumentOrderByWithRelationInput[] {
    switch (sortBy) {
      case 'upload-oldest':
        return [{ uploadedAt: 'asc' }];
      case 'name-asc':
        return [{ originalFilename: 'asc' }];
      case 'name-desc':
        return [{ originalFilename: 'desc' }];
      case 'status':
        return [{ status: 'asc' }, { uploadedAt: 'desc' }];
      case 'upload-newest':
      default:
        return [{ uploadedAt: 'desc' }];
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
