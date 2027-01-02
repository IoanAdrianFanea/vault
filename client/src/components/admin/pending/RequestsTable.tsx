/*
The list of pending or rejected account requests, or the load error with a
Try again button, or an empty state. A row click ticks the user. Pending users
can be approved or rejected, rejected users approved or deleted.
*/

import type { UserWithStatus } from '../../../api/users';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { formatDate } from '../../../utils/format';
import {
  Button,
  DataTable,
  EmptyState,
  getTabId,
  getTabPanelId,
  InlineAlert,
  TableCell,
  TableHeaderCell,
  TableRow,
  TableSelectAllCell,
  TableSelectCell,
} from '../../ui';
import { UserNameCell } from '../users/UserNameCell';
import type { PendingRequests } from './usePendingRequests';
import type { RequestActions } from './useRequestActions';

interface RequestsTableProps {
  requests: PendingRequests;
  selection: RangeSelection;
  actions: RequestActions;
}

export function RequestsTable({ requests, selection, actions }: RequestsTableProps) {
  const { tab } = requests;
  return (
    <div role="tabpanel" id={getTabPanelId('pending', tab)} aria-labelledby={getTabId('pending', tab)}>
      <RequestsContent requests={requests} selection={selection} actions={actions} />
    </div>
  );
}

function RequestsContent({ requests, selection, actions }: RequestsTableProps) {
  const { tab, shown, isLoading, error } = requests;

  if (error) {
    return (
      <div className="flex flex-col items-start gap-2">
        <InlineAlert tone="error">
          <p className="font-medium">Couldn't load users.</p>
          <p>{error}</p>
        </InlineAlert>
        <Button variant="secondary" size="sm" icon="refresh" onClick={requests.reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (isLoading && shown.length === 0) return null;
  if (shown.length === 0) {
    return tab === 'pending' ? (
      <EmptyState
        icon="how_to_reg"
        title="No pending requests"
        description="New sign-ups will appear here for approval."
      />
    ) : (
      <EmptyState icon="person_off" title="No rejected accounts" />
    );
  }

  return (
    <DataTable
      label={tab === 'pending' ? 'Pending requests' : 'Rejected accounts'}
      fixed
      busy={isLoading}
      tableClassName="max-lg:min-w-[760px] touch:min-w-[760px]"
    >
      <thead>
        <TableRow>
          <TableSelectAllCell label={`Select all ${tab} users`} selection={selection} />
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Email</TableHeaderCell>
          <TableHeaderCell className="w-[120px]">Requested</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[200px]">
            Actions
          </TableHeaderCell>
        </TableRow>
      </thead>
      <tbody>
        {shown.map((user) => (
          <RequestRow
            key={user.id}
            user={user}
            isPending={tab === 'pending'}
            selection={selection}
            actions={actions}
          />
        ))}
      </tbody>
    </DataTable>
  );
}

interface RequestRowProps {
  user: UserWithStatus;
  isPending: boolean;
  selection: RangeSelection;
  actions: RequestActions;
}

function RequestRow({ user, isPending, selection, actions }: RequestRowProps) {
  return (
    <TableRow
      selected={selection.selectedIds.has(user.id)}
      onClick={(e) => selection.toggle(user.id, e.shiftKey)}
    >
      <TableSelectCell
        id={user.id}
        label={`Select ${user.fullName || user.email}`}
        selection={selection}
      />
      <UserNameCell user={user} />
      <TableCell className="truncate" title={user.email}>
        {user.email}
      </TableCell>
      <TableCell>
        <span className="whitespace-nowrap text-small text-ink-muted tabular-nums">
          {formatDate(user.createdAt)}
        </span>
      </TableCell>
      <TableCell align="end" onClick={(e) => e.stopPropagation()}>
        <div className="inline-flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            loading={actions.approvingId === user.id}
            onClick={() => actions.approve(user)}
          >
            Approve
          </Button>
          {isPending ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => actions.askSingle({ type: 'reject', user })}
            >
              Reject
            </Button>
          ) : (
            <Button
              variant="danger"
              size="sm"
              onClick={() => actions.askSingle({ type: 'delete', user })}
            >
              Delete
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
