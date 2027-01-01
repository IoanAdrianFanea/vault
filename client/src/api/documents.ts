/*
Client for the document endpoints: upload, a page of the list with filters and
sorting, status counts, single document and extracted text, search, rename or
move, and single or bulk delete. Also defines the document-related response
types.
*/


import { apiRequest } from './http';
import type { Schema } from './schema';

export type DocumentStatus = Schema<'DocumentStatus'>;
/** A row of the document list. */
export type DocumentListItem = Schema<'DocumentListItemDto'>;
/** One page of the document list, with the total of all matches. */
export type DocumentListPage = Schema<'DocumentListPageDto'>;
/** One document, with a text preview. */
export type DocumentDetail = Schema<'DocumentDetailDto'>;

export interface ListDocumentsFilters {
  projectId?: string;
  mainFilter?: string;
  status?: DocumentStatus;
  sortBy?: 'upload-newest' | 'upload-oldest' | 'name-asc' | 'name-desc' | 'status';
  /** List only, starting at 1. */
  page?: number;
}

export type DocumentStatusCounts = Schema<'DocumentStatusCountsDto'>;
export type UploadResponse = Schema<'UploadedDocumentDto'>;

/** Builds the query string shared by listDocuments and getStatusCounts. */
function buildListDocumentsParams(
  filters: ListDocumentsFilters | undefined,
  options: { includeStatusAndSort: boolean },
): URLSearchParams {
  const params = new URLSearchParams();
  if (!filters) return params;

  if (filters.projectId) params.set('projectId', filters.projectId);
  if (filters.mainFilter && filters.mainFilter.trim() !== '') {
    params.set('mainFilter', filters.mainFilter);
  }
  if (options.includeStatusAndSort) {
    if (filters.status) params.set('status', filters.status);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
  }

  return params;
}

// Documents API service
export const documentsService = {
  /**
   * Upload a PDF file
   */
  uploadDocument(file: File, projectId: string): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('projectId', projectId);

    return apiRequest('/documents/upload', {
      method: 'POST',
      body: formData,
      fallback: 'Upload failed',
    });
  },

  /**
   * Rename a document, move it to another project, or both
   */
  updateDocument(
    id: string,
    changes: { originalFilename?: string; projectId?: string },
  ): Promise<DocumentDetail> {
    return apiRequest(`/documents/${id}`, {
      method: 'PATCH',
      body: changes,
      fallback: "Couldn't save the document",
    });
  },

  /**
   * Get one page of the current user's documents
   */
  listDocuments(filters?: ListDocumentsFilters): Promise<DocumentListPage> {
    const params = buildListDocumentsParams(filters, { includeStatusAndSort: true });
    if (filters?.page && filters.page > 1) params.set('page', String(filters.page));

    const queryString = params.toString();
    const path = queryString ? `/documents?${queryString}` : '/documents';

    return apiRequest(path, { fallback: 'Failed to fetch documents' });
  },

  /**
   * Get document status counts
   */
  async getStatusCounts(filters?: ListDocumentsFilters): Promise<DocumentStatusCounts> {
    const params = buildListDocumentsParams(filters, { includeStatusAndSort: false });

    const queryString = params.toString();
    const path = queryString ? `/documents/status-counts?${queryString}` : '/documents/status-counts';

    const data = await apiRequest<Partial<DocumentStatusCounts>>(path, {
      fallback: 'Failed to fetch status counts',
    });
    return {
      UPLOADED: data.UPLOADED ?? 0,
      QUEUED: data.QUEUED ?? 0,
      PROCESSING: data.PROCESSING ?? 0,
      PROCESSED: data.PROCESSED ?? 0,
      FAILED: data.FAILED ?? 0,
    };
  },

  /**
   * Get a single document by ID
   */
  getDocument(id: string): Promise<DocumentDetail> {
    return apiRequest(`/documents/${id}`, { fallback: 'Failed to fetch document' });
  },

  /**
   * Get extracted text for a document
   */
  getDocumentText(id: string): Promise<DocumentText> {
    return apiRequest(`/documents/${id}/text`, {
      fallback: 'Failed to fetch document text',
    });
  },

  /**
   * Search documents by filename and text content
   */
  searchDocuments(query: string): Promise<Schema<'SearchResultsDto'>> {
    const params = new URLSearchParams({ q: query });
    return apiRequest(`/documents/search?${params}`, { fallback: 'Search failed' });
  },

  /**
   * Delete a single document
   */
  deleteDocument(id: string): Promise<Schema<'SuccessDto'>> {
    return apiRequest(`/documents/${id}`, {
      method: 'DELETE',
      fallback: 'Failed to delete document',
    });
  },

  /**
   * Bulk delete multiple documents
   */
  bulkDeleteDocuments(documentIds: string[]): Promise<Schema<'BulkDeleteResultDto'>> {
    return apiRequest('/documents/bulk-delete', {
      method: 'POST',
      body: { documentIds },
      fallback: 'Failed to delete documents',
    });
  },
};

export type SearchResult = Schema<'SearchResultDto'>;
export type DocumentText = Schema<'DocumentTextDto'>;
