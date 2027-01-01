/*
The documents list's filters: the applied filters (the project is remembered
for the session), the sort order, the status filter kept in the URL, and the
projects to choose from. A remembered project that is no longer available
falls back to all projects.
*/

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocumentStatus } from '../../types';
import { projectsService, type Project } from '../../api/projects';
import { DOCUMENT_STATUS_ORDER } from '../ui';
import {
  ALL_PROJECTS,
  createEmptyFilters,
  readStoredProjectId,
  writeStoredProjectId,
  type AppliedFilters,
  type DocumentSortBy,
} from './documentFilters';

export function useDocumentFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const statusFilter = useMemo(() => {
    const statusParam = searchParams.get('status');
    return DOCUMENT_STATUS_ORDER.find((status) => status === statusParam);
  }, [searchParams]);

  const [applied, setApplied] = useState<AppliedFilters>(() =>
    createEmptyFilters(readStoredProjectId()),
  );
  const [sortBy, setSortBy] = useState<DocumentSortBy>('upload-newest');

  const [projects, setProjects] = useState<Project[]>([]);

  // Persist project in sessionStorage
  useEffect(() => {
    writeStoredProjectId(applied.projectId);
  }, [applied.projectId]);

  // Load projects
  useEffect(() => {
    let isActive = true;
    projectsService
      .listProjects('uploadable')
      .then((data) => {
        if (!isActive) return;
        setProjects(data);
        setApplied((prev) =>
          prev.projectId !== ALL_PROJECTS && !data.some((p) => p.id === prev.projectId)
            ? { ...prev, projectId: ALL_PROJECTS }
            : prev,
        );
      })
      .catch((err) => console.error('Failed to fetch projects:', err));
    return () => {
      isActive = false;
    };
  }, []);

  const setStatusParam = (status: DocumentStatus | null) => {
    const nextParams = new URLSearchParams(searchParams);
    if (status) {
      nextParams.set('status', status);
    } else {
      nextParams.delete('status');
    }
    setSearchParams(nextParams);
  };

  const handleProjectChange = (projectId: string) => {
    setApplied((prev) => ({ ...prev, projectId }));
  };

  const handleApplyFilters = (next: AppliedFilters) => {
    setApplied(next);
  };

  const handleClearPopoverFilters = () => {
    setApplied(createEmptyFilters());
  };

  const handleClearAllFilters = () => {
    setApplied(createEmptyFilters());
    setStatusParam(null);
  };

  const handleRemoveChip = (key: string) => {
    if (key === 'project') {
      setApplied((prev) => ({ ...prev, projectId: ALL_PROJECTS }));
    } else if (key === 'keyword') {
      setApplied((prev) => ({ ...prev, keyword: '' }));
    } else if (key === 'status') {
      setStatusParam(null);
    } else if (key.startsWith('custom:')) {
      const defId = key.slice(7);
      setApplied((prev) => {
        const nextCustom = { ...prev.customFilters };
        delete nextCustom[defId];
        return { ...prev, customFilters: nextCustom };
      });
    }
  };

  const handleSortChange = (next: DocumentSortBy) => {
    setSortBy(next);
  };

  const handleShowFailed = () => {
    setStatusParam('FAILED');
  };

  return {
    statusFilter,
    applied,
    setApplied,
    sortBy,
    setSortBy,
    projects,
    setStatusParam,
    handleProjectChange,
    handleApplyFilters,
    handleClearPopoverFilters,
    handleClearAllFilters,
    handleRemoveChip,
    handleSortChange,
    handleShowFailed,
  };
}
