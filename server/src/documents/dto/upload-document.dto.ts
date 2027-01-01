/*
Form fields sent alongside an uploaded file: the target project.
*/

import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class UploadDocumentDto {
  @IsString()
  @MinLength(1)
  projectId!: string;
}

/**
 * The whole multipart form, for the OpenAPI description only: the file itself
 * is read by DocumentUploadInterceptor, not validated as a body field.
 */
export class UploadDocumentFormDto extends UploadDocumentDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: unknown;
}
