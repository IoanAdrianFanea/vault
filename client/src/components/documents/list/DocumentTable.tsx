/*
Sortable, selectable table of documents with per-row download and retry actions.
When the list is filtered by a keyword, each name shows where the keyword
matched. Sort changes and selection are reported back to the documents page.
*/


import type { Document } from '../../../types';
import {
  DataTable,
  StatusBadge,
  TableCell,
  TableHeaderCell,
  TableRow,
  TableSelectAllCell,
  TableSelectCell,
  TableSkeletonRows,
  TextAction,
  TextActionGroup,
} from '../../ui';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import type { DocumentSortBy } from '../filters/documentFilters';
import { SearchSnippet } from './SearchSnippet';

export interface DocumentTableProps {
  documents: Document[];
  isLoading: boolean;
  selection: RangeSelection;
  sortBy: DocumentSortBy;
  onSortChange: (sortBy: DocumentSortBy) => void;
  onOpenPreview: (id: string) => void;
  onDownload: (id: string) => void;
  /** Retry is shown on failed rows only when this is given. */
  onRetry?: (id: string) => void;
}

export function DocumentTable({
  documents,
  isLoading,
  selection,
  sortBy,
  onSortChange,
  onOpenPreview,
  onDownload,
  onRetry,
}: DocumentTableProps) {
  return (
    <DataTable fixed busy={isLoading && documents.length > 0} label="Documents">
      <thead>
        <tr>
          <TableSelectAllCell
            label="Select all shown documents"
            selection={selection}
            disabled={documents.length === 0}
          />
          <TableHeaderCell
            sortDirection={
              sortBy === 'name-asc'
                ? 'ascending'
                : sortBy === 'name-desc'
                ? 'descending'
                : null
            }
            onSort={() => onSortChange(sortBy === 'name-asc' ? 'name-desc' : 'name-asc')}
          >
            Document
          </TableHeaderCell>
          <TableHeaderCell
            className="w-32"
            sortDirection={sortBy === 'status' ? 'ascending' : null}
            onSort={() => onSortChange('status')}
          >
            Status
          </TableHeaderCell>
          <TableHeaderCell className="w-56 md:max-lg:hidden">Uploaded by</TableHeaderCell>
          <TableHeaderCell
            className="w-40"
            sortDirection={
              sortBy === 'upload-newest'
                ? 'descending'
                : sortBy === 'upload-oldest'
                ? 'ascending'
                : null
            }
            onSort={() =>
              onSortChange(sortBy === 'upload-newest' ? 'upload-oldest' : 'upload-newest')
            }
          >
            Date uploaded
          </TableHeaderCell>
          <TableHeaderCell className="w-44" align="end">
            Actions
          </TableHeaderCell>
        </tr>
      </thead>
      <tbody>
        {documents.length === 0 && isLoading ? (
          <TableSkeletonRows columns={6} />
        ) : (
          documents.map((doc) => {
            const isSelected = selection.selectedIds.has(doc.id);
            const isFailed = doc.status === 'FAILED';

            return (
              <TableRow
                key={doc.id}
                selected={isSelected}
                onClick={() => onOpenPreview(doc.id)}
              >
                <TableSelectCell
                  id={doc.id}
                  label={`Select ${doc.fileName}`}
                  selection={selection}
                />
                <TableCell>
                  <button
                    type="button"
                    title={doc.fileName}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPreview(doc.id);
                    }}
                    className="block max-w-full truncate rounded-sm text-left text-body font-medium text-ink hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {doc.fileName}
                  </button>
                  <span className="block text-small text-ink-muted tabular-nums md:max-lg:truncate">
                    {doc.fileSize}
                    {/* Tablet portrait drops the Uploaded by column, so it shows here. */}
                    {doc.uploadedBy && (
                      <span className="hidden md:max-lg:inline"> · {doc.uploadedBy}</span>
                    )}
                  </span>
                  {doc.snippet && (
                    <SearchSnippet
                      snippet={doc.snippet}
                      className="mt-0.5 line-clamp-2 text-small text-ink-muted"
                    />
                  )}
                </TableCell>
                <TableCell>
                  <StatusBadge status={doc.status} errorMessage={doc.errorMessage} />
                </TableCell>
                <TableCell className="truncate md:max-lg:hidden" title={doc.uploadedBy}>
                  {doc.uploadedBy ?? '—'}
                </TableCell>
                <TableCell className="whitespace-nowrap text-ink-muted tabular-nums">
                  {doc.uploadDate}
                </TableCell>
                <TableCell align="end" onClick={(e) => e.stopPropagation()}>
                  <TextActionGroup>
                    {isFailed && onRetry ? (
                      <TextAction
                        tone="danger"
                        aria-label={`Retry processing ${doc.fileName}`}
                        onClick={() => onRetry(doc.id)}
                      >
                        Retry
                      </TextAction>
                    ) : (
                      <TextAction
                        tone="accent"
                        aria-label={`Preview ${doc.fileName}`}
                        onClick={() => onOpenPreview(doc.id)}
                      >
                        Preview
                      </TextAction>
                    )}
                    <TextAction
                      tone="muted"
                      aria-label={`Download ${doc.fileName}`}
                      onClick={() => onDownload(doc.id)}
                    >
                      Download
                    </TextAction>
                  </TextActionGroup>
                </TableCell>
              </TableRow>
            );
          })
        )}
      </tbody>
    </DataTable>
  );
}
