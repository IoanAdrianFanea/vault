/*
Client for the document endpoints: upload, list with filters and sorting, status
counts, single document and extracted text, search and single or bulk delete.
Also defines the document-related response types.
*/


import { apiFetch } from './http';
import type { Schema } from './schema';

export type DocumentStatus = Schema<'DocumentStatus'>;
export type DocumentFilterValue = Schema<'DocumentFilterValueDto'>;
/** A row of the document list. */
export type DocumentListItem = Schema<'DocumentListItemDto'>;
/** One document, with a text preview and its filter values. */
export type DocumentDetail = Schema<'DocumentDetailDto'>;

/** Raw value(s) submitted for one custom filter in a document list/search query. */
export interface CustomFilterQueryValue {
  value?: string;
  from?: string;
  to?: string;
}

export interface ListDocumentsFilters {
  projectId?: string;
  mainFilter?: string;
  /** Keyed by FilterDefinition id — see filters.ts. */
  customFilters?: Record<string, CustomFilterQueryValue>;
  status?: DocumentStatus;
  sortBy?: 'upload-newest' | 'upload-oldest' | 'name-asc' | 'name-desc' | 'status';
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
  if (filters.customFilters && Object.keys(filters.customFilters).length > 0) {
    params.set('customFilters', JSON.stringify(filters.customFilters));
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
  async uploadDocument(
    file: File,
    projectId: string,
    filterValues?: Record<string, string>,
  ): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('projectId', projectId);
    if (filterValues && Object.keys(filterValues).length > 0) {
      formData.append('filterValues', JSON.stringify(filterValues));
    }

    const response = await apiFetch('/documents/upload', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      if (response.status === 400) {
        const error = await response.json().catch(() => ({ message: 'Invalid file' }));
        throw new Error(error.message || 'Invalid file');
      }
      const error = await response.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(error.message || 'Upload failed');
    }

    return response.json();
  },

  /**
   * Get all documents for current user
   */
  async listDocuments(filters?: ListDocumentsFilters): Promise<DocumentListItem[]> {
    const params = buildListDocumentsParams(filters, { includeStatusAndSort: true });

    const queryString = params.toString();
    const path = queryString ? `/documents?${queryString}` : '/documents';

    const response = await apiFetch(path, { method: 'GET' });

    if (!response.ok) {
      throw new Error('Failed to fetch documents');
    }

    return response.json();
  },

  /**
   * Get document status counts
   */
  async getStatusCounts(filters?: ListDocumentsFilters): Promise<DocumentStatusCounts> {
    const params = buildListDocumentsParams(filters, { includeStatusAndSort: false });

    const queryString = params.toString();
    const path = queryString ? `/documents/status-counts?${queryString}` : '/documents/status-counts';

    const response = await apiFetch(path, { method: 'GET' });

    if (!response.ok) {
      throw new Error('Failed to fetch status counts');
    }

    const data = (await response.json()) as Partial<DocumentStatusCounts>;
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
  async getDocument(id: string): Promise<DocumentDetail> {
    const response = await apiFetch(`/documents/${id}`, { method: 'GET' });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Document not found');
      }
      throw new Error('Failed to fetch document');
    }

    return response.json();
  },

  /**
   * Get extracted text for a document
   */
  async getDocumentText(id: string): Promise<DocumentText> {
    const response = await apiFetch(`/documents/${id}/text`, { method: 'GET' });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Extracted text not found');
      }
      throw new Error('Failed to fetch document text');
    }

    return response.json();
  },

  /**
   * Search documents by filename and text content
   */
  async searchDocuments(query: string): Promise<Schema<'SearchResultsDto'>> {
    const params = new URLSearchParams({ q: query });
    const response = await apiFetch(`/documents/search?${params}`, { method: 'GET' });

    if (!response.ok) {
      if (response.status === 400) {
        const error = await response.json().catch(() => ({ message: 'Invalid search query' }));
        throw new Error(error.message || 'Invalid search query');
      }
      throw new Error('Search failed');
    }

    return response.json();
  },

  /**
   * Delete a single document
   */
  async deleteDocument(id: string): Promise<Schema<'SuccessDto'>> {
    const response = await apiFetch(`/documents/${id}`, { method: 'DELETE' });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Document not found');
      }
      throw new Error('Failed to delete document');
    }

    return response.json();
  },

  /**
   * Bulk delete multiple documents
   */
  async bulkDeleteDocuments(documentIds: string[]): Promise<Schema<'BulkDeleteResultDto'>> {
    const response = await apiFetch('/documents/bulk-delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ documentIds }),
    });

    if (!response.ok) {
      throw new Error('Failed to delete documents');
    }

    return response.json();
  },
};

export type SearchResult = Schema<'SearchResultDto'>;
export type DocumentText = Schema<'DocumentTextDto'>;
