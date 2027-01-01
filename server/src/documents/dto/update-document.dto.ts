/*
Request body for editing a document: a new name, a new project, or both. The
service checks that the name keeps the document's extension.
*/

import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateDocumentDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/\S/, { message: "Document name can't be blank." })
  @Matches(/^[^/\\]*$/, { message: "Document name can't contain / or \\." })
  @MaxLength(255, { message: 'Document name can be at most 255 characters.' })
  originalFilename?: string;

  @IsOptional()
  @IsString()
  projectId?: string;
}
