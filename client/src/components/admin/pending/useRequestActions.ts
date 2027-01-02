/*
Approving, rejecting and deleting account requests, one at a time or the
ticked ones. Rejecting and deleting ask first. Users that fail stay ticked, and
a failure shows in the page alert.
*/

import { useState } from 'react';
import {
  bulkDeleteUsers,
  bulkUpdateAccountStatus,
  deleteUser,
  updateUserAccountStatus,
  type UserWithStatus,
} from '../../../api/users';
import type { PageAlert } from '../../../hooks/usePageAlert';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { formatCountLabel } from '../../../utils/format';
import type { PendingRequests } from './usePendingRequests';

export type SingleAction = { type: 'reject' | 'delete'; user: UserWithStatus };
export type BulkAction = 'reject' | 'delete';

export type RequestActions = ReturnType<typeof useRequestActions>;

export function useRequestActions(
  requests: PendingRequests,
  selection: RangeSelection,
  pageAlert: PageAlert,
  onChanged: () => void,
) {
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [single, setSingle] = useState<SingleAction | null>(null);
  const [bulk, setBulk] = useState<BulkAction | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  const showError = (err: unknown, fallback: string) =>
    pageAlert.show({ tone: 'error', message: err instanceof Error ? err.message : fallback });

  const showFailed = (failed: number, verb: string) => {
    if (failed > 0) {
      pageAlert.show({
        tone: 'warning',
        message: `${formatCountLabel(failed, 'account', 'accounts')} couldn't be ${verb}.`,
      });
    }
  };

  const untick = (userId: string) =>
    selection.retain(Array.from(selection.selectedIds).filter((id) => id !== userId));

  const approve = async (user: UserWithStatus) => {
    setApprovingId(user.id);
    try {
      await updateUserAccountStatus(user.id, 'ACTIVE');
      requests.update(requests.tab, [user.id]);
      untick(user.id);
      onChanged();
    } catch (err) {
      showError(err, "Couldn't approve the user. Try again.");
    } finally {
      setApprovingId(null);
    }
  };

  const approveSelected = async () => {
    setIsBulkWorking(true);
    const ids = Array.from(selection.selectedIds);
    try {
      const res = await bulkUpdateAccountStatus(ids, 'ACTIVE');
      requests.update(requests.tab, res.succeededIds);
      selection.retain(ids.filter((id) => !res.succeededIds.includes(id)));
      showFailed(res.failed, 'approved');
      onChanged();
    } catch (err) {
      showError(err, 'Bulk approve failed. Please try again.');
    } finally {
      setIsBulkWorking(false);
    }
  };

  const confirmSingle = async () => {
    if (!single) return;
    setIsWorking(true);
    const { user } = single;
    try {
      if (single.type === 'reject') {
        const updated = await updateUserAccountStatus(user.id, 'REJECTED');
        requests.update('pending', [user.id], [updated]);
      } else {
        await deleteUser(user.id);
        requests.update('rejected', [user.id]);
      }
      untick(user.id);
      setSingle(null);
      onChanged();
    } catch (err) {
      showError(err, 'Action failed. Try again.');
    } finally {
      setIsWorking(false);
    }
  };

  const confirmBulk = async () => {
    if (!bulk) return;
    setIsBulkWorking(true);
    const ids = Array.from(selection.selectedIds);
    try {
      let succeededIds: string[];
      let failed: number;
      if (bulk === 'reject') {
        const res = await bulkUpdateAccountStatus(ids, 'REJECTED');
        requests.update('pending', res.succeededIds, res.updated);
        ({ succeededIds, failed } = res);
      } else {
        const res = await bulkDeleteUsers(ids);
        requests.update('rejected', res.succeeded);
        ({ succeeded: succeededIds, failed } = res);
      }
      selection.retain(ids.filter((id) => !succeededIds.includes(id)));
      showFailed(failed, 'updated');
      setBulk(null);
      onChanged();
    } catch (err) {
      showError(err, 'Bulk action failed. Please try again.');
    } finally {
      setIsBulkWorking(false);
    }
  };

  return {
    approvingId,
    approve,
    approveSelected,
    single,
    askSingle: setSingle,
    cancelSingle: () => setSingle(null),
    confirmSingle,
    isWorking,
    bulk,
    askBulk: setBulk,
    cancelBulk: () => setBulk(null),
    confirmBulk,
    isBulkWorking,
  };
}
