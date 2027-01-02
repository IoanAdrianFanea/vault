/*
Admin tab for the recycle bin, covering deleted documents and deleted projects.
Items can be restored (asking which project when the original is gone) or
deleted permanently, one at a time or in bulk. The sections and their logic
live in components/admin/recycle-bin.
*/

import { AdminSection } from '../../components/admin/frame/AdminSection';
import { DeletedProjectView } from '../../components/admin/recycle-bin/DeletedProjectView';
import { RecycleBinDialogs } from '../../components/admin/recycle-bin/RecycleBinDialogs';
import { RecycleBinList } from '../../components/admin/recycle-bin/RecycleBinList';
import { useRecycleBinActions } from '../../components/admin/recycle-bin/useRecycleBinActions';
import { useRecycleBinContents } from '../../components/admin/recycle-bin/useRecycleBinContents';
import { Button, SegmentedControl } from '../../components/ui';
import { usePageAlert } from '../../hooks/usePageAlert';
import { useRangeSelection } from '../../hooks/useRangeSelection';

export default function AdminRecycleBin() {
  const pageAlert = usePageAlert();
  const contents = useRecycleBinContents(pageAlert);
  const selection = useRangeSelection(
    contents.documents.map((d) => d.id),
    contents.tab,
  );
  const actions = useRecycleBinActions({
    documents: contents.documents,
    activeProjects: contents.activeProjects,
    selection,
    pageAlert,
    reloadAfterAction: contents.reloadAfterAction,
  });
  const opened = contents.openedProject;

  return (
    <AdminSection
      // The opened project shows the message below its own header.
      alert={opened ? undefined : pageAlert}
      bulkBarSpace={!opened && contents.tab === 'documents' && selection.selectedIds.size > 0}
      toolbarStart={
        !opened && (
          <SegmentedControl
            label="Recycle bin contents"
            idPrefix="recycle-bin"
            value={contents.tab}
            onChange={contents.setTab}
            items={[
              { value: 'documents', label: 'Documents', count: contents.documents.length },
              { value: 'projects', label: 'Projects', count: contents.deletedProjects.length },
            ]}
          />
        )
      }
      toolbarEnd={
        !opened && (
          <Button
            variant="secondary"
            size="sm"
            icon="refresh"
            onClick={contents.refresh}
            disabled={contents.isLoading}
          >
            Refresh
          </Button>
        )
      }
    >
      {opened ? (
        <DeletedProjectView
          project={opened}
          documents={contents.projectDocuments}
          isLoading={contents.isLoadingProjectDocuments}
          pageAlert={pageAlert}
          onBack={contents.closeProject}
          onRestore={() => actions.setPendingAction({ type: 'restore-project', project: opened })}
          onDelete={() => actions.setPendingAction({ type: 'purge-project', project: opened })}
        />
      ) : (
        <RecycleBinList contents={contents} selection={selection} actions={actions} />
      )}

      <RecycleBinDialogs
        pendingAction={actions.pendingAction}
        isActing={actions.isActing}
        activeProjects={contents.activeProjects}
        selectedProjectId={actions.selectedProjectId}
        setSelectedProjectId={actions.setSelectedProjectId}
        onConfirm={actions.handleConfirm}
        onCancel={() => actions.setPendingAction(null)}
      />
    </AdminSection>
  );
}
