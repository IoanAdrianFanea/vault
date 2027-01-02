/*
Admin tab for managing users: search and filter by role and status, create,
edit, change role and delete, with bulk delete. Protects the signed-in admin and
the last active admin from removal. The sections and their logic live in
components/admin/users.
*/

import { useState } from 'react';
import { AdminSection } from '../../components/admin/frame/AdminSection';
import { useAdminLayout } from '../../components/admin/frame/adminLayoutContext';
import { UserBulkActions } from '../../components/admin/users/UserBulkActions';
import { UserDialogs, type UserDialog } from '../../components/admin/users/UserDialogs';
import { UserFilters } from '../../components/admin/users/UserFilters';
import { UsersTable } from '../../components/admin/users/UsersTable';
import { useUserBulkDelete } from '../../components/admin/users/useUserBulkDelete';
import { useUsersList } from '../../components/admin/users/useUsersList';
import { Button } from '../../components/ui';
import { usePageAlert } from '../../hooks/usePageAlert';
import { useRangeSelection } from '../../hooks/useRangeSelection';

export default function AdminUsers() {
  const { refreshPendingCount } = useAdminLayout();
  const list = useUsersList();
  const selection = useRangeSelection(
    list.visibleUsers.map((u) => u.id),
    list.filterKey,
  );
  const pageAlert = usePageAlert();
  const bulkDelete = useUserBulkDelete(list, selection, pageAlert, refreshPendingCount);
  const [dialog, setDialog] = useState<UserDialog>(null);

  return (
    <AdminSection
      alert={pageAlert}
      bulkBarSpace={selection.selectedIds.size > 0}
      toolbarStart={<UserFilters filters={list.filters} />}
      toolbarEnd={
        <Button
          variant="primary"
          size="sm"
          icon="person_add"
          onClick={() => setDialog({ type: 'create' })}
        >
          Create user
        </Button>
      }
    >
      <UserDialogs
        dialog={dialog}
        onClose={() => setDialog(null)}
        list={list}
        selection={selection}
        onDeleted={refreshPendingCount}
      />
      <UsersTable list={list} selection={selection} onOpenDialog={setDialog} />
      <UserBulkActions selection={selection} bulkDelete={bulkDelete} />
    </AdminSection>
  );
}
