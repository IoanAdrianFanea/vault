/*
The admin projects list: loads every project, filters them by name, and keeps
the list up to date after a create, rename, archive, delete or member change.
*/

import { useState } from 'react';
import { getProjects, type AdminProject } from '../../../api/projects';
import { useApiData } from '../../../hooks/useApiData';

export type ProjectsList = ReturnType<typeof useProjectsList>;

const NO_PROJECTS: AdminProject[] = [];

export function useProjectsList() {
  const {
    data: projects,
    setData: setProjects,
    isLoading,
    error,
    reload,
  } = useApiData(getProjects, NO_PROJECTS, 'Failed to load projects');
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const visibleProjects = projects.filter((p) => p.name.toLowerCase().includes(query));

  return {
    projects,
    visibleProjects,
    isLoading,
    error,
    reload,
    search,
    setSearch,
    addProject: (project: AdminProject) => setProjects((prev) => [...prev, project]),
    renameProject: (id: string, name: string) =>
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p))),
    /** Takes a deleted or archived project off the list. */
    removeProject: (id: string) => setProjects((prev) => prev.filter((p) => p.id !== id)),
    addMembers: (id: string, addedCount: number) =>
      setProjects((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, _count: { memberships: p._count.memberships + addedCount } }
            : p,
        ),
      ),
  };
}
