/*
The floating bar for the ticked account requests: approve them, and reject
(pending) or delete (rejected) them after a confirm dialog.
*/

import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { BulkBar } from '../../ui';
import type { RequestTab } from './usePendingRequests';
import type { RequestActions } from './useRequestActions';

interface RequestBulkActionsProps {
  tab: RequestTab;
  selection: RangeSelection;
  actions: RequestActions;
}

export function RequestBulkActions({ tab, selection, actions }: RequestBulkActionsProps) {
  if (selection.selectedIds.size === 0) return null;
  return (
    <BulkBar
      selectedCount={selection.selectedIds.size}
      busy={actions.isBulkWorking}
      onClear={selection.clear}
      actions={[
        { key: 'approve', label: 'Approve selected', icon: 'check', onClick: actions.approveSelected },
        tab === 'pending'
          ? {
              key: 'reject',
              label: 'Reject selected',
              icon: 'block',
              onClick: () => actions.askBulk('reject'),
            }
          : {
              key: 'delete',
              label: 'Delete selected',
              icon: 'delete',
              onClick: () => actions.askBulk('delete'),
            },
      ]}
    />
  );
}
