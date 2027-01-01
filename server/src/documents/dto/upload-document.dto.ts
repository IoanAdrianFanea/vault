/*
Form fields sent alongside an uploaded file: the target project and optional
custom filter values.
*/

import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UploadDocumentDto {
  @IsString()
  @MinLength(1)
  projectId!: string;

  /**
   * JSON-encoded map of `{ [filterDefinitionId]: "raw string value" }` for the
   * custom filter fields (Phase 3). Sent as a form field alongside the file since
   * uploads are multipart/form-data.
   */
  @IsOptional()
  @IsString()
  filterValues?: string;
}

/**
 * The whole multipart form, for the OpenAPI description only: the file itself
 * is read by DocumentUploadInterceptor, not validated as a body field.
 */
export class UploadDocumentFormDto extends UploadDocumentDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: unknown;
}
