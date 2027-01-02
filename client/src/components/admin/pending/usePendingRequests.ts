/*
The account requests: pending and rejected users, and which of the two lists
is shown.
*/

import { useState } from 'react';
import { getPendingUsers, getRejectedUsers, type UserWithStatus } from '../../../api/users';
import { useApiData } from '../../../hooks/useApiData';

export type RequestTab = 'pending' | 'rejected';

export type PendingRequests = ReturnType<typeof usePendingRequests>;

interface Requests {
  pending: UserWithStatus[];
  rejected: UserWithStatus[];
}

const NO_REQUESTS: Requests = { pending: [], rejected: [] };

async function loadRequests(): Promise<Requests> {
  const [pending, rejected] = await Promise.all([getPendingUsers(), getRejectedUsers()]);
  return { pending, rejected };
}

export function usePendingRequests() {
  const { data, setData, isLoading, error, reload } = useApiData(
    loadRequests,
    NO_REQUESTS,
    'Failed to load users. Please refresh the page.',
  );
  const [tab, setTab] = useState<RequestTab>('pending');

  return {
    ...data,
    tab,
    setTab,
    /** The users in the list being shown. */
    shown: data[tab],
    isLoading,
    error,
    reload,
    /** Takes users off one list and adds any given users to the rejected list. */
    update: (from: RequestTab, removedIds: string[], rejected: UserWithStatus[] = []) =>
      setData((prev) => {
        const next = { ...prev, [from]: prev[from].filter((u) => !removedIds.includes(u.id)) };
        return { ...next, rejected: [...next.rejected, ...rejected] };
      }),
  };
}
