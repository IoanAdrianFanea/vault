/*
The confirmation before deleting from the search page: one document from the
drawer, or the ticked results.
*/

import { ConfirmDialog } from '../ui';
import { formatCount } from '../../utils/format';
import type { SearchDelete } from './useSearchDelete';

interface SearchDeleteDialogProps {
  searchDelete: SearchDelete;
  selectedCount: number;
}

export function SearchDeleteDialog({ searchDelete, selectedCount }: SearchDeleteDialogProps) {
  const { pending } = searchDelete;
  const isOne = pending?.kind === 'single' || selectedCount === 1;

  return (
    <ConfirmDialog
      isOpen={pending !== null}
      title={
        pending?.kind === 'single'
          ? 'Delete this document?'
          : selectedCount === 1
          ? 'Delete 1 document?'
          : `Delete ${formatCount(selectedCount)} documents?`
      }
      message={
        isOne
          ? "It'll move to the recycle bin. An admin can restore it for 30 days."
          : "They'll move to the recycle bin. An admin can restore them for 30 days."
      }
      confirmLabel="Delete"
      isConfirming={searchDelete.isDeleting}
      onConfirm={searchDelete.confirm}
      onCancel={searchDelete.cancel}
    />
  );
}
