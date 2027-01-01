/*
Client for the admin archive endpoints: list archived projects, archive and
restore a project, delete an archive and download its zip. Downloads are handed
to the shared save helper.
*/


import { saveFile, type SaveResult, type SaveTarget } from '../utils/saveFile';
import { apiDownload, apiRequest } from './http';
import type { Schema } from './schema';

export type ArchiveOperation = Schema<'ArchiveOperation'>;
export type MissingArchiveDocument = Schema<'MissingArchiveDocumentDto'>;
export type ArchivedProject = Schema<'ArchivedProjectDto'>;
export type ArchiveProjectResult = Schema<'ArchiveProjectResultDto'>;
export type UnarchiveProjectResult = Schema<'UnarchiveProjectResultDto'>;

export function getArchivedProjects(): Promise<ArchivedProject[]> {
  return apiRequest('/archive', { fallback: 'Failed to fetch archived projects' });
}

export function archiveProject(id: string): Promise<ArchiveProjectResult> {
  return apiRequest(`/archive/${encodeURIComponent(id)}`, {
    method: 'POST',
    fallback: 'Failed to archive project',
  });
}

export function unarchiveProject(id: string): Promise<UnarchiveProjectResult> {
  return apiRequest(`/archive/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
    fallback: 'Failed to unarchive project',
  });
}

export async function downloadProjectArchive(
  id: string,
  fallbackName: string,
  options: { target?: Promise<SaveTarget> } = {},
): Promise<SaveResult> {
  const { blob, filename } = await apiDownload(
    `/archive/${encodeURIComponent(id)}/download`,
    {
      fallback: 'Failed to download project archive',
      fallbackName: `${fallbackName}-archive.zip`,
    },
  );
  return saveFile(blob, filename, { target: options.target });
}

export async function deleteArchivedProject(id: string): Promise<void> {
  await apiRequest(`/archive/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    fallback: 'Failed to delete archived project',
  });
}
