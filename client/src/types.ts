/*
Shared front-end types for documents, used by the document list and
preview window. The document shape here is the view model the UI
renders, which differs from the raw API type.
*/


import type { DocumentStatus } from './api/documents';

// API types, re-exported for the UI code that imports them from here.
export type { DocumentStatus } from './api/documents';

export interface Document {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: string;
  status: DocumentStatus;
  uploadDate: string;
  uploadedBy?: string;
  errorMessage?: string;
  pageCount?: number;
  extractedText?: string;
  projectId?: string;
  projectName?: string;
  sizeBytes?: number;
  uploadedAt?: string;
  /** Where the keyword filter matched, with the match in <mark> tags. */
  snippet?: string;
}

