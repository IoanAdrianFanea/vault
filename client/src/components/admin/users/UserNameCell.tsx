/*
The table cell with a user's avatar and name, or "No name" when they have none.
Used by the users and account request tables.
*/

import { Avatar, TableCell } from '../../ui';

interface UserNameCellProps {
  user: { fullName: string | null; email: string };
}

export function UserNameCell({ user }: UserNameCellProps) {
  return (
    <TableCell>
      <div className="flex items-center gap-2">
        <Avatar size="sm" fullName={user.fullName} email={user.email} />
        <span className="truncate">
          {user.fullName || <span className="text-ink-muted">No name</span>}
        </span>
      </div>
    </TableCell>
  );
}
