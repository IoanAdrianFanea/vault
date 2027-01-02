/*
The archived projects list: loads every archived project and filters them by
name.
*/

import { useState } from 'react';
import { getArchivedProjects, type ArchivedProject } from '../../../api/archive';
import { useApiData } from '../../../hooks/useApiData';

export type ArchivedProjects = ReturnType<typeof useArchivedProjects>;

const NO_PROJECTS: ArchivedProject[] = [];

export function useArchivedProjects() {
  const {
    data: projects,
    setData: setProjects,
    isLoading,
    error,
  } = useApiData(getArchivedProjects, NO_PROJECTS, 'Failed to fetch archived projects');
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const visibleProjects = projects.filter((p) => p.name.toLowerCase().includes(query));

  return {
    projects,
    visibleProjects,
    isLoading,
    error,
    search,
    setSearch,
    /** Takes a restored or deleted project off the list. */
    removeProject: (id: string) => setProjects((prev) => prev.filter((p) => p.id !== id)),
  };
}
