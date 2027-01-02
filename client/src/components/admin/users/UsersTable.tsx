/*
The users table, or the load error, or an empty state when the filters match
no one. A row click ticks the user. Each row can edit the user, change their
role or delete them, unless they are protected.
*/

import type { UserSummary } from '../../../api/users';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { formatDate } from '../../../utils/format';
import { ACCOUNT_STATUS_BADGES, ROLE_BADGES } from '../../../utils/userBadges';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  IconButton,
  InlineAlert,
  TableCell,
  TableHeaderCell,
  TableRow,
  TableSelectAllCell,
  TableSelectCell,
} from '../../ui';
import type { UserDialog } from './UserDialogs';
import { UserNameCell } from './UserNameCell';
import type { UsersList } from './useUsersList';

interface UsersTableProps {
  list: UsersList;
  selection: RangeSelection;
  onOpenDialog: (dialog: UserDialog) => void;
}

export function UsersTable({ list, selection, onOpenDialog }: UsersTableProps) {
  const { users, visibleUsers, isLoading, error } = list;

  if (error) {
    return (
      <InlineAlert tone="error">
        <p className="font-medium">Couldn't load users.</p>
        <p>{error}</p>
      </InlineAlert>
    );
  }
  if (isLoading && users.length === 0) return null;
  if (visibleUsers.length === 0 && users.length > 0) {
    return (
      <EmptyState
        icon="filter_alt_off"
        title="No users match these filters"
        action={
          <Button variant="secondary" size="sm" onClick={list.clearFilters}>
            Clear filters
          </Button>
        }
      />
    );
  }

  return (
    <DataTable
      label="Users"
      fixed
      busy={isLoading && users.length > 0}
      tableClassName="max-lg:min-w-[880px] touch:min-w-[880px]"
    >
      <thead>
        <TableRow>
          <TableSelectAllCell label="Select all users" selection={selection} />
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Email</TableHeaderCell>
          <TableHeaderCell className="w-[90px]">Role</TableHeaderCell>
          <TableHeaderCell className="w-[100px]">Status</TableHeaderCell>
          <TableHeaderCell className="w-[110px]">Joined</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[112px] touch:w-[152px]">
            Actions
          </TableHeaderCell>
        </TableRow>
      </thead>
      <tbody>
        {visibleUsers.map((user) => (
          <UserRow
            key={user.id}
            user={user}
            list={list}
            selection={selection}
            onOpenDialog={onOpenDialog}
          />
        ))}
      </tbody>
    </DataTable>
  );
}

interface UserRowProps extends UsersTableProps {
  user: UserSummary;
}

function UserRow({ user, list, selection, onOpenDialog }: UserRowProps) {
  const displayName = user.fullName || user.email;
  const { deleteBlockedReason, roleBlockedReason } = list.protectionOf(user);
  return (
    <TableRow
      selected={selection.selectedIds.has(user.id)}
      onClick={(e) => selection.toggle(user.id, e.shiftKey)}
    >
      <TableSelectCell id={user.id} label={`Select ${displayName}`} selection={selection} />
      <UserNameCell user={user} />
      <TableCell className="truncate" title={user.email}>
        {user.email}
      </TableCell>
      <TableCell>
        <Badge tone={ROLE_BADGES[user.role].tone}>{ROLE_BADGES[user.role].label}</Badge>
      </TableCell>
      <TableCell>
        <Badge tone={ACCOUNT_STATUS_BADGES[user.accountStatus].tone}>
          {ACCOUNT_STATUS_BADGES[user.accountStatus].label}
        </Badge>
      </TableCell>
      <TableCell>
        <span className="whitespace-nowrap text-small text-ink-muted tabular-nums">
          {formatDate(user.createdAt)}
        </span>
      </TableCell>
      <TableCell align="end" onClick={(e) => e.stopPropagation()}>
        <div className="inline-flex items-center gap-0.5">
          <IconButton
            size="sm"
            icon="edit"
            label={`Edit ${displayName}`}
            onClick={() => onOpenDialog({ type: 'edit', user })}
          />
          <IconButton
            size="sm"
            icon="admin_panel_settings"
            label={`Change role for ${displayName}`}
            disabled={Boolean(roleBlockedReason)}
            {...(roleBlockedReason ? { title: roleBlockedReason } : {})}
            onClick={() => onOpenDialog({ type: 'role', user })}
          />
          <IconButton
            size="sm"
            icon="delete"
            label={`Delete ${displayName}`}
            disabled={Boolean(deleteBlockedReason)}
            {...(deleteBlockedReason ? { title: deleteBlockedReason } : {})}
            onClick={() => onOpenDialog({ type: 'delete', user })}
          />
        </div>
      </TableCell>
    </TableRow>
  );
}
