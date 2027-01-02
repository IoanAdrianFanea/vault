/*
The users toolbar: search by name or email, and the role, status and sort
dropdowns.
*/

import { Dropdown, Input, type DropdownOption } from '../../ui';
import type { RoleFilter, StatusFilter, UserSort, UsersList } from './useUsersList';

const ROLE_OPTIONS: DropdownOption<RoleFilter>[] = [
  { value: 'ALL', label: 'All roles' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'USER', label: 'User' },
];

const STATUS_OPTIONS: DropdownOption<StatusFilter>[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'REJECTED', label: 'Rejected' },
];

const SORT_OPTIONS: DropdownOption<UserSort>[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name-asc', label: 'Name A–Z' },
  { value: 'name-desc', label: 'Name Z–A' },
];

export function UserFilters({ filters }: { filters: UsersList['filters'] }) {
  return (
    <>
      <Input
        size="sm"
        leadingIcon="search"
        placeholder="Search by name or email"
        aria-label="Search users"
        className="w-64"
        value={filters.search}
        onChange={(e) => filters.setSearch(e.target.value)}
      />
      <Dropdown label="Role" value={filters.role} options={ROLE_OPTIONS} onChange={filters.setRole} />
      <Dropdown
        label="Status"
        value={filters.status}
        options={STATUS_OPTIONS}
        onChange={filters.setStatus}
      />
      <Dropdown label="Sort" value={filters.sortBy} options={SORT_OPTIONS} onChange={filters.setSortBy} />
    </>
  );
}
