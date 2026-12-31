/*
Request body for deleting several documents at once: a non-empty list of
document IDs.
*/

import { ArrayMinSize, IsString } from 'class-validator';

export class BulkDeleteDocumentsDto {
  @ArrayMinSize(1, { message: 'documentIds must be a non-empty array' })
  @IsString({ each: true })
  documentIds!: string[];
}
