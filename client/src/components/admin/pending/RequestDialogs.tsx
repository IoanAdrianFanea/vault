/*
The dialogs that confirm rejecting or deleting one account request, or the
ticked ones.
*/

import { formatCountLabel } from '../../../utils/format';
import { ConfirmDialog } from '../../ui';
import type { RequestActions } from './useRequestActions';

interface RequestDialogsProps {
  actions: RequestActions;
  selectedCount: number;
}

export function RequestDialogs({ actions, selectedCount }: RequestDialogsProps) {
  const { single, bulk } = actions;
  const name = single ? single.user.fullName || single.user.email : '';
  return (
    <>
      <ConfirmDialog
        isOpen={single !== null}
        title={single?.type === 'reject' ? 'Reject request?' : 'Delete user?'}
        confirmLabel={single?.type === 'reject' ? 'Reject' : 'Delete'}
        isConfirming={actions.isWorking}
        onConfirm={actions.confirmSingle}
        onCancel={actions.cancelSingle}
        message={
          single?.type === 'reject' ? (
            <p>Reject {name}'s access request? They won't be able to sign in.</p>
          ) : (
            <p>
              Delete {name}? They'll lose access straight away. Documents they uploaded stay in the
              register.
            </p>
          )
        }
      />

      <ConfirmDialog
        isOpen={bulk !== null}
        title={
          bulk === 'reject'
            ? `Reject ${formatCountLabel(selectedCount, 'request', 'requests')}?`
            : `Delete ${formatCountLabel(selectedCount, 'user', 'users')}?`
        }
        confirmLabel={bulk === 'reject' ? 'Reject' : 'Delete'}
        isConfirming={actions.isBulkWorking}
        onConfirm={actions.confirmBulk}
        onCancel={actions.cancelBulk}
        message={
          bulk === 'reject' ? (
            <p>These users won't be able to sign in.</p>
          ) : (
            <p>They'll lose access straight away. Documents they uploaded stay in the register.</p>
          )
        }
      />
    </>
  );
}
