/*
The archived projects table, with the load error above it, or an empty state
when nothing is archived or nothing matches the search. A project shows a badge
while an archive operation is running on it, and its actions are disabled.
*/

import type { ArchivedProject } from '../../../api/archive';
import { formatCount, formatDate, formatFileSize } from '../../../utils/format';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  InlineAlert,
  TableCell,
  TableHeaderCell,
  TableRow,
  TextAction,
  TextActionGroup,
} from '../../ui';
import type { ArchiveActions } from './useArchiveActions';
import type { ArchivedProjects } from './useArchivedProjects';

const OPERATION_LABELS: Record<string, string> = {
  ARCHIVING: 'Archiving…',
  UNARCHIVING: 'Restoring…',
  DELETING: 'Deleting…',
};

interface ArchivedProjectsTableProps {
  archive: ArchivedProjects;
  actions: ArchiveActions;
}

export function ArchivedProjectsTable({ archive, actions }: ArchivedProjectsTableProps) {
  return (
    <>
      {archive.error && <InlineAlert tone="error">{archive.error}</InlineAlert>}
      <ArchiveContent archive={archive} actions={actions} />
    </>
  );
}

function ArchiveContent({ archive, actions }: ArchivedProjectsTableProps) {
  const { projects, visibleProjects, isLoading, error } = archive;

  // Nothing loaded yet, or the first load failed and the error shows above.
  if (projects.length === 0 && (isLoading || error)) return null;
  if (projects.length === 0) {
    return (
      <EmptyState
        icon="inventory_2"
        title="No archived projects"
        description="Archive a completed project from the Projects tab to free up the working view."
      />
    );
  }
  if (!error && visibleProjects.length === 0) {
    return (
      <EmptyState
        icon="search_off"
        title={`No archived projects match "${archive.search.trim()}"`}
        action={
          <Button variant="secondary" size="sm" onClick={() => archive.setSearch('')}>
            Clear search
          </Button>
        }
      />
    );
  }

  return (
    <DataTable
      label="Archived projects"
      fixed
      tableClassName="max-lg:min-w-[920px] touch:min-w-[920px]"
      busy={isLoading && projects.length > 0}
    >
      <thead>
        <TableRow>
          <TableHeaderCell>Project</TableHeaderCell>
          <TableHeaderCell className="w-[180px]">Archived</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[96px]">
            Documents
          </TableHeaderCell>
          <TableHeaderCell align="end" className="w-[88px]">
            Members
          </TableHeaderCell>
          <TableHeaderCell align="end" className="w-[90px]">
            Size
          </TableHeaderCell>
          <TableHeaderCell align="end" className="w-[260px]">
            Actions
          </TableHeaderCell>
        </TableRow>
      </thead>
      <tbody>
        {visibleProjects.map((project) => (
          <ArchivedProjectRow key={project.id} project={project} actions={actions} />
        ))}
      </tbody>
    </DataTable>
  );
}

interface ArchivedProjectRowProps {
  project: ArchivedProject;
  actions: ArchiveActions;
}

function ArchivedProjectRow({ project, actions }: ArchivedProjectRowProps) {
  const isBusy = Boolean(project.operation) || actions.isActing;
  const isDownloading = actions.downloadingId === project.id;
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="truncate font-medium text-ink" title={project.name}>
            {project.name}
          </span>
          {project.operation && (
            <Badge tone="amber">{OPERATION_LABELS[project.operation] ?? project.operation}</Badge>
          )}
        </div>
      </TableCell>
      <TableCell>
        <span className="whitespace-nowrap text-small text-ink tabular-nums">
          {formatDate(project.archivedAt)}
        </span>
        {(project.archivedByName || project.archivedByEmail) && (
          <span className="block text-small text-ink-muted">
            by {project.archivedByName ?? project.archivedByEmail}
          </span>
        )}
      </TableCell>
      <TableCell align="end">
        <span className="text-small text-ink-muted tabular-nums">
          {formatCount(project.documentCount)}
        </span>
      </TableCell>
      <TableCell align="end">
        <span className="text-small text-ink-muted tabular-nums">
          {formatCount(project.memberCount)}
        </span>
      </TableCell>
      <TableCell align="end">
        <span className="text-small text-ink-muted tabular-nums">
          {project.archiveSizeBytes > 0 ? formatFileSize(project.archiveSizeBytes) : '—'}
        </span>
      </TableCell>
      <TableCell align="end">
        <TextActionGroup>
          <TextAction
            tone="accent"
            disabled={isBusy || isDownloading}
            onClick={() => actions.download(project)}
          >
            {isDownloading ? 'Downloading…' : 'Download ZIP'}
          </TextAction>
          <TextAction
            tone="accent"
            disabled={isBusy}
            onClick={() => actions.ask({ type: 'restore', project })}
          >
            Restore
          </TextAction>
          <TextAction
            tone="danger"
            disabled={isBusy}
            onClick={() => actions.ask({ type: 'delete', project })}
          >
            Delete
          </TextAction>
        </TextActionGroup>
      </TableCell>
    </TableRow>
  );
}
