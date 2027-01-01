/*
Client for the project endpoints: list, create, rename and delete projects, and
manage a project's members. The projectsService object returns the projects a
user can see or upload to.
*/


import { apiFetch, readErrorMessage } from './http';
import type { Schema } from './schema';

/** A project in a list, with its member count. */
export type AdminProject = Schema<'ProjectSummaryDto'>;
/** Every column of a project, as rename returns it. */
export type ProjectRecord = Schema<'ProjectDto'>;

export async function getProjects(): Promise<AdminProject[]> {
  const response = await apiFetch('/projects', { method: 'GET' });

  if (!response.ok) {
    throw new Error('Failed to fetch projects');
  }

  return response.json();
}

export async function renameProject(id: string, name: string): Promise<ProjectRecord> {
  const response = await apiFetch(`/projects/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to rename project'));
  }

  return response.json();
}

export async function createProject(name: string): Promise<AdminProject> {
  const response = await apiFetch('/projects', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to create project'));
  }

  return response.json();
}

export async function deleteProject(id: string): Promise<void> {
  const response = await apiFetch(`/projects/${id}`, { method: 'DELETE' });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message ?? 'Failed to delete project');
  }
}

export type ProjectMember = Schema<'ProjectMemberDto'>;

export async function getProjectMembers(projectId: string): Promise<ProjectMember[]> {
  const response = await apiFetch(`/projects/${projectId}/members`);

  if (!response.ok) throw new Error('Failed to fetch project members');
  return response.json();
}

export async function addProjectMember(projectId: string, userId: string): Promise<void> {
  const response = await apiFetch(`/projects/${projectId}/members`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, 'Failed to add member'));
  }
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  const response = await apiFetch(`/projects/${projectId}/members/${userId}`, {
    method: 'DELETE',
  });

  if (!response.ok) throw new Error('Failed to remove member');
}

export type Project = AdminProject;

export type ProjectsScope = 'all' | 'uploadable';

export const projectsService = {
  async listProjects(scope: ProjectsScope = 'all'): Promise<Project[]> {
    const params = new URLSearchParams({ scope });

    const response = await apiFetch(`/projects?${params.toString()}`, { method: 'GET' });

    if (!response.ok) {
      throw new Error('Failed to fetch projects');
    }

    return response.json();
  },
};
