/*
The recycle bin's main view: the load error, an empty state when nothing is
deleted, and the deleted documents or deleted projects table, with the bulk
bar for ticked documents.
*/

import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { BulkBar, EmptyState, InlineAlert } from '../../ui';
import { DeletedDocumentsTable } from './DeletedDocumentsTable';
import { DeletedProjectsTable } from './DeletedProjectsTable';
import type { RecycleBinActions } from './useRecycleBinActions';
import type { RecycleBinContents } from './useRecycleBinContents';

interface RecycleBinListProps {
  contents: RecycleBinContents;
  selection: RangeSelection;
  actions: RecycleBinActions;
}

export function RecycleBinList({ contents, selection, actions }: RecycleBinListProps) {
  const { tab, isLoading, error } = contents;
  // The first load failed, so there is nothing to show under the error.
  const loadFailed =
    Boolean(error) && contents.documents.length === 0 && contents.deletedProjects.length === 0;
  return (
    <>
      {error && <InlineAlert tone="error">{error}</InlineAlert>}

      {loadFailed ? null : contents.isBinEmpty ? (
        <EmptyState
          className="rounded border border-line"
          icon="delete"
          title="Recycle bin is empty"
          description="Deleted documents and projects stay here for 30 days before they're permanently removed."
        />
      ) : tab === 'documents' ? (
        <DeletedDocumentsTable
          documents={contents.documents}
          isLoading={isLoading}
          selection={selection}
          isActing={actions.isActing}
          onRestore={actions.handleRestoreDocument}
          onDelete={(doc) => actions.setPendingAction({ type: 'purge-document', document: doc })}
        />
      ) : (
        <DeletedProjectsTable
          projects={contents.deletedProjects}
          isLoading={isLoading}
          onOpen={contents.openProject}
          onRestore={(project) => actions.setPendingAction({ type: 'restore-project', project })}
          onDelete={(project) => actions.setPendingAction({ type: 'purge-project', project })}
        />
      )}

      {tab === 'documents' && selection.selectedIds.size > 0 && (
        <BulkBar
          selectedCount={selection.selectedIds.size}
          busy={actions.isBulkRunning || actions.isActing}
          onClear={selection.clear}
          actions={[
            {
              key: 'restore',
              label: 'Restore selected',
              icon: 'restore_from_trash',
              onClick: actions.handleBulkRestore,
            },
            {
              key: 'purge',
              label: 'Delete permanently',
              icon: 'delete_forever',
              onClick: () =>
                actions.setPendingAction({ type: 'bulk-purge', ids: [...selection.selectedIds] }),
            },
          ]}
        />
      )}
    </>
  );
}
