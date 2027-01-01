/*
Filter and sort state logic for the documents page: applied-filter types,
normalising and counting filters, building the removable filter chips and
converting state into an API query. Also remembers the selected project for the
browser session.
*/


import type {
  DocumentStatus,
  DocumentStatusCounts,
  ListDocumentsFilters,
} from '../../api/documents';
import type { DropdownOption } from '../ui';
import { documentStatusStyles } from '../ui';

export const ALL_PROJECTS = 'all';
export const PROJECT_STORAGE_KEY = 'documents:selectedProject';
// Matches the server's take: 50 in DocumentsService.listDocuments.
export const DOCUMENT_LIST_LIMIT = 50;

export type DocumentSortBy = NonNullable<ListDocumentsFilters['sortBy']>;

export interface AppliedFilters {
  projectId: string;
  keyword: string;
}

export interface FilterChip {
  key: string;
  label: string;
  value: string;
}

export const DOCUMENT_SORT_OPTIONS: DropdownOption<DocumentSortBy>[] = [
  { value: 'upload-newest', label: 'Date uploaded (newest)' },
  { value: 'upload-oldest', label: 'Date uploaded (oldest)' },
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
  { value: 'status', label: 'Status' },
];

export function readStoredProjectId(): string {
  try {
    const stored = sessionStorage.getItem(PROJECT_STORAGE_KEY);
    if (!stored || stored === 'All Projects') {
      return ALL_PROJECTS;
    }
    return stored;
  } catch {
    return ALL_PROJECTS;
  }
}

export function writeStoredProjectId(projectId: string): void {
  try {
    sessionStorage.setItem(PROJECT_STORAGE_KEY, projectId);
  } catch {
    // Ignore storage failure
  }
}

export function createEmptyFilters(projectId: string = ALL_PROJECTS): AppliedFilters {
  return {
    projectId,
    keyword: '',
  };
}

export function normaliseFilters(filters: AppliedFilters): AppliedFilters {
  const trimmedKeyword = filters.keyword.trim();

  return {
    projectId: filters.projectId,
    keyword: trimmedKeyword,
  };
}

export function countAppliedFilters(filters: AppliedFilters): number {
  let count = 0;
  if (filters.projectId !== ALL_PROJECTS) count++;
  if (filters.keyword.trim().length > 0) count++;

  return count;
}

export function hasActiveFilters(
  filters: AppliedFilters,
  status: DocumentStatus | undefined,
): boolean {
  if (status) return true;
  if (filters.projectId !== ALL_PROJECTS) return true;
  if (filters.keyword.trim().length > 0) return true;

  return false;
}

export function buildFilterChips(args: {
  filters: AppliedFilters;
  projectName: string | null;
  status: DocumentStatus | undefined;
}): FilterChip[] {
  const { filters, projectName, status } = args;
  const chips: FilterChip[] = [];

  if (filters.projectId !== ALL_PROJECTS) {
    chips.push({
      key: 'project',
      label: 'Project',
      value: projectName ?? 'Unknown project',
    });
  }

  if (filters.keyword.trim().length > 0) {
    chips.push({
      key: 'keyword',
      label: 'Keyword',
      value: filters.keyword.trim(),
    });
  }

  if (status) {
    chips.push({
      key: 'status',
      label: 'Status',
      value: documentStatusStyles[status].label,
    });
  }

  return chips;
}

export function toListQuery(
  filters: AppliedFilters,
  status: DocumentStatus | undefined,
  sortBy: DocumentSortBy,
): ListDocumentsFilters {
  return {
    projectId: filters.projectId === ALL_PROJECTS ? undefined : filters.projectId,
    mainFilter: filters.keyword.trim() || undefined,
    status,
    sortBy,
  };
}

export function getMatchingTotal(
  counts: DocumentStatusCounts,
  status: DocumentStatus | undefined,
): number {
  if (status) {
    return counts[status] ?? 0;
  }
  return (
    counts.UPLOADED +
    counts.QUEUED +
    counts.PROCESSING +
    counts.PROCESSED +
    counts.FAILED
  );
}

export function getInProgressCount(counts: DocumentStatusCounts): number {
  return counts.UPLOADED + counts.QUEUED + counts.PROCESSING;
}
