/*
Deleting from the search page: one document from the drawer, or the ticked
results from the bulk bar. Both wait for the user to confirm, then take the
deleted documents out of the results and the selection.
*/

import { useState } from 'react';
import { documentsService } from '../../api/documents';
import type { RangeSelection } from '../../hooks/useRangeSelection';
import type { PageAlert } from '../../hooks/usePageAlert';
import { formatCountLabel } from '../../utils/format';

type PendingDelete = { kind: 'single'; documentId: string } | { kind: 'bulk' };

export type SearchDelete = ReturnType<typeof useSearchDelete>;

interface SearchDeleteOptions {
  selection: RangeSelection;
  removeResults: (ids: string[]) => void;
  /** The document open in the drawer, if any. */
  drawerId: string | undefined;
  closeDrawer: () => void;
  pageAlert: PageAlert;
}

export function useSearchDelete({
  selection,
  removeResults,
  drawerId,
  closeDrawer,
  pageAlert,
}: SearchDeleteOptions) {
  const [pending, setPending] = useState<PendingDelete | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const showError = (err: unknown) => {
    pageAlert.show({
      tone: 'error',
      message: `Couldn't delete. ${err instanceof Error ? err.message : ''}`.trim(),
    });
  };

  const deleteOne = async (docId: string) => {
    try {
      await documentsService.deleteDocument(docId);
      removeResults([docId]);
      selection.retain(
        Array.from(selection.selectedIds).filter((selectedId) => selectedId !== docId),
      );
      setPending(null);
      closeDrawer();
    } catch (err) {
      showError(err);
    }
  };

  const deleteSelected = async () => {
    const ids = Array.from(selection.selectedIds);
    try {
      const result = await documentsService.bulkDeleteDocuments(ids);
      const failedSet = new Set(result.failed);
      removeResults(ids.filter((docId) => !failedSet.has(docId)));
      selection.retain(result.failed);

      if (drawerId && ids.includes(drawerId) && !failedSet.has(drawerId)) {
        closeDrawer();
      }

      if (result.failed.length > 0) {
        pageAlert.show({
          tone: 'warning',
          message: `Deleted ${formatCountLabel(result.deleted, 'document', 'documents')}. ${formatCountLabel(result.failed.length, 'document', 'documents')} couldn't be deleted.`,
        });
      }
      setPending(null);
    } catch (err) {
      showError(err);
    }
  };

  const confirm = async () => {
    if (!pending) return;
    setIsDeleting(true);
    try {
      if (pending.kind === 'single') {
        await deleteOne(pending.documentId);
      } else {
        await deleteSelected();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    pending,
    isDeleting,
    requestOne: (documentId: string) => setPending({ kind: 'single', documentId }),
    requestSelected: () => setPending({ kind: 'bulk' }),
    cancel: () => setPending(null),
    confirm,
  };
}
