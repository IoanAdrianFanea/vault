/*
Search results on larger screens: a selectable table with the file name, the
matching snippet, and Preview and Download actions. Clicking a row opens the
document in the drawer.
*/

import type { SearchResult } from '../../api/documents';
import type { RangeSelection } from '../../hooks/useRangeSelection';
import {
  Checkbox,
  DataTable,
  TableCell,
  TableHeaderCell,
  TableRow,
  TableSkeletonRows,
  TextAction,
} from '../ui';
import { SearchSnippet } from './SearchSnippet.tsx';
import type { ResultActions } from './useResultActions';

interface SearchResultsTableProps {
  results: SearchResult[];
  isLoading: boolean;
  selection: RangeSelection;
  actions: ResultActions;
  onOpenDocument: (documentId: string) => void;
}

export function SearchResultsTable({
  results,
  isLoading,
  selection,
  actions,
  onOpenDocument,
}: SearchResultsTableProps) {
  if (isLoading && results.length === 0) {
    return (
      <DataTable label="Search results" fixed>
        <tbody>
          <TableSkeletonRows columns={3} rows={6} />
        </tbody>
      </DataTable>
    );
  }

  return (
    <DataTable label="Search results" fixed busy={isLoading}>
      <thead>
        <TableRow>
          <TableHeaderCell align="center" className="w-8 touch:w-13">
            <Checkbox
              aria-label="Select all results"
              checked={selection.allSelected}
              indeterminate={selection.someSelected && !selection.allSelected}
              onChange={(e) => selection.setAll(e.target.checked)}
            />
          </TableHeaderCell>
          <TableHeaderCell>Document</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[160px]">
            Actions
          </TableHeaderCell>
        </TableRow>
      </thead>
      <tbody>
        {results.map((result) => {
          const isSelected = selection.selectedIds.has(result.documentId);

          return (
            <TableRow
              key={result.documentId}
              selected={isSelected}
              onClick={() => onOpenDocument(result.documentId)}
            >
              <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  aria-label={`Select ${result.filename}`}
                  checked={isSelected}
                  onChange={(e) =>
                    selection.toggle(result.documentId, (e.nativeEvent as MouseEvent).shiftKey)
                  }
                />
              </TableCell>
              <TableCell>
                <button
                  type="button"
                  title={result.filename}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenDocument(result.documentId);
                  }}
                  className="block max-w-full truncate rounded-sm text-left text-body font-medium text-ink hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {result.filename}
                </button>
                <SearchSnippet
                  snippet={result.snippet}
                  className="mt-0.5 line-clamp-2 text-small text-ink-muted"
                />
              </TableCell>
              <TableCell align="end" onClick={(e) => e.stopPropagation()}>
                <div className="inline-flex items-center gap-1.5">
                  <TextAction
                    tone="accent"
                    aria-label={`Preview ${result.filename}`}
                    disabled={actions.preview.loadingId !== null}
                    onClick={() => actions.preview.open(result.documentId)}
                  >
                    Preview
                  </TextAction>
                  <span className="text-small text-line-strong" aria-hidden="true">
                    /
                  </span>
                  <TextAction
                    tone="muted"
                    aria-label={`Download ${result.filename}`}
                    disabled={actions.downloadingId === result.documentId}
                    onClick={() => actions.download(result.documentId)}
                  >
                    Download
                  </TextAction>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </tbody>
    </DataTable>
  );
}
