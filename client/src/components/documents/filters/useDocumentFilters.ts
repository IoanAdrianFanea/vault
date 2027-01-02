/*
The documents list's state, kept in the URL so reload, Back and shared links
show the same list: project, keyword, status, sort order and page. A new
filter or sort order starts again from page 1. The project is also remembered
for the session and used when the URL names none, so the sidebar link opens
the last project. A project that is no longer available falls back to all
projects.
*/

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocumentStatus } from '../../../types';
import { projectsService, type Project } from '../../../api/projects';
import { DOCUMENT_STATUS_ORDER } from '../../ui';
import {
  ALL_PROJECTS,
  DOCUMENT_SORT_OPTIONS,
  buildFilterChips,
  countAppliedFilters,
  createEmptyFilters,
  hasActiveFilters,
  readStoredProjectId,
  writeStoredProjectId,
  type AppliedFilters,
  type DocumentSortBy,
} from './documentFilters';

const DEFAULT_SORT: DocumentSortBy = 'upload-newest';
const EMPTY_PROJECTS: Project[] = [];

type ListParam = 'project' | 'keyword' | 'status' | 'sort' | 'page';

export type DocumentFiltersState = ReturnType<typeof useDocumentFilters>;

export function useDocumentFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const projectParam = searchParams.get('project');
  const keywordParam = searchParams.get('keyword') ?? '';
  const applied = useMemo<AppliedFilters>(
    () => ({ projectId: projectParam ?? readStoredProjectId(), keyword: keywordParam }),
    [projectParam, keywordParam],
  );

  const statusParam = searchParams.get('status');
  const statusFilter = DOCUMENT_STATUS_ORDER.find((status) => status === statusParam);

  const sortParam = searchParams.get('sort');
  const sortBy =
    DOCUMENT_SORT_OPTIONS.find((option) => option.value === sortParam)?.value ?? DEFAULT_SORT;

  const pageParam = Number(searchParams.get('page'));
  const page = Number.isInteger(pageParam) && pageParam > 1 ? pageParam : 1;

  const [loadedProjects, setLoadedProjects] = useState<Project[] | null>(null);
  const projects = loadedProjects ?? EMPTY_PROJECTS;

  /**
   * Writes the changed values to the URL in one step. Empty and default values
   * are left out. Any change but the page goes back to page 1. A change that
   * leaves the URL the same adds no history entry.
   */
  const updateParams = useCallback(
    (changes: Partial<Record<ListParam, string | null>>, options: { replace?: boolean } = {}) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (!('page' in changes)) next.delete('page');
      if (next.toString() === searchParams.toString()) return;
      setSearchParams(next, { replace: options.replace });
    },
    [searchParams, setSearchParams],
  );

  const filterParams = (filters: AppliedFilters) => ({
    project: filters.projectId,
    keyword: filters.keyword.trim() || null,
  });

  // Remember the project for the session
  useEffect(() => {
    writeStoredProjectId(applied.projectId);
  }, [applied.projectId]);

  // Load projects
  useEffect(() => {
    let isActive = true;
    projectsService
      .listProjects('uploadable')
      .then((data) => {
        if (isActive) setLoadedProjects(data);
      })
      .catch((err) => console.error('Failed to fetch projects:', err));
    return () => {
      isActive = false;
    };
  }, []);

  // A project that is no longer available falls back to all projects
  useEffect(() => {
    if (!loadedProjects || applied.projectId === ALL_PROJECTS) return;
    if (!loadedProjects.some((p) => p.id === applied.projectId)) {
      updateParams({ project: ALL_PROJECTS }, { replace: true });
    }
  }, [loadedProjects, applied.projectId, updateParams]);

  const goToPage = useCallback(
    (nextPage: number, options: { replace?: boolean } = {}) => {
      updateParams({ page: nextPage > 1 ? String(nextPage) : null }, options);
    },
    [updateParams],
  );

  const handleProjectChange = (projectId: string) => {
    updateParams({ project: projectId });
  };

  const handleApplyFilters = (next: AppliedFilters) => {
    updateParams(filterParams(next));
  };

  /** Applies the phone filter sheet's filters, sort order and status together. */
  const handleApplyFilterSheet = (next: {
    filters: AppliedFilters;
    sortBy: DocumentSortBy;
    status: DocumentStatus | null;
  }) => {
    updateParams({
      ...filterParams(next.filters),
      sort: next.sortBy === DEFAULT_SORT ? null : next.sortBy,
      status: next.status,
    });
  };

  const handleClearPopoverFilters = () => {
    updateParams(filterParams(createEmptyFilters()));
  };

  const handleClearAllFilters = () => {
    updateParams({ ...filterParams(createEmptyFilters()), status: null });
  };

  const handleRemoveChip = (key: string) => {
    if (key === 'project') {
      updateParams({ project: ALL_PROJECTS });
    } else if (key === 'keyword') {
      updateParams({ keyword: null });
    } else if (key === 'status') {
      updateParams({ status: null });
    }
  };

  const handleSortChange = (next: DocumentSortBy) => {
    updateParams({ sort: next === DEFAULT_SORT ? null : next });
  };

  const handleShowFailed = () => {
    updateParams({ status: 'FAILED' });
  };

  const projectName =
    applied.projectId === ALL_PROJECTS
      ? null
      : projects.find((p) => p.id === applied.projectId)?.name ?? null;

  return {
    statusFilter,
    applied,
    sortBy,
    page,
    goToPage,
    projects,
    /** The applied filters as removable chips. */
    chips: buildFilterChips({ filters: applied, projectName, status: statusFilter }),
    /** How many of the project and keyword filters are set (status is separate). */
    appliedFilterCount: countAppliedFilters(applied),
    hasFilters: hasActiveFilters(applied, statusFilter),
    handleProjectChange,
    handleApplyFilters,
    handleApplyFilterSheet,
    handleClearPopoverFilters,
    handleClearAllFilters,
    handleRemoveChip,
    handleSortChange,
    handleShowFailed,
  };
}
