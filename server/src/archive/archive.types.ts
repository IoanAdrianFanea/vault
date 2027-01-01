/*
Shared types and constants for project archives: the manifest.json format
stored inside each archive zip. The endpoint responses are in
dto/archive-response.dto.ts.
*/

export const ARCHIVE_MANIFEST_VERSION = 1;
export const ARCHIVE_MANIFEST_NAME = 'manifest.json';
export const ARCHIVE_FILES_DIR = 'files/';

export interface ArchiveManifestEntry {
  documentId: string;
  entryName: string | null;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  missing: boolean;
}

export interface ArchiveManifest {
  version: number;
  projectId: string;
  projectName: string;
  archivedAt: string; // ISO date string
  documents: ArchiveManifestEntry[];
}
