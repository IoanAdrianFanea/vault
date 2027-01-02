/*
The floating bar for the ticked users, and the dialog that confirms deleting
them.
*/

import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { formatCountLabel } from '../../../utils/format';
import { BulkBar, ConfirmDialog } from '../../ui';
import type { UserBulkDelete } from './useUserBulkDelete';

interface UserBulkActionsProps {
  selection: RangeSelection;
  bulkDelete: UserBulkDelete;
}

export function UserBulkActions({ selection, bulkDelete }: UserBulkActionsProps) {
  const { deletableIds, skippedCount } = bulkDelete;
  return (
    <>
      {selection.selectedIds.size > 0 && (
        <BulkBar
          selectedCount={selection.selectedIds.size}
          actions={[
            {
              key: 'delete',
              label: 'Delete',
              icon: 'delete',
              onClick: bulkDelete.open,
              disabled: deletableIds.length === 0,
            },
          ]}
          busy={bulkDelete.isDeleting}
          onClear={selection.clear}
        />
      )}

      <ConfirmDialog
        isOpen={bulkDelete.isConfirmOpen}
        title={`Delete ${formatCountLabel(deletableIds.length, 'user', 'users')}?`}
        confirmLabel="Delete"
        isConfirming={bulkDelete.isDeleting}
        onConfirm={bulkDelete.confirm}
        onCancel={bulkDelete.cancel}
        message={
          <>
            <p>They'll lose access straight away. Documents they uploaded stay in the register.</p>
            {skippedCount > 0 && (
              <p className="mt-2">
                {formatCountLabel(skippedCount, 'selected user', 'selected users')} will be
                skipped: you can't delete your own account or the last active admin.
              </p>
            )}
          </>
        }
      />
    </>
  );
}
