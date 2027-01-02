/*
The archived projects' actions: download a project's ZIP, and restore it or
move it to the recycle bin after a confirm dialog. The result shows in the
page alert.
*/

import { useState } from 'react';
import {
  deleteArchivedProject,
  downloadProjectArchive,
  unarchiveProject,
  type ArchivedProject,
} from '../../../api/archive';
import type { PageAlert } from '../../../hooks/usePageAlert';
import { formatCountLabel } from '../../../utils/format';
import { beginSave, describeSaveResult } from '../../../utils/saveFile';
import type { ArchivedProjects } from './useArchivedProjects';

export type ArchiveAction = { type: 'restore' | 'delete'; project: ArchivedProject };

export type ArchiveActions = ReturnType<typeof useArchiveActions>;

export function useArchiveActions(archive: ArchivedProjects, pageAlert: PageAlert) {
  const [pendingAction, setPendingAction] = useState<ArchiveAction | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const download = async (project: ArchivedProject) => {
    const target = beginSave();
    setDownloadingId(project.id);
    pageAlert.show(null);
    try {
      const result = await downloadProjectArchive(project.id, project.name, { target });
      pageAlert.show(describeSaveResult(result));
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: `Couldn't download the archive. ${err instanceof Error ? err.message : ''}`.trim(),
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const confirm = async () => {
    if (!pendingAction) return;
    setIsActing(true);
    pageAlert.show(null);
    const { project } = pendingAction;

    try {
      if (pendingAction.type === 'restore') {
        const res = await unarchiveProject(project.id);
        archive.removeProject(project.id);
        const restored = `Restored "${project.name}" with ${formatCountLabel(
          res.restoredDocuments,
          'document',
          'documents',
        )}.`;
        if (res.missingDocuments && res.missingDocuments.length > 0) {
          const names = res.missingDocuments.map((d) => `"${d.originalFilename}"`).join(', ');
          pageAlert.show({
            tone: 'warning',
            message: `${restored} These files were missing from storage: ${names}.`,
          });
        } else {
          pageAlert.show({ tone: 'success', message: restored });
        }
      } else {
        await deleteArchivedProject(project.id);
        archive.removeProject(project.id);
        pageAlert.show({ tone: 'success', message: `"${project.name}" moved to the recycle bin.` });
      }
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Action failed. Try again.',
      });
    } finally {
      setIsActing(false);
      setPendingAction(null);
    }
  };

  return {
    pendingAction,
    ask: setPendingAction,
    cancel: () => setPendingAction(null),
    confirm,
    isActing,
    downloadingId,
    download,
  };
}
