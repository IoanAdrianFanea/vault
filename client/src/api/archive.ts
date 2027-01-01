/*
Client for the admin archive endpoints: list archived projects, archive and
restore a project, delete an archive and download its zip. Downloads are handed
to the shared save helper.
*/


import { getFilenameFromContentDisposition } from '../utils/contentDisposition';
import { saveFile, type SaveResult, type SaveTarget } from '../utils/saveFile';
import { apiFetch, readErrorMessage } from './http';
import type { Schema } from './schema';

export type ArchiveOperation = Schema<'ArchiveOperation'>;
export type MissingArchiveDocument = Schema<'MissingArchiveDocumentDto'>;
export type ArchivedProject = Schema<'ArchivedProjectDto'>;
export type ArchiveProjectResult = Schema<'ArchiveProjectResultDto'>;
export type UnarchiveProjectResult = Schema<'UnarchiveProjectResultDto'>;

export async function getArchivedProjects(): Promise<ArchivedProject[]> {
  const response = await apiFetch('/archive');

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to fetch archived projects'));
  }

  return response.json();
}

export async function archiveProject(id: string): Promise<ArchiveProjectResult> {
  const response = await apiFetch(`/archive/${encodeURIComponent(id)}`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to archive project'));
  }

  return response.json();
}

export async function unarchiveProject(id: string): Promise<UnarchiveProjectResult> {
  const response = await apiFetch(`/archive/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to unarchive project'));
  }

  return response.json();
}

export async function downloadProjectArchive(
  id: string,
  fallbackName: string,
  options: { target?: Promise<SaveTarget> } = {},
): Promise<SaveResult> {
  const response = await apiFetch(`/archive/${encodeURIComponent(id)}/download`, {
    method: 'GET',
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to download project archive'));
  }

  const contentDisposition = response.headers.get('Content-Disposition');
  const filename = getFilenameFromContentDisposition(
    contentDisposition,
    `${fallbackName}-archive.zip`,
  );

  const blob = await response.blob();
  return saveFile(blob, filename, { target: options.target });
}

export async function deleteArchivedProject(id: string): Promise<void> {
  const response = await apiFetch(`/archive/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to delete archived project'));
  }
}
