/*
The recycle bin's Projects tab: deleted projects with their document count, who
deleted them and when they expire. Each can be opened to see its documents,
restored or deleted permanently.
*/

import type { DeletedProject } from '../../../api/recycleBin';
import {
  Badge,
  DataTable,
  EmptyState,
  TableCell,
  TableHeaderCell,
  TableRow,
  TextAction,
  getTabId,
  getTabPanelId,
} from '../../ui';
import { formatCount, formatDate } from '../../../utils/format';
import { getExpiryDisplay } from './recycleBinExpiry';

interface DeletedProjectsTableProps {
  projects: DeletedProject[];
  isLoading: boolean;
  onOpen: (project: DeletedProject) => void;
  onRestore: (project: DeletedProject) => void;
  onDelete: (project: DeletedProject) => void;
}

export function DeletedProjectsTable({
  projects,
  isLoading,
  onOpen,
  onRestore,
  onDelete,
}: DeletedProjectsTableProps) {
  return (
      <div
        role="tabpanel"
        id={getTabPanelId('recycle-bin', 'projects')}
        aria-labelledby={getTabId('recycle-bin', 'projects')}
      >
        {isLoading && projects.length === 0 ? null : projects.length === 0 ? (
          <EmptyState
            icon="folder_delete"
            title="No deleted projects"
          />
        ) : (
          <DataTable
            label="Deleted projects"
            fixed
            busy={isLoading}
            tableClassName="max-lg:min-w-[860px] touch:min-w-[860px]"
          >
            <thead>
              <TableRow>
                <TableHeaderCell>Project</TableHeaderCell>
                <TableHeaderCell align="end" className="w-[100px]">
                  Documents
                </TableHeaderCell>
                <TableHeaderCell>Deleted by</TableHeaderCell>
                <TableHeaderCell className="w-[110px]">
                  Deleted
                </TableHeaderCell>
                <TableHeaderCell className="w-[100px]">
                  Expires
                </TableHeaderCell>
                <TableHeaderCell align="end" className="w-[200px]">
                  Actions
                </TableHeaderCell>
              </TableRow>
            </thead>
            <tbody>
              {projects.map((proj) => {
                const exp = getExpiryDisplay(proj.daysRemaining);

                return (
                  <TableRow
                    key={proj.id}
                    onClick={() => onOpen(proj)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span
                          className="truncate font-medium text-ink"
                          title={proj.name}
                        >
                          {proj.name}
                        </span>
                        {proj.isArchived && (
                          <Badge
                            tone="slate"
                            title="Stored in the project archive – restore the whole project"
                          >
                            Archived
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell align="end">
                      <span className="text-small text-ink-muted tabular-nums">
                        {formatCount(proj.documentCount)}
                      </span>
                    </TableCell>
                    <TableCell className="truncate">
                      {proj.deletedByName ?? proj.deletedByEmail ?? '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-small text-ink-muted tabular-nums">
                      {formatDate(proj.deletedAt)}
                    </TableCell>
                    <TableCell>
                      {exp.tone ? (
                        <Badge tone={exp.tone}>{exp.label}</Badge>
                      ) : (
                        <span className="text-small text-ink-muted tabular-nums">
                          {exp.label}
                        </span>
                      )}
                    </TableCell>
                    <TableCell
                      align="end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <TextAction
                          tone="accent"
                          onClick={() => onOpen(proj)}
                        >
                          View
                        </TextAction>
                        <span
                          className="text-small text-line-strong"
                          aria-hidden="true"
                        >
                          /
                        </span>
                        <TextAction
                          tone="accent"
                          onClick={() => onRestore(proj)}
                        >
                          Restore
                        </TextAction>
                        <span
                          className="text-small text-line-strong"
                          aria-hidden="true"
                        >
                          /
                        </span>
                        <TextAction
                          tone="danger"
                          onClick={() => onDelete(proj)}
                        >
                          Delete
                        </TextAction>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </DataTable>
        )}
      </div>
  );
}
