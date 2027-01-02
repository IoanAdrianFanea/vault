/*
Loads one page of the documents list and the status counts for the current
filters, and loads them again when the filters, sort order or page change, or
on reload. A page past the end moves back to the last page. While documents
are processing it quietly refreshes the page every few seconds, shows a toast
when some finish, and stops after ten minutes of visible time.
*/

import { useEffect, useRef, useState } from 'react';
import type { Document, DocumentStatus } from '../../../types';
import { documentsService, type DocumentStatusCounts } from '../../../api/documents';
import { useDocumentStatusRefresh } from '../../layout/documentStatusRefresh';
import { useToast } from '../../ui';
import { formatCount, formatCountLabel } from '../../../utils/format';
import { toUiDocument } from '../documentConvert';
import { toListQuery, type AppliedFilters, type DocumentSortBy } from '../filters/documentFilters';
import { countFinished, describeFinished, isInProgress } from './documentProgress';

interface ListSnapshot {
  documents: Document[];
  /** How many documents match the filters, across all pages. */
  total: number;
  pageSize: number;
  counts: DocumentStatusCounts | null;
  updatedAt: Date;
}

const EMPTY_DOCUMENTS: Document[] = [];

// While documents are processing the list is quietly refetched on this interval,
// for at most POLL_MAX_MS of visible time.
const POLL_INTERVAL_MS = 5_000;
const POLL_MAX_MS = 10 * 60_000;

export type DocumentListState = ReturnType<typeof useDocumentList>;

export function useDocumentList(
  applied: AppliedFilters,
  statusFilter: DocumentStatus | undefined,
  sortBy: DocumentSortBy,
  page: number,
  goToPage: (page: number, options?: { replace?: boolean }) => void,
) {
  const { showToast } = useToast();
  const { refresh: refreshSidebarCounts } = useDocumentStatusRefresh();

  const [snapshot, setSnapshot] = useState<ListSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>('');
  const [reloadKey, setReloadKey] = useState(0);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const pollElapsedMsRef = useRef(0);
  const rowsRef = useRef<Document[]>([]);

  // Fetch cycle
  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    setPollTimedOut(false);
    pollElapsedMsRef.current = 0;
    const query = toListQuery(applied, statusFilter, sortBy);

    Promise.all([
      documentsService.listDocuments({ ...query, page }),
      documentsService.getStatusCounts(query).catch(() => null),
    ])
      .then(([list, counts]) => {
        if (!isActive) return;
        // Past the last page, for example after deleting everything on it:
        // show the last page that has documents instead.
        const lastPage = Math.max(1, Math.ceil(list.total / list.pageSize));
        if (page > lastPage) {
          goToPage(lastPage, { replace: true });
          return;
        }
        setSnapshot({
          documents: list.items.map(toUiDocument),
          total: list.total,
          pageSize: list.pageSize,
          counts,
          updatedAt: new Date(),
        });
        setLoadError('');
      })
      .catch((err) => {
        if (!isActive) return;
        setSnapshot(null);
        setLoadError(err instanceof Error ? err.message : 'Failed to load documents');
      })
      .finally(() => {
        if (!isActive) return;
        setIsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [applied, statusFilter, sortBy, page, goToPage, reloadKey]);

  const rows = snapshot?.documents ?? EMPTY_DOCUMENTS;
  const counts = snapshot?.counts ?? null;
  const hasInProgress = rows.some((doc) => isInProgress(doc.status));

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  // Quiet refresh while documents are processing. A failed poll is skipped and the next
  // tick tries again, so a 429 never turns into a tight retry loop.
  useEffect(() => {
    if (!hasInProgress || pollTimedOut) return;

    let isActive = true;
    let inFlight = false;
    let timer: number | undefined;
    const query = toListQuery(applied, statusFilter, sortBy);

    const poll = async () => {
      timer = undefined;
      if (!isActive || inFlight || document.hidden) return;
      inFlight = true;

      try {
        const [list, nextCounts] = await Promise.all([
          documentsService.listDocuments({ ...query, page }),
          documentsService.getStatusCounts(query).catch(() => null),
        ]);
        if (!isActive) return;

        const nextDocuments = list.items.map(toUiDocument);
        const message = describeFinished(countFinished(rowsRef.current, nextDocuments));
        if (message) showToast(message);

        setSnapshot((prev) => ({
          documents: nextDocuments,
          total: list.total,
          pageSize: list.pageSize,
          counts: nextCounts ?? prev?.counts ?? null,
          updatedAt: new Date(),
        }));
        refreshSidebarCounts();
      } catch {
        // Skipped: the next tick tries again.
      } finally {
        inFlight = false;
      }

      if (!isActive) return;
      pollElapsedMsRef.current += POLL_INTERVAL_MS;
      if (pollElapsedMsRef.current >= POLL_MAX_MS) {
        setPollTimedOut(true);
        return;
      }
      timer = window.setTimeout(poll, POLL_INTERVAL_MS);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) return;
      if (timer !== undefined) window.clearTimeout(timer);
      void poll();
    };

    timer = window.setTimeout(poll, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isActive = false;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    hasInProgress,
    pollTimedOut,
    applied,
    statusFilter,
    sortBy,
    page,
    showToast,
    refreshSidebarCounts,
  ]);

  const reload = () => setReloadKey((k) => k + 1);

  const handleRetryLoad = () => {
    setLoadError('');
    setReloadKey((k) => k + 1);
  };

  const total = snapshot?.total ?? 0;
  const isCapped = total > rows.length;
  const firstShown = snapshot ? (page - 1) * snapshot.pageSize + 1 : 0;
  const countLabel = !snapshot
    ? null
    : isCapped
    ? `Showing ${formatCount(firstShown)}–${formatCount(firstShown + rows.length - 1)} of ${formatCount(total)} documents`
    : `Showing ${formatCountLabel(rows.length, 'document', 'documents')}`;

  return {
    snapshot,
    rows,
    total,
    /** Whether more documents match than this page shows. */
    isCapped,
    pageCount: snapshot ? Math.ceil(total / snapshot.pageSize) : 1,
    countLabel,
    totalBytes: rows.reduce((acc, doc) => acc + (doc.sizeBytes ?? 0), 0),
    counts,
    isLoading,
    loadError,
    pollTimedOut,
    hasInProgress,
    reload,
    handleRetryLoad,
  };
}
