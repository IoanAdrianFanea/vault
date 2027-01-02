/*
The dialogs that confirm restoring an archived project or moving it to the
recycle bin.
*/

import { ConfirmDialog } from '../../ui';
import type { ArchiveActions } from './useArchiveActions';

export function ArchiveDialogs({ actions }: { actions: ArchiveActions }) {
  const { pendingAction } = actions;
  const name = pendingAction?.project.name;
  return (
    <>
      <ConfirmDialog
        isOpen={pendingAction?.type === 'restore'}
        tone="default"
        title="Restore project?"
        confirmLabel="Restore"
        isConfirming={actions.isActing}
        onConfirm={actions.confirm}
        onCancel={actions.cancel}
        message={
          <p>
            Restore "{name}"? Files are extracted and the project becomes active again. Large
            projects can take a few minutes.
          </p>
        }
      />

      <ConfirmDialog
        isOpen={pendingAction?.type === 'delete'}
        title="Delete project?"
        confirmLabel="Delete"
        isConfirming={actions.isActing}
        onConfirm={actions.confirm}
        onCancel={actions.cancel}
        message={<p>Move "{name}" to the recycle bin? It can be restored for 30 days.</p>}
      />
    </>
  );
}
