/*
Responses of the document endpoints. They describe what the endpoints return
today, field for field.
*/

import { ApiProperty } from '@nestjs/swagger';
import { DocumentStatus } from '@prisma/client';

/** A row of the document list. */
export class DocumentListItemDto {
  id: string;
  projectId: string;
  projectName: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
  @ApiProperty({ enum: DocumentStatus, enumName: 'DocumentStatus' })
  status: DocumentStatus;
  errorMessage: string | null;
  uploadedByEmail: string | null;
  /**
   * Only when the list is filtered by a keyword: the text around the first
   * match, or the file name, with the match wrapped in <mark> tags.
   */
  snippet?: string;
}

/** One page of the document list. */
export class DocumentListPageDto {
  items: DocumentListItemDto[];
  /** How many documents match the filters, across all pages. */
  total: number;
  page: number;
  pageSize: number;
}

/** One document with a preview of its text. */
export class DocumentDetailDto {
  id: string;
  projectId: string;
  projectName: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
  @ApiProperty({ enum: DocumentStatus, enumName: 'DocumentStatus' })
  status: DocumentStatus;
  errorMessage: string | null;
  extractedAt: Date | null;
  pageCount: number | null;
  /** The first 150 characters of the extracted text. */
  textPreview: string | null;
}

/** How many documents are in each status. */
export class DocumentStatusCountsDto {
  UPLOADED: number;
  QUEUED: number;
  PROCESSING: number;
  PROCESSED: number;
  FAILED: number;
}

export class DocumentTextDto {
  documentId: string;
  extractedText: string;
  extractedAt: Date;
}

export class UploadedDocumentDto {
  id: string;
  @ApiProperty({ enum: DocumentStatus, enumName: 'DocumentStatus' })
  status: DocumentStatus;
}

export class BulkDeleteResultDto {
  deleted: number;
  /** Ids of the documents that could not be deleted. */
  failed: string[];
}

export class SearchResultDto {
  documentId: string;
  filename: string;
  /** Text around the first match, with the match wrapped in <mark> tags. */
  snippet: string;
  projectName: string;
}

export class SearchResultsDto {
  results: SearchResultDto[];
}
