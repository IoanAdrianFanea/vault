/*
The dialogs for one user: create, edit, change role and delete. Only one is
open at a time.
*/

import type { UserSummary } from '../../../api/users';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { ChangeRoleModal } from './ChangeRoleModal';
import { CreateUserModal } from './CreateUserModal';
import { DeleteUserModal } from './DeleteUserModal';
import { EditUserModal } from './EditUserModal';
import type { UsersList } from './useUsersList';

export type UserDialog =
  | { type: 'create' }
  | { type: 'edit' | 'role' | 'delete'; user: UserSummary }
  | null;

interface UserDialogsProps {
  dialog: UserDialog;
  onClose: () => void;
  list: UsersList;
  selection: RangeSelection;
  /** Runs after a user is deleted. */
  onDeleted: () => void;
}

export function UserDialogs({ dialog, onClose, list, selection, onDeleted }: UserDialogsProps) {
  const userFor = (type: 'edit' | 'role' | 'delete') =>
    dialog?.type === type ? dialog.user : null;

  const handleDeleted = (userId: string) => {
    list.removeUsers([userId]);
    selection.retain(Array.from(selection.selectedIds).filter((id) => id !== userId));
    onDeleted();
  };

  return (
    <>
      <CreateUserModal
        isOpen={dialog?.type === 'create'}
        onClose={onClose}
        onCreated={list.addUser}
      />
      <ChangeRoleModal
        isOpen={dialog?.type === 'role'}
        user={userFor('role')}
        onClose={onClose}
        onUpdated={list.replaceUser}
      />
      <DeleteUserModal
        isOpen={dialog?.type === 'delete'}
        user={userFor('delete')}
        onClose={onClose}
        onDeleted={handleDeleted}
      />
      <EditUserModal
        isOpen={dialog?.type === 'edit'}
        user={userFor('edit')}
        onClose={onClose}
        onUpdated={list.replaceUser}
      />
    </>
  );
}
