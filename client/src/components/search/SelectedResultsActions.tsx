/*
Everything for the ticked search results: the floating bulk bar and the ZIP
export window. Delete asks for confirmation in SearchDeleteDialog.
*/

import { useState } from 'react';
import type { SearchResult } from '../../api/documents';
import type { RangeSelection } from '../../hooks/useRangeSelection';
import { commonProjectName, type SaveResult } from '../../utils/saveFile';
import { DocumentBulkBar } from '../documents/actions/DocumentBulkBar';
import { ZipExportModal } from '../documents/actions/ZipExportModal';

interface SelectedResultsActionsProps {
  results: SearchResult[];
  selection: RangeSelection;
  onDelete: () => void;
  onSaved: (result: SaveResult) => void;
}

export function SelectedResultsActions({
  results,
  selection,
  onDelete,
  onSaved,
}: SelectedResultsActionsProps) {
  const [isExportOpen, setIsExportOpen] = useState(false);
  const { selectedIds } = selection;

  return (
    <>
      {selectedIds.size > 0 && (
        <DocumentBulkBar
          selectedCount={selectedIds.size}
          onExport={() => setIsExportOpen(true)}
          onDelete={onDelete}
          onClear={selection.clear}
        />
      )}

      <ZipExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        documentIds={Array.from(selectedIds)}
        projectName={commonProjectName(
          results.filter((r) => selectedIds.has(r.documentId)).map((r) => r.projectName),
        )}
        onSaved={onSaved}
      />
    </>
  );
}
