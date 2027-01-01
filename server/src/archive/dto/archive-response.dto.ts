/*
Responses of the archive endpoints. They describe what the endpoints return
today, field for field.
*/

import { ApiProperty } from '@nestjs/swagger';
import { ArchiveOperation } from '@prisma/client';

/** A document whose file was missing when the archive was written or read. */
export class MissingArchiveDocumentDto {
  id: string;
  originalFilename: string;
}

/** An archived project in the archive list. */
export class ArchivedProjectDto {
  id: string;
  name: string;
  archivedAt: Date;
  archivedByEmail: string | null;
  archivedByName: string | null;
  archiveSizeBytes: number;
  documentCount: number;
  memberCount: number;
  /** An archive operation still running on the project, if any. */
  @ApiProperty({
    enum: ArchiveOperation,
    enumName: 'ArchiveOperation',
    nullable: true,
  })
  operation: ArchiveOperation | null;
}

export class ArchiveProjectResultDto {
  id: string;
  name: string;
  archivedAt: Date;
  archiveSizeBytes: number;
  documentCount: number;
  missingDocuments: MissingArchiveDocumentDto[];
}

export class UnarchiveProjectResultDto {
  id: string;
  restoredDocuments: number;
  missingDocuments: MissingArchiveDocumentDto[];
}
