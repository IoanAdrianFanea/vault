/*
The projects table, with the load error and Try again above it, or an empty
state when there are no projects or none match the search. Each row can manage
members, rename, archive or delete the project.
*/

import type { AdminProject } from '../../../api/projects';
import { formatCount, formatDate } from '../../../utils/format';
import {
  Button,
  DataTable,
  EmptyState,
  IconButton,
  InlineAlert,
  TableCell,
  TableHeaderCell,
  TableRow,
} from '../../ui';
import type { ProjectDialog } from './ProjectDialogs';
import type { ProjectsList } from './useProjectsList';

interface ProjectsTableProps {
  list: ProjectsList;
  onOpenDialog: (dialog: ProjectDialog) => void;
}

export function ProjectsTable({ list, onOpenDialog }: ProjectsTableProps) {
  return (
    <>
      {list.error && (
        <div className="flex flex-col items-start gap-2">
          <InlineAlert tone="error">
            <p className="font-medium">Couldn't load projects.</p>
            <p>{list.error}</p>
          </InlineAlert>
          <Button variant="secondary" size="sm" icon="refresh" onClick={list.reload}>
            Try again
          </Button>
        </div>
      )}
      <ProjectsContent list={list} onOpenDialog={onOpenDialog} />
    </>
  );
}

function ProjectsContent({ list, onOpenDialog }: ProjectsTableProps) {
  const { projects, visibleProjects, isLoading, error } = list;

  // Nothing loaded yet, or the first load failed and the error shows above.
  if (projects.length === 0 && (isLoading || error)) return null;
  if (projects.length === 0) {
    return (
      <EmptyState
        className="rounded border border-line"
        icon="folder"
        title="No projects yet"
        description="Create a project, then add members so they can upload documents."
        action={
          <Button
            variant="primary"
            size="sm"
            icon="add"
            onClick={() => onOpenDialog({ type: 'create' })}
          >
            New project
          </Button>
        }
      />
    );
  }
  if (!error && visibleProjects.length === 0) {
    return (
      <EmptyState
        className="rounded border border-line"
        icon="search_off"
        title={`No projects match "${list.search.trim()}"`}
        action={
          <Button variant="secondary" size="sm" onClick={() => list.setSearch('')}>
            Clear search
          </Button>
        }
      />
    );
  }

  return (
    <DataTable
      label="Projects"
      fixed
      busy={isLoading && projects.length > 0}
      tableClassName="max-lg:min-w-[640px] touch:min-w-[640px]"
    >
      <thead>
        <TableRow>
          <TableHeaderCell>Project name</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[100px]">
            Members
          </TableHeaderCell>
          <TableHeaderCell className="w-[130px]">Created</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[152px] touch:w-[200px]">
            Actions
          </TableHeaderCell>
        </TableRow>
      </thead>
      <tbody>
        {visibleProjects.map((project) => (
          <ProjectRow key={project.id} project={project} onOpenDialog={onOpenDialog} />
        ))}
      </tbody>
    </DataTable>
  );
}

interface ProjectRowProps {
  project: AdminProject;
  onOpenDialog: (dialog: ProjectDialog) => void;
}

function ProjectRow({ project, onOpenDialog }: ProjectRowProps) {
  return (
    <TableRow>
      <TableCell>
        <span className="block truncate font-medium text-ink" title={project.name}>
          {project.name}
        </span>
      </TableCell>
      <TableCell align="end">
        <span className="text-small text-ink-muted tabular-nums">
          {formatCount(project._count.memberships)}
        </span>
      </TableCell>
      <TableCell>
        <span className="whitespace-nowrap text-small text-ink-muted tabular-nums">
          {formatDate(project.createdAt)}
        </span>
      </TableCell>
      <TableCell align="end">
        <div className="inline-flex items-center gap-0.5">
          <IconButton
            size="sm"
            icon="group"
            label={`Manage members of ${project.name}`}
            onClick={() => onOpenDialog({ type: 'members', project })}
          />
          <IconButton
            size="sm"
            icon="edit"
            label={`Rename ${project.name}`}
            onClick={() => onOpenDialog({ type: 'rename', project })}
          />
          <IconButton
            size="sm"
            icon="inventory_2"
            label={`Archive ${project.name}`}
            onClick={() => onOpenDialog({ type: 'archive', project })}
          />
          <IconButton
            size="sm"
            icon="delete"
            label={`Delete ${project.name}`}
            onClick={() => onOpenDialog({ type: 'delete', project })}
          />
        </div>
      </TableCell>
    </TableRow>
  );
}
