/*
Loads the documents list and its status counts for the current filters, and
loads them again when the filters change or on reload. While documents are
processing it quietly refreshes the list every few seconds, shows a toast when
some finish, and stops after ten minutes of visible time.
*/

import { useEffect, useRef, useState } from 'react';
import type { Document, DocumentStatus } from '../../types';
import { documentsService, type DocumentStatusCounts } from '../../api/documents';
import { useDocumentStatusRefresh } from '../layout/documentStatusRefresh';
import { useToast } from '../ui';
import { toUiDocument } from './documentConvert';
import { toListQuery, type AppliedFilters, type DocumentSortBy } from './documentFilters';
import { countFinished, describeFinished, isInProgress } from './documentProgress';

interface ListSnapshot {
  documents: Document[];
  counts: DocumentStatusCounts | null;
  updatedAt: Date;
}

const EMPTY_DOCUMENTS: Document[] = [];

// While documents are processing the list is quietly refetched on this interval,
// for at most POLL_MAX_MS of visible time.
const POLL_INTERVAL_MS = 5_000;
const POLL_MAX_MS = 10 * 60_000;

export function useDocumentList(
  applied: AppliedFilters,
  statusFilter: DocumentStatus | undefined,
  sortBy: DocumentSortBy,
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
      documentsService.listDocuments(query),
      documentsService.getStatusCounts(query).catch(() => null),
    ])
      .then(([apiDocs, counts]) => {
        if (!isActive) return;
        setSnapshot({
          documents: apiDocs.map(toUiDocument),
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
  }, [applied, statusFilter, sortBy, reloadKey]);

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
        const [apiDocs, nextCounts] = await Promise.all([
          documentsService.listDocuments(query),
          documentsService.getStatusCounts(query).catch(() => null),
        ]);
        if (!isActive) return;

        const nextDocuments = apiDocs.map(toUiDocument);
        const message = describeFinished(countFinished(rowsRef.current, nextDocuments));
        if (message) showToast(message);

        setSnapshot((prev) => ({
          documents: nextDocuments,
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
    showToast,
    refreshSidebarCounts,
  ]);

  const reload = () => setReloadKey((k) => k + 1);

  const handleRetryLoad = () => {
    setLoadError('');
    setReloadKey((k) => k + 1);
  };

  return {
    snapshot,
    rows,
    counts,
    isLoading,
    loadError,
    pollTimedOut,
    hasInProgress,
    reload,
    handleRetryLoad,
  };
}
