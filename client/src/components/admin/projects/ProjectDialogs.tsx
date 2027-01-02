/*
The dialogs for projects: create, rename, manage members, archive and delete.
Only one is open at a time.
*/

import type { AdminProject } from '../../../api/projects';
import { ArchiveProjectModal } from './ArchiveProjectModal';
import { CreateProjectModal } from './CreateProjectModal';
import { DeleteProjectModal } from './DeleteProjectModal';
import { ManageMembersModal } from './ManageMembersModal';
import { RenameProjectModal } from './RenameProjectModal';
import type { ProjectsList } from './useProjectsList';

export type ProjectDialog =
  | { type: 'create' }
  | { type: 'rename' | 'members' | 'archive' | 'delete'; project: AdminProject }
  | null;

interface ProjectDialogsProps {
  dialog: ProjectDialog;
  onClose: () => void;
  list: ProjectsList;
}

export function ProjectDialogs({ dialog, onClose, list }: ProjectDialogsProps) {
  const projectFor = (type: 'rename' | 'members' | 'archive' | 'delete') =>
    dialog?.type === type ? dialog.project : null;
  const renaming = projectFor('rename');
  const deleting = projectFor('delete');
  const managing = projectFor('members');
  const archiving = projectFor('archive');

  return (
    <>
      <RenameProjectModal
        isOpen={renaming !== null}
        projectId={renaming?.id ?? ''}
        currentName={renaming?.name ?? ''}
        onClose={onClose}
        onRenamed={list.renameProject}
      />
      <DeleteProjectModal
        isOpen={deleting !== null}
        projectId={deleting?.id ?? ''}
        projectName={deleting?.name ?? ''}
        onClose={onClose}
        onDeleted={list.removeProject}
      />
      <CreateProjectModal
        isOpen={dialog?.type === 'create'}
        onClose={onClose}
        onCreated={list.addProject}
      />
      <ManageMembersModal
        isOpen={managing !== null}
        projectId={managing?.id ?? ''}
        projectName={managing?.name ?? ''}
        onClose={onClose}
        onMembersUpdated={list.addMembers}
      />
      <ArchiveProjectModal
        isOpen={archiving !== null}
        projectId={archiving?.id ?? ''}
        projectName={archiving?.name ?? ''}
        onClose={onClose}
        onArchived={list.removeProject}
      />
    </>
  );
}
