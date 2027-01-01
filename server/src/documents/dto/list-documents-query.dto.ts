/*
Query parameters for the document list and status counts: project, free-text
search, status and sort order.
*/

import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString } from 'class-validator';
import { DocumentStatus } from '@prisma/client';

export type DocumentsSortBy =
  | 'upload-newest'
  | 'upload-oldest'
  | 'name-asc'
  | 'name-desc'
  | 'status';

export class ListDocumentsQueryDto {
  @IsOptional()
  @IsString()
  projectId?: string;

  /** Free-text search across filename and extracted document text. */
  @IsOptional()
  @IsString()
  mainFilter?: string;

  @IsOptional()
  @IsEnum(DocumentStatus)
  @ApiProperty({ enum: DocumentStatus, enumName: 'DocumentStatus' })
  status?: DocumentStatus;

  @IsOptional()
  @IsIn(['upload-newest', 'upload-oldest', 'name-asc', 'name-desc', 'status'])
  sortBy?: DocumentsSortBy;
}
