/*
The recycle bin's actions: restore a document (asking for a project when its
own is gone), restore a project, delete items permanently, and restore or
delete several documents at once. Keeps the action waiting for confirmation
and whether one is running.
*/

import { useState } from 'react';
import type { AdminProject } from '../../../api/projects';
import {
  permanentlyDeleteDocument,
  permanentlyDeleteProject,
  restoreDocument,
  restoreProject,
  type DeletedDocument,
  type DeletedProject,
} from '../../../api/recycleBin';
import type { PageAlert } from '../../../hooks/usePageAlert';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { formatCountLabel } from '../../../utils/format';

export type PendingAction =
  | { type: 'restore-document-choice'; document: DeletedDocument }
  | { type: 'purge-document'; document: DeletedDocument }
  | { type: 'restore-project'; project: DeletedProject }
  | { type: 'purge-project'; project: DeletedProject }
  | { type: 'bulk-purge'; ids: string[] }
  | null;

export type RecycleBinActions = ReturnType<typeof useRecycleBinActions>;

interface RecycleBinActionsOptions {
  documents: DeletedDocument[];
  activeProjects: AdminProject[];
  selection: RangeSelection;
  pageAlert: PageAlert;
  /** Reloads the lists; closes the opened project if it was just removed. */
  reloadAfterAction: (removedProjectId?: string) => void;
}

export function useRecycleBinActions({
  documents,
  activeProjects,
  selection,
  pageAlert,
  reloadAfterAction,
}: RecycleBinActionsOptions) {
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [isActing, setIsActing] = useState(false);
  const [isBulkRunning, setIsBulkRunning] = useState(false);

  const handleRestoreDocument = async (doc: DeletedDocument) => {
    if (!doc.restorable) return;
    if (doc.requiresProjectChoice) {
      setSelectedProjectId('');
      setPendingAction({ type: 'restore-document-choice', document: doc });
      return;
    }

    setIsActing(true);
    pageAlert.show(null);
    try {
      await restoreDocument(doc.id);
      pageAlert.show({
        tone: 'success',
        message: `"${doc.originalFilename}" was restored to ${doc.projectName}.`,
      });
      selection.retain(
        Array.from(selection.selectedIds).filter((id) => id !== doc.id),
      );
      reloadAfterAction();
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Action failed',
      });
    } finally {
      setIsActing(false);
    }
  };

  const handleConfirm = async () => {
    if (!pendingAction) return;
    setIsActing(true);
    pageAlert.show(null);

    try {
      if (pendingAction.type === 'restore-document-choice') {
        const doc = pendingAction.document;
        await restoreDocument(doc.id, selectedProjectId);
        const chosenProject = activeProjects.find((p) => p.id === selectedProjectId);
        pageAlert.show({
          tone: 'success',
          message: `"${doc.originalFilename}" was restored to ${chosenProject?.name ?? 'project'}.`,
        });
        selection.retain(
          Array.from(selection.selectedIds).filter((id) => id !== doc.id),
        );
        setPendingAction(null);
        reloadAfterAction();
      } else if (pendingAction.type === 'purge-document') {
        const doc = pendingAction.document;
        await permanentlyDeleteDocument(doc.id);
        selection.retain(
          Array.from(selection.selectedIds).filter((id) => id !== doc.id),
        );
        setPendingAction(null);
        reloadAfterAction();
      } else if (pendingAction.type === 'restore-project') {
        const proj = pendingAction.project;
        await restoreProject(proj.id);
        pageAlert.show({
          tone: 'success',
          message: `"${proj.name}" was restored.`,
        });
        setPendingAction(null);
        reloadAfterAction(proj.id);
      } else if (pendingAction.type === 'purge-project') {
        const proj = pendingAction.project;
        await permanentlyDeleteProject(proj.id);
        setPendingAction(null);
        reloadAfterAction(proj.id);
      } else if (pendingAction.type === 'bulk-purge') {
        let failedCount = 0;
        const failedIds: string[] = [];
        for (const id of pendingAction.ids) {
          try {
            await permanentlyDeleteDocument(id);
          } catch {
            failedCount++;
            failedIds.push(id);
          }
        }
        selection.retain(failedIds);
        if (failedCount > 0) {
          pageAlert.show({
            tone: 'warning',
            message: `${formatCountLabel(failedCount, 'document', 'documents')} couldn't be deleted.`,
          });
        }
        setPendingAction(null);
        reloadAfterAction();
      }
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Action failed',
      });
      setPendingAction(null);
    } finally {
      setIsActing(false);
    }
  };

  const handleBulkRestore = async () => {
    const selectedDocs = documents.filter((d) => selection.selectedIds.has(d.id));
    const restorableNow = selectedDocs.filter(
      (d) => d.restorable && !d.requiresProjectChoice,
    );
    const skipped = selectedDocs.filter(
      (d) => !d.restorable || d.requiresProjectChoice,
    );

    if (restorableNow.length === 0) {
      const names = skipped.map((d) => `"${d.originalFilename}"`).join(', ');
      pageAlert.show({
        tone: 'warning',
        message: `None of the selected documents can be restored in bulk: ${names}. Restore them one at a time to choose a project, or restore their whole project.`,
      });
      return;
    }

    setIsBulkRunning(true);
    pageAlert.show(null);
    let restoredCount = 0;
    let failedCount = 0;
    const failedIds: string[] = [];

    for (const doc of restorableNow) {
      try {
        await restoreDocument(doc.id);
        restoredCount++;
      } catch {
        failedCount++;
        failedIds.push(doc.id);
      }
    }

    const skippedIds = skipped.map((d) => d.id);
    selection.retain([...skippedIds, ...failedIds]);
    reloadAfterAction();

    if (skipped.length === 0 && failedCount === 0) {
      pageAlert.show({
        tone: 'success',
        message: `Restored ${formatCountLabel(restoredCount, 'document', 'documents')}.`,
      });
    } else {
      const parts: string[] = [];
      if (restoredCount > 0) {
        parts.push(`Restored ${formatCountLabel(restoredCount, 'document', 'documents')}.`);
      }
      if (skipped.length > 0) {
        const skippedNames = skipped.map((d) => `"${d.originalFilename}"`).join(', ');
        parts.push(`Skipped ${skippedNames}: restore these one at a time to choose a project, or restore their whole project.`);
      }
      if (failedCount > 0) {
        parts.push(`${formatCountLabel(failedCount, 'document', 'documents')} couldn't be restored.`);
      }
      pageAlert.show({
        tone: 'warning',
        message: parts.join(' '),
      });
    }

    setIsBulkRunning(false);
  };

  return {
    pendingAction,
    setPendingAction,
    selectedProjectId,
    setSelectedProjectId,
    isActing,
    isBulkRunning,
    handleRestoreDocument,
    handleConfirm,
    handleBulkRestore,
  };
}
