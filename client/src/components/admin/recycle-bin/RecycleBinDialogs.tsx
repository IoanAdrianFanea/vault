/*
The recycle bin's dialogs: choose a project to restore a document into, and
confirm restoring a project or deleting items permanently.
*/

import type { AdminProject } from '../../../api/projects';
import {
  Button,
  ConfirmDialog,
  FormField,
  InlineAlert,
  Modal,
  Select,
} from '../../ui';
import { formatCountLabel } from '../../../utils/format';
import type { PendingAction } from './useRecycleBinActions';

interface RecycleBinDialogsProps {
  pendingAction: PendingAction;
  isActing: boolean;
  activeProjects: AdminProject[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RecycleBinDialogs({
  pendingAction,
  isActing,
  activeProjects,
  selectedProjectId,
  setSelectedProjectId,
  onConfirm,
  onCancel,
}: RecycleBinDialogsProps) {
  return (
    <>
        {pendingAction?.type === 'restore-document-choice' && (
          <Modal
            isOpen
            onClose={onCancel}
            size="sm"
            title="Restore to which project?"
            closeDisabled={isActing}
            footer={
              <>
                <Button
                  variant="secondary"
                  onClick={onCancel}
                  disabled={isActing}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  loading={isActing}
                  disabled={!selectedProjectId}
                  onClick={onConfirm}
                >
                  Restore
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <p className="text-body text-ink-body">
                "{pendingAction.document.originalFilename}" — The original project
                has been deleted or archived.
              </p>
              <FormField label="Project" htmlFor="restore-target-project">
                <Select
                  id="restore-target-project"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  disabled={isActing || activeProjects.length === 0}
                >
                  <option value="">Choose a project</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              {activeProjects.length === 0 && (
                <InlineAlert tone="info">
                  There are no active projects to restore into. Create a project
                  first.
                </InlineAlert>
              )}
            </div>
          </Modal>
        )}

        <ConfirmDialog
          isOpen={pendingAction?.type === 'purge-document'}
          title="Delete permanently?"
          confirmLabel="Delete permanently"
          isConfirming={isActing}
          onConfirm={onConfirm}
          onCancel={onCancel}
          message={
            pendingAction?.type === 'purge-document'
              ? `Permanently delete "${pendingAction.document.originalFilename}"? This can't be undone.`
              : ''
          }
        />

        <ConfirmDialog
          isOpen={pendingAction?.type === 'purge-project'}
          title="Delete permanently?"
          confirmLabel="Delete permanently"
          isConfirming={isActing}
          onConfirm={onConfirm}
          onCancel={onCancel}
          message={
            pendingAction?.type === 'purge-project'
              ? `Permanently delete "${pendingAction.project.name}" and its ${formatCountLabel(
                  pendingAction.project.documentCount,
                  'document',
                  'documents',
                )}? This can't be undone.`
              : ''
          }
        />

        <ConfirmDialog
          isOpen={pendingAction?.type === 'restore-project'}
          tone="default"
          title="Restore project?"
          confirmLabel="Restore"
          isConfirming={isActing}
          onConfirm={onConfirm}
          onCancel={onCancel}
          message={
            pendingAction?.type === 'restore-project'
              ? `"${pendingAction.project.name}" and the documents that were active when it was deleted will be restored.`
              : ''
          }
        />

        <ConfirmDialog
          isOpen={pendingAction?.type === 'bulk-purge'}
          title={
            pendingAction?.type === 'bulk-purge'
              ? `Delete ${formatCountLabel(pendingAction.ids.length, 'document', 'documents')} permanently?`
              : ''
          }
          confirmLabel="Delete permanently"
          isConfirming={isActing}
          onConfirm={onConfirm}
          onCancel={onCancel}
          message={<p>This can't be undone.</p>}
        />
    </>
  );
}
