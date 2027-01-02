/*
The documents list area: the empty or error state, or the list itself with its
summary bar and pager. Phones show a compact summary above the cards; larger
screens show the summary below the table.
*/

import type { ReactNode } from 'react';
import { DocumentsEmptyState } from './DocumentsEmptyState';
import { DocumentsPager } from './DocumentsPager';
import { DocumentsSummaryBar } from './DocumentsSummaryBar';
import type { DocumentFiltersState } from '../filters/useDocumentFilters';
import type { DocumentListState } from './useDocumentList';

interface DocumentsListAreaProps {
  filters: DocumentFiltersState;
  list: DocumentListState;
  layout: 'phone' | 'desktop';
  /** The cards or the table. */
  children: ReactNode;
}

export function DocumentsListArea({ filters, list, layout, children }: DocumentsListAreaProps) {
  if ((list.loadError || list.rows.length === 0) && !list.isLoading) {
    return (
      <DocumentsEmptyState
        loadError={list.loadError}
        hasFilters={filters.hasFilters}
        onRetry={list.handleRetryLoad}
        onClearFilters={filters.handleClearAllFilters}
      />
    );
  }

  const summary = list.snapshot && list.rows.length > 0 && (
    <DocumentsSummaryBar
      total={list.total}
      totalBytes={list.totalBytes}
      shownCount={list.rows.length}
      isCapped={list.isCapped}
      updatedAt={list.snapshot.updatedAt}
      counts={list.counts}
      isFailedFilterActive={filters.statusFilter === 'FAILED'}
      onShowFailed={filters.handleShowFailed}
      compact={layout === 'phone'}
    />
  );

  return (
    <>
      {layout === 'phone' && summary}
      {children}
      {layout === 'desktop' && summary}
      <DocumentsPager
        page={filters.page}
        pageCount={list.pageCount}
        onPageChange={filters.goToPage}
      />
    </>
  );
}
