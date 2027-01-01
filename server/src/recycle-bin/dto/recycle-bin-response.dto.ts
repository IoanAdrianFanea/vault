/*
Responses of the recycle bin endpoints. They describe what the endpoints
return today, field for field.
*/

export class DeletedDocumentDto {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  projectId: string;
  projectName: string;
  deletedAt: Date;
  deletedByEmail: string | null;
  deletedByName: string | null;
  /** Days left before the nightly purge deletes it permanently. */
  daysRemaining: number;
  retentionDays: number;
  restorable: boolean;
  /** True when its project was deleted, so the admin must pick another one. */
  requiresProjectChoice: boolean;
  /** True when it was deleted together with its project. */
  projectDeleted: boolean;
}

export class DeletedProjectDto {
  id: string;
  name: string;
  deletedAt: Date;
  deletedByEmail: string | null;
  deletedByName: string | null;
  documentCount: number;
  daysRemaining: number;
  retentionDays: number;
  isArchived: boolean;
}

export class RestoreProjectResultDto {
  id: string;
  restoredDocuments: number;
  /** Where the project went back to: the active projects or the archive. */
  restoredTo: 'ACTIVE' | 'ARCHIVE';
}
