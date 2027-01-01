/*
Responses of the document endpoints. They describe what the endpoints return
today, field for field.
*/

import { ApiProperty } from '@nestjs/swagger';
import { DocumentStatus, FilterType } from '@prisma/client';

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
}

/** A document's value for one custom filter field. */
export class DocumentFilterValueDto {
  filterDefinitionId: string;
  name: string;
  @ApiProperty({ enum: FilterType, enumName: 'FilterType' })
  type: FilterType;
  /** Text as entered, a number as text, or an ISO date. */
  value: string | null;
}

/** One document with a preview of its text and its filter values. */
export class DocumentDetailDto {
  id: string;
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
  filterValues: DocumentFilterValueDto[];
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
