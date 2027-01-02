/*
Admin tab for account requests. Switch between pending and rejected users to
approve, reject or delete them, one at a time or in bulk. The sections and
their logic live in components/admin/pending.
*/

import { AdminSection } from '../../components/admin/frame/AdminSection';
import { useAdminLayout } from '../../components/admin/frame/adminLayoutContext';
import { RequestBulkActions } from '../../components/admin/pending/RequestBulkActions';
import { RequestDialogs } from '../../components/admin/pending/RequestDialogs';
import { RequestsTable } from '../../components/admin/pending/RequestsTable';
import { usePendingRequests } from '../../components/admin/pending/usePendingRequests';
import { useRequestActions } from '../../components/admin/pending/useRequestActions';
import { SegmentedControl } from '../../components/ui';
import { usePageAlert } from '../../hooks/usePageAlert';
import { useRangeSelection } from '../../hooks/useRangeSelection';

export default function AdminPending() {
  const { refreshPendingCount } = useAdminLayout();
  const requests = usePendingRequests();
  const selection = useRangeSelection(
    requests.shown.map((u) => u.id),
    requests.tab,
  );
  const pageAlert = usePageAlert();
  const actions = useRequestActions(requests, selection, pageAlert, refreshPendingCount);

  return (
    <AdminSection
      alert={pageAlert}
      bulkBarSpace={selection.selectedIds.size > 0}
      toolbarStart={
        <SegmentedControl
          label="Request status"
          idPrefix="pending"
          value={requests.tab}
          onChange={requests.setTab}
          items={[
            { value: 'pending', label: 'Pending', count: requests.pending.length },
            { value: 'rejected', label: 'Rejected', count: requests.rejected.length },
          ]}
        />
      }
    >
      <RequestsTable requests={requests} selection={selection} actions={actions} />
      <RequestBulkActions tab={requests.tab} selection={selection} actions={actions} />
      <RequestDialogs actions={actions} selectedCount={selection.selectedIds.size} />
    </AdminSection>
  );
}
