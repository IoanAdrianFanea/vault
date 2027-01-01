/*
Query parameters for the document list and status counts: project, free-text
search, status, sort order and page. Status counts ignore the sort order and
page.
*/

import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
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

  /** Page number, starting at 1. Each page holds 50 documents. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
