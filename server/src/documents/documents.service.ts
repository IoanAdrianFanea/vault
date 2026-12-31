/*
Document business logic: listing with filters and sorting, status counts,
single documents and their text, search with highlighted snippets and soft
deletion into the recycle bin. Non-admins only see documents from projects
they belong to, and soft-deleted documents never appear. Uploads are in
DocumentUploadService.
*/


import { Injectable, Logger, NotFoundException, Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import { BLOB_STORE, type BlobStore } from '../storage/blob-store.interface';
import {
  DocumentStatus,
  type FilterDefinition,
  type Prisma,
} from '@prisma/client';
import {
  type DocumentsSortBy,
  type ListDocumentsQueryDto,
} from './dto/list-documents-query.dto';
import {
  LIVE_PROJECT_WHERE,
  WRITABLE_PROJECT_WHERE,
} from '../projects/project-visibility';
import { deletedDocumentKey, storageFileName } from '../storage/storage-keys';
import {
  buildCustomFilterWhereClauses,
  parseQueryCustomFilters,
} from './filter-values.util';

// Documents business logic
@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(BLOB_STORE) private readonly blobStore: BlobStore,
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

  /**
   * Search documents by filename and text content
   */
  async searchDocuments(userId: string, query: string) {
    // Return empty results for invalid queries
    if (!query || query.trim().length < 2) {
      return { results: [] };
    }

    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);

    const lowerQuery = query.toLowerCase();

    const allDocuments = await this.prisma.document.findMany({
      where: {
        deletedAt: null,
        project: LIVE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
      include: {
        text: {
          select: {
            extractedText: true,
          },
        },
        project: { select: { name: true } },
      },
      orderBy: { uploadedAt: 'desc' },
    });

    // Filter documents that contain the query in filename or text content (case-insensitive)
    const matchingDocuments = allDocuments
      .filter((doc) => {
        const filename = doc.originalFilename.toLowerCase();
        const text = doc.text?.extractedText || '';
        const lowerText = text.toLowerCase();

        return filename.includes(lowerQuery) || lowerText.includes(lowerQuery);
      })
      .slice(0, 20); // Limit to 20 results

    // Generate snippets for each result
    const results = matchingDocuments.map((doc) => {
      const filename = doc.originalFilename.toLowerCase();
      const text = doc.text?.extractedText || '';
      const lowerText = text.toLowerCase();

      // Check if query matches in filename
      const matchesFilename = filename.includes(lowerQuery);
      const matchesText = lowerText.includes(lowerQuery);

      let snippet: string;
      if (matchesText) {
        // If query found in text, create text snippet
        snippet = this.createSnippet(text, query);
      } else if (matchesFilename) {
        // If query only found in filename, create filename snippet
        snippet = this.createFilenameSnippet(doc.originalFilename, query);
      } else {
        snippet = '...';
      }

      return {
        documentId: doc.id,
        filename: doc.originalFilename,
        snippet,
        projectName: doc.project.name,
      };
    });

    return { results };
  }

  /**
   * Create a contextual snippet with highlighted match
   */
  private createSnippet(text: string, query: string): string {
    const CHARS_BEFORE = 80;
    const CHARS_AFTER = 80;

    // Normalize whitespace in text
    const normalizedText = text.replace(/\s+/g, ' ').trim();

    // Find first match (case-insensitive)
    const lowerText = normalizedText.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const matchIndex = lowerText.indexOf(lowerQuery);

    // No match found (shouldn't happen due to query, but safety check)
    if (matchIndex === -1) {
      return '...';
    }

    // Calculate snippet boundaries
    const startIndex = Math.max(0, matchIndex - CHARS_BEFORE);
    const endIndex = Math.min(
      normalizedText.length,
      matchIndex + query.length + CHARS_AFTER,
    );

    // Extract snippet
    const snippet = normalizedText.substring(startIndex, endIndex);

    // Add ellipsis if clipped
    const prefixEllipsis = startIndex > 0 ? '... ' : '';
    const suffixEllipsis = endIndex < normalizedText.length ? ' ...' : '';

    // Highlight the match with <mark> tags
    const matchStart = matchIndex - startIndex;
    const matchEnd = matchStart + query.length;
    const beforeMatch = snippet.substring(0, matchStart);
    const match = snippet.substring(matchStart, matchEnd);
    const afterMatch = snippet.substring(matchEnd);

    return `${prefixEllipsis}${beforeMatch}<mark>${match}</mark>${afterMatch}${suffixEllipsis}`;
  }

  /**
   * Create a snippet for filename matches
   */
  private createFilenameSnippet(filename: string, query: string): string {
    const lowerFilename = filename.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const matchIndex = lowerFilename.indexOf(lowerQuery);

    if (matchIndex === -1) {
      return `Filename: ${filename}`;
    }

    // Highlight the match in the filename
    const beforeMatch = filename.substring(0, matchIndex);
    const match = filename.substring(matchIndex, matchIndex + query.length);
    const afterMatch = filename.substring(matchIndex + query.length);

    return `Filename: ${beforeMatch}<mark>${match}</mark>${afterMatch}`;
  }

  /**
   * Soft delete a single document.
   *
   * Admins may delete in any project; regular users may delete documents in projects
   * they are a member of. Documents outside the caller's scope report 404, consistent
   * with how out-of-scope documents are hidden everywhere else.
   *
   * The row is kept with `deletedAt` set, a DeletionLog row is written, and the file is
   * moved into the `deleted/` holding area rather than unlinked, so it can be restored.
   */
  async deleteDocument(documentId: string, userId: string): Promise<void> {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);

    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        deletedAt: null,
        project: WRITABLE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
      include: {
        project: { select: { name: true } },
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const originalStorageKey = document.storageKey;
    const deletedStorageKey = originalStorageKey
      ? deletedDocumentKey(
          document.projectId,
          storageFileName(originalStorageKey),
        )
      : '';

    if (originalStorageKey) {
      try {
        await this.blobStore.moveFile(document.storageKey, deletedStorageKey);
      } catch (error) {
        // A missing blob must not block the audit trail — log and continue.
        this.logger.warn(
          `Could not move file for document ${documentId} to the deleted area: ${String(error)}`,
        );
      }
    }

    const deletedAt = new Date();

    await this.prisma.$transaction([
      this.prisma.document.update({
        where: { id: documentId },
        data: {
          deletedAt,
          ...(originalStorageKey && { storageKey: deletedStorageKey }),
        },
      }),
      this.prisma.deletionLog.create({
        data: {
          documentId: document.id,
          projectId: document.projectId,
          projectName: document.project.name,
          originalFilename: document.originalFilename,
          storageKey: originalStorageKey,
          actorId: userId,
          actorEmail: user.email,
          deletedAt,
        },
      }),
    ]);
  }

  /**
   * Bulk soft delete multiple documents
   */
  async bulkDeleteDocuments(
    documentIds: string[],
    userId: string,
  ): Promise<{ deleted: number; failed: string[] }> {
    const deleted: string[] = [];
    const failed: string[] = [];

    for (const documentId of documentIds) {
      try {
        await this.deleteDocument(documentId, userId);
        deleted.push(documentId);
      } catch (error) {
        failed.push(documentId);
      }
    }

    return {
      deleted: deleted.length,
      failed,
    };
  }
}
