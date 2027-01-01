/*
Client for the admin recycle bin endpoints: list deleted documents and projects,
restore them or delete them permanently.
*/


import { apiRequest } from './http';
import type { Schema } from './schema';

export type DeletedDocument = Schema<'DeletedDocumentDto'>;
export type DeletedProject = Schema<'DeletedProjectDto'>;

export function getDeletedDocuments(): Promise<DeletedDocument[]> {
  return apiRequest('/recycle-bin', { fallback: 'Failed to load the recycle bin' });
}

export function getDeletedProjects(): Promise<DeletedProject[]> {
  return apiRequest('/recycle-bin/projects', {
    fallback: 'Failed to load deleted projects',
  });
}

export function getDeletedProjectDocuments(projectId: string): Promise<DeletedDocument[]> {
  return apiRequest(
    `/recycle-bin/projects/${encodeURIComponent(projectId)}/documents`,
    { fallback: 'Failed to load the project documents' },
  );
}

export async function restoreProject(id: string): Promise<void> {
  await apiRequest(`/recycle-bin/projects/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
    fallback: 'Failed to restore project',
  });
}

export async function permanentlyDeleteProject(id: string): Promise<void> {
  await apiRequest(`/recycle-bin/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    fallback: 'Failed to permanently delete project',
  });
}

export async function restoreDocument(id: string, targetProjectId?: string): Promise<void> {
  await apiRequest(`/recycle-bin/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
    body: targetProjectId ? { targetProjectId } : {},
    fallback: 'Failed to restore document',
  });
}

export async function permanentlyDeleteDocument(id: string): Promise<void> {
  await apiRequest(`/recycle-bin/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    fallback: 'Failed to permanently delete document',
  });
}
