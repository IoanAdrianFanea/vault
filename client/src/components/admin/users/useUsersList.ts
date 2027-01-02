/*
The admin users list: loads every user, filters them by search, role and
status, sorts them, and says which actions each user is protected from.
*/

import { useMemo, useState } from 'react';
import { findAllUsers, type UserSummary } from '../../../api/users';
import { useApiData } from '../../../hooks/useApiData';
import { useCurrentUser } from '../../layout/currentUser';
import { countActiveAdmins, getUserProtection } from './userProtection';

export type RoleFilter = 'ALL' | 'ADMIN' | 'USER';
export type StatusFilter = 'ALL' | 'ACTIVE' | 'PENDING' | 'REJECTED';
export type UserSort = 'newest' | 'oldest' | 'name-asc' | 'name-desc';

export type UsersList = ReturnType<typeof useUsersList>;

const NO_USERS: UserSummary[] = [];

export function useUsersList() {
  const currentUser = useCurrentUser();
  const currentUserId = currentUser.status === 'ready' ? currentUser.user.id : null;
  const {
    data: users,
    setData: setUsers,
    isLoading,
    error,
  } = useApiData(findAllUsers, NO_USERS, 'Failed to load users');

  const [search, setSearch] = useState('');
  const [role, setRole] = useState<RoleFilter>('ALL');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [sortBy, setSortBy] = useState<UserSort>('newest');

  const visibleUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        if (role !== 'ALL' && u.role !== role) return false;
        if (status !== 'ALL' && u.accountStatus !== status) return false;
        if (q) {
          const name = (u.fullName ?? '').toLowerCase();
          if (!name.includes(q) && !u.email.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest')
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (sortBy === 'oldest')
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        const nameA = a.fullName || a.email;
        const nameB = b.fullName || b.email;
        return sortBy === 'name-asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      });
  }, [users, search, role, status, sortBy]);

  const activeAdminCount = useMemo(() => countActiveAdmins(users), [users]);

  return {
    users,
    visibleUsers,
    isLoading,
    error,
    filters: { search, setSearch, role, setRole, status, setStatus, sortBy, setSortBy },
    /** Changes whenever the filters or sort change, to clear the selection. */
    filterKey: `${search}|${role}|${status}|${sortBy}`,
    clearFilters: () => {
      setSearch('');
      setRole('ALL');
      setStatus('ALL');
    },
    /** Why this user can't be deleted or have their role changed, if so. */
    protectionOf: (user: UserSummary) =>
      getUserProtection(user, currentUserId, activeAdminCount),
    addUser: (user: UserSummary) => setUsers((prev) => [user, ...prev]),
    replaceUser: (updated: UserSummary) =>
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u))),
    removeUsers: (ids: string[]) => setUsers((prev) => prev.filter((u) => !ids.includes(u.id))),
  };
}
