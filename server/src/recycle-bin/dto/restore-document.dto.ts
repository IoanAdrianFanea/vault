/*
Request body for restoring a document from the recycle bin: an optional
project to restore it into.
*/

import { IsOptional, IsString } from 'class-validator';

export class RestoreDocumentDto {
  @IsOptional()
  @IsString()
  targetProjectId?: string;
}
