/*
The recycle bin's Documents tab: deleted documents with their project, who
deleted them and when they expire. Rows can be selected for bulk actions, and
each can be restored or deleted permanently.
*/

import type { DeletedDocument } from '../../../api/recycleBin';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import {
  Badge,
  Checkbox,
  DataTable,
  EmptyState,
  TableCell,
  TableHeaderCell,
  TableRow,
  TextAction,
  getTabId,
  getTabPanelId,
} from '../../ui';
import { formatDate, formatFileSize } from '../../../utils/format';
import { getExpiryDisplay } from './recycleBinExpiry';

interface DeletedDocumentsTableProps {
  documents: DeletedDocument[];
  isLoading: boolean;
  selection: RangeSelection;
  isActing: boolean;
  onRestore: (doc: DeletedDocument) => void;
  onDelete: (doc: DeletedDocument) => void;
}

export function DeletedDocumentsTable({
  documents,
  isLoading,
  selection,
  isActing,
  onRestore,
  onDelete,
}: DeletedDocumentsTableProps) {
  return (
      <div
        role="tabpanel"
        id={getTabPanelId('recycle-bin', 'documents')}
        aria-labelledby={getTabId('recycle-bin', 'documents')}
      >
        {isLoading && documents.length === 0 ? null : documents.length === 0 ? (
          <EmptyState
            icon="description"
            title="No deleted documents"
          />
        ) : (
          <DataTable
            label="Deleted documents"
            fixed
            busy={isLoading}
            tableClassName="max-lg:min-w-[900px] touch:min-w-[900px]"
          >
            <thead>
              <TableRow>
                <TableHeaderCell align="center" className="w-8 touch:w-13">
                  <Checkbox
                    aria-label="Select all documents"
                    checked={selection.allSelected}
                    indeterminate={
                      selection.someSelected && !selection.allSelected
                    }
                    onChange={(e) => selection.setAll(e.target.checked)}
                  />
                </TableHeaderCell>
                <TableHeaderCell>Document</TableHeaderCell>
                <TableHeaderCell>Project</TableHeaderCell>
                <TableHeaderCell>Deleted by</TableHeaderCell>
                <TableHeaderCell className="w-[110px]">
                  Deleted
                </TableHeaderCell>
                <TableHeaderCell className="w-[100px]">
                  Expires
                </TableHeaderCell>
                <TableHeaderCell align="end" className="w-[150px]">
                  Actions
                </TableHeaderCell>
              </TableRow>
            </thead>
            <tbody>
              {documents.map((doc) => {
                const isSelected = selection.selectedIds.has(doc.id);
                const exp = getExpiryDisplay(doc.daysRemaining);

                return (
                  <TableRow
                    key={doc.id}
                    selected={isSelected}
                  >
                    <TableCell
                      align="center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        aria-label={`Select ${doc.originalFilename}`}
                        checked={isSelected}
                        onChange={(e) =>
                          selection.toggle(
                            doc.id,
                            (e.nativeEvent as MouseEvent).shiftKey,
                          )
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <span
                        className="block truncate font-medium text-ink"
                        title={doc.originalFilename}
                      >
                        {doc.originalFilename}
                      </span>
                      <span className="block text-small text-ink-muted tabular-nums">
                        {formatFileSize(doc.sizeBytes)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="block truncate" title={doc.projectName}>
                        {doc.projectName}
                      </span>
                      {doc.projectDeleted && (
                        <Badge
                          tone="slate"
                          title="Its project is in the recycle bin. Restore it into an active project or delete it permanently."
                          className="mt-0.5"
                        >
                          Project deleted
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="truncate">
                      {doc.deletedByName ?? doc.deletedByEmail ?? '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-small text-ink-muted tabular-nums">
                      {formatDate(doc.deletedAt)}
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
                        {doc.restorable ? (
                          <TextAction
                            tone="accent"
                            aria-label={`Restore ${doc.originalFilename}`}
                            disabled={isActing}
                            onClick={() => onRestore(doc)}
                          >
                            Restore
                          </TextAction>
                        ) : (
                          <span title="Restore the whole project from the Projects tab">
                            <TextAction
                              tone="accent"
                              aria-label={`Restore ${doc.originalFilename}`}
                              disabled
                            >
                              Restore
                            </TextAction>
                          </span>
                        )}
                        <span
                          className="text-small text-line-strong"
                          aria-hidden="true"
                        >
                          /
                        </span>
                        <TextAction
                          tone="danger"
                          aria-label={`Permanently delete ${doc.originalFilename}`}
                          onClick={() => onDelete(doc)}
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
