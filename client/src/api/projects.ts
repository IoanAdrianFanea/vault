/*
Client for the project endpoints: list, create, rename and delete projects, and
manage a project's members. The projectsService object returns the projects a
user can see or upload to.
*/


import { apiRequest } from './http';
import type { Schema } from './schema';

/** A project with its member count. */
export type AdminProject = Schema<'ProjectSummaryDto'>;

export function getProjects(): Promise<AdminProject[]> {
  return apiRequest('/projects', { fallback: 'Failed to fetch projects' });
}

export function renameProject(id: string, name: string): Promise<AdminProject> {
  return apiRequest(`/projects/${id}`, {
    method: 'PATCH',
    body: { name },
    fallback: 'Failed to rename project',
  });
}

export function createProject(name: string): Promise<AdminProject> {
  return apiRequest('/projects', {
    method: 'POST',
    body: { name },
    fallback: 'Failed to create project',
  });
}

export async function deleteProject(id: string): Promise<void> {
  await apiRequest(`/projects/${id}`, {
    method: 'DELETE',
    fallback: 'Failed to delete project',
  });
}

export type ProjectMember = Schema<'ProjectMemberDto'>;

export function getProjectMembers(projectId: string): Promise<ProjectMember[]> {
  return apiRequest(`/projects/${projectId}/members`, {
    fallback: 'Failed to fetch project members',
  });
}

export async function addProjectMember(projectId: string, userId: string): Promise<void> {
  await apiRequest(`/projects/${projectId}/members`, {
    method: 'POST',
    body: { userId },
    fallback: 'Failed to add member',
  });
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  await apiRequest(`/projects/${projectId}/members/${userId}`, {
    method: 'DELETE',
    fallback: 'Failed to remove member',
  });
}

export type Project = AdminProject;

export type ProjectsScope = 'all' | 'uploadable';

export const projectsService = {
  listProjects(scope: ProjectsScope = 'all'): Promise<Project[]> {
    const params = new URLSearchParams({ scope });
    return apiRequest(`/projects?${params.toString()}`, {
      fallback: 'Failed to fetch projects',
    });
  },
};
