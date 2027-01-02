/*
Deleting the ticked documents: ask first, then move them to the recycle bin,
clear the selection and reload the list. A partial failure or an error shows in
the page alert.
*/

import { useState } from 'react';
import { documentsService } from '../../../api/documents';
import { formatCount, formatCountLabel } from '../../../utils/format';
import type { PageAlert } from '../../../hooks/usePageAlert';
import type { DocumentSelection } from '../list/useDocumentSelection';

export type BulkDelete = ReturnType<typeof useBulkDelete>;

export function useBulkDelete(
  selection: DocumentSelection,
  reload: () => void,
  pageAlert: PageAlert,
) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirm = async () => {
    setIsDeleting(true);
    try {
      const result = await documentsService.bulkDeleteDocuments(
        Array.from(selection.selectedIds),
      );
      pageAlert.show(
        result.failed.length > 0
          ? {
              tone: 'warning',
              message: `${formatCountLabel(result.deleted, 'document', 'documents')} moved to the recycle bin. ${formatCount(result.failed.length)} couldn't be deleted.`,
            }
          : null,
      );
      selection.clear();
      reload();
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to delete documents',
      });
    } finally {
      setIsDeleting(false);
      setIsConfirmOpen(false);
    }
  };

  return {
    isConfirmOpen,
    isDeleting,
    request: () => setIsConfirmOpen(true),
    cancel: () => setIsConfirmOpen(false),
    confirm,
  };
}
