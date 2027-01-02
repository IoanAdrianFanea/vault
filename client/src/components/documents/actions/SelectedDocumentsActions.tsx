/*
Everything for the ticked documents: the floating bulk bar, the ZIP export
window and the delete confirmation.
*/

import { ConfirmDialog } from '../../ui';
import { formatCount } from '../../../utils/format';
import { commonProjectName } from '../../../utils/saveFile';
import { DocumentBulkBar } from './DocumentBulkBar';
import { ZipExportModal } from './ZipExportModal';
import type { Document } from '../../../types';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import type { BulkDelete } from './useBulkDelete';
import type { DocumentExport } from './useDocumentExport';

interface SelectedDocumentsActionsProps {
  selection: RangeSelection;
  selectedRows: Document[];
  documentExport: DocumentExport;
  bulkDelete: BulkDelete;
}

export function SelectedDocumentsActions({
  selection,
  selectedRows,
  documentExport,
  bulkDelete,
}: SelectedDocumentsActionsProps) {
  const count = selection.selectedIds.size;

  return (
    <>
      {count > 0 && (
        <DocumentBulkBar
          selectedCount={count}
          onExport={documentExport.zip.open}
          onExportCsv={documentExport.exportSelectedCsv}
          onDelete={bulkDelete.request}
          onClear={selection.clear}
        />
      )}

      <ZipExportModal
        isOpen={documentExport.zip.isOpen}
        onClose={documentExport.zip.close}
        documentIds={Array.from(selection.selectedIds)}
        projectName={commonProjectName(selectedRows.map((d) => d.projectName))}
        onSaved={documentExport.showSaveResult}
      />

      <ConfirmDialog
        isOpen={bulkDelete.isConfirmOpen}
        title={count === 1 ? 'Delete 1 document?' : `Delete ${formatCount(count)} documents?`}
        message={
          count === 1
            ? "It'll move to the recycle bin. An admin can restore it for 30 days."
            : "They'll move to the recycle bin. An admin can restore them for 30 days."
        }
        confirmLabel="Delete"
        isConfirming={bulkDelete.isDeleting}
        onConfirm={bulkDelete.confirm}
        onCancel={bulkDelete.cancel}
      />
    </>
  );
}
