/*
Deleting the ticked users. Your own account and the last active admin are
skipped. A partial failure, the skipped count or an error shows in the page
alert.
*/

import { useState } from 'react';
import { bulkDeleteUsers } from '../../../api/users';
import type { PageAlert } from '../../../hooks/usePageAlert';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { formatCountLabel } from '../../../utils/format';
import type { UsersList } from './useUsersList';

export type UserBulkDelete = ReturnType<typeof useUserBulkDelete>;

export function useUserBulkDelete(
  list: UsersList,
  selection: RangeSelection,
  pageAlert: PageAlert,
  onDeleted: () => void,
) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const selectedIds = Array.from(selection.selectedIds);
  const deletableIds = selectedIds.filter((id) => {
    const user = list.users.find((u) => u.id === id);
    return !user || !list.protectionOf(user).deleteBlockedReason;
  });
  const skippedCount = selectedIds.length - deletableIds.length;

  const confirm = async () => {
    setIsDeleting(true);
    try {
      const res = await bulkDeleteUsers(deletableIds);
      list.removeUsers(res.succeeded);
      selection.retain(selectedIds.filter((id) => !res.succeeded.includes(id)));

      const sentences: string[] = [];
      if (res.failed > 0) {
        sentences.push(`${formatCountLabel(res.failed, 'user', 'users')} couldn't be deleted.`);
        if (res.firstError) sentences.push(res.firstError);
      }
      if (skippedCount > 0) {
        sentences.push(
          `${formatCountLabel(skippedCount, 'user', 'users')} skipped: you can't delete your own account or the last active admin.`,
        );
      }
      if (sentences.length > 0) {
        pageAlert.show({ tone: 'warning', message: sentences.join(' ') });
      }
      setIsConfirmOpen(false);
      onDeleted();
    } catch (err) {
      pageAlert.show({
        tone: 'warning',
        message: err instanceof Error ? err.message : 'Bulk delete failed. Please try again.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    deletableIds,
    skippedCount,
    isConfirmOpen,
    isDeleting,
    open: () => setIsConfirmOpen(true),
    cancel: () => setIsConfirmOpen(false),
    confirm,
  };
}
