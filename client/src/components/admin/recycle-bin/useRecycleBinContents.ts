/*
What the recycle bin holds: deleted documents and projects, the projects a
document can be restored into, which tab is shown, and the deleted project
that is open with its documents.
*/

import { useCallback, useState } from 'react';
import { getProjects, type AdminProject } from '../../../api/projects';
import {
  getDeletedDocuments,
  getDeletedProjectDocuments,
  getDeletedProjects,
  type DeletedDocument,
  type DeletedProject,
} from '../../../api/recycleBin';
import { useApiData } from '../../../hooks/useApiData';
import type { PageAlert } from '../../../hooks/usePageAlert';

export type RecycleBinContents = ReturnType<typeof useRecycleBinContents>;

interface Contents {
  documents: DeletedDocument[];
  deletedProjects: DeletedProject[];
  /** Projects a document can be restored into. */
  activeProjects: AdminProject[];
}

const EMPTY_BIN: Contents = { documents: [], deletedProjects: [], activeProjects: [] };

async function loadRecycleBin(): Promise<Contents> {
  const [documents, deletedProjects, activeProjects] = await Promise.all([
    getDeletedDocuments(),
    getDeletedProjects(),
    getProjects(),
  ]);
  return { documents, deletedProjects, activeProjects };
}

export function useRecycleBinContents(pageAlert: PageAlert) {
  const { data, isLoading, error, reload } = useApiData(
    loadRecycleBin,
    EMPTY_BIN,
    'Failed to load the recycle bin. Please try refreshing.',
  );
  const [tab, setTab] = useState<'documents' | 'projects'>('documents');
  const [openedProject, setOpenedProject] = useState<DeletedProject | null>(null);
  const [projectDocuments, setProjectDocuments] = useState<DeletedDocument[]>([]);
  const [isLoadingProjectDocuments, setIsLoadingProjectDocuments] = useState(false);
  const { show: showAlert } = pageAlert;

  const loadProjectDocuments = useCallback(
    async (projectId: string) => {
      setIsLoadingProjectDocuments(true);
      try {
        setProjectDocuments(await getDeletedProjectDocuments(projectId));
      } catch (err) {
        showAlert({
          tone: 'error',
          message: err instanceof Error ? err.message : 'Failed to load project documents.',
        });
      } finally {
        setIsLoadingProjectDocuments(false);
      }
    },
    [showAlert],
  );

  const closeProject = () => {
    setOpenedProject(null);
    setProjectDocuments([]);
  };

  return {
    ...data,
    isLoading,
    error,
    isBinEmpty:
      !isLoading && !error && data.documents.length === 0 && data.deletedProjects.length === 0,
    tab,
    setTab,
    openedProject,
    projectDocuments,
    isLoadingProjectDocuments,
    openProject: (project: DeletedProject) => {
      setOpenedProject(project);
      loadProjectDocuments(project.id);
    },
    closeProject,
    refresh: () => {
      reload();
      if (openedProject) loadProjectDocuments(openedProject.id);
    },
    /** Reloads the lists; closes the opened project if it was just removed. */
    reloadAfterAction: (removedProjectId?: string) => {
      reload();
      if (!openedProject) return;
      if (removedProjectId && openedProject.id === removedProjectId) {
        closeProject();
      } else {
        loadProjectDocuments(openedProject.id);
      }
    },
  };
}
