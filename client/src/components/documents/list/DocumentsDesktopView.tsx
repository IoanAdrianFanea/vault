/*
The documents list on tablets and desktops: the toolbar with filters, sort and
export, the table with selection, and the bulk actions for ticked documents.
*/

import type { MenuItem } from '../../ui';
import { useIsAdmin } from '../../layout/currentUser';
import { formatCount } from '../../../utils/format';
import { ActiveFilterChips } from '../filters/ActiveFilterChips';
import { DocumentTable } from './DocumentTable';
import { DocumentsAlerts } from './DocumentsAlerts';
import { SelectedDocumentsActions } from '../actions/SelectedDocumentsActions';
import { DocumentsListArea } from './DocumentsListArea';
import { DocumentsToolbar } from './DocumentsToolbar';
import type { BulkDelete } from '../actions/useBulkDelete';
import type { DocumentExport } from '../actions/useDocumentExport';
import type { DocumentFiltersState } from '../filters/useDocumentFilters';
import type { DocumentListState } from './useDocumentList';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import type { PageAlert } from '../../../hooks/usePageAlert';

// Retry and Generate register PDF stay hidden until the backend has their
// endpoints (see the TODO(backend) handlers below).
const SHOW_RETRY = false;
const SHOW_REGISTER_PDF = false;

interface DocumentsDesktopViewProps {
  filters: DocumentFiltersState;
  list: DocumentListState;
  selection: RangeSelection;
  pageAlert: PageAlert;
  documentExport: DocumentExport;
  bulkDelete: BulkDelete;
  onOpenPreview: (docId: string) => void;
}

export function DocumentsDesktopView({
  filters,
  list,
  selection,
  pageAlert,
  documentExport,
  bulkDelete,
  onOpenPreview,
}: DocumentsDesktopViewProps) {
  const isAdmin = useIsAdmin();
  const { selectedIds } = selection;
  const selectedRows = list.rows.filter((d) => selectedIds.has(d.id));

  const handleRetryProcessing = (_docId: string) => {
    void _docId;
    // TODO(backend): endpoint to re-run text extraction for a FAILED document (for example POST /documents/:id/retry), then reload the list.
  };

  const handleGenerateRegisterPdf = () => {
    // TODO(backend): endpoint that renders the filtered document register as a PDF.
  };

  const exportItems: MenuItem[] = [
    {
      id: 'export-shown',
      label: `Export shown as CSV (${formatCount(list.rows.length)})`,
      disabled: list.rows.length === 0,
      onSelect: documentExport.exportShownCsv,
    },
    {
      id: 'export-selected-csv',
      label: `Export selected as CSV (${formatCount(selectedRows.length)})`,
      disabled: selectedRows.length === 0,
      onSelect: documentExport.exportSelectedCsv,
    },
    {
      id: 'export-selected-zip',
      label: `Download selected as ZIP (${formatCount(selectedIds.size)})`,
      disabled: selectedIds.size === 0,
      onSelect: documentExport.zip.open,
    },
    ...(SHOW_REGISTER_PDF
      ? [
          {
            id: 'generate-pdf',
            label: 'Generate register PDF',
            dividerBefore: true,
            onSelect: handleGenerateRegisterPdf,
          },
        ]
      : []),
  ];

  return (
    <>
      <div
        className={`flex min-h-0 flex-1 flex-col gap-2 px-4 pt-3 ${
          selectedIds.size > 0 ? 'pb-20' : 'pb-4'
        }`}
      >
        <DocumentsToolbar
          projects={filters.projects}
          isAdmin={isAdmin}
          applied={filters.applied}
          appliedFilterCount={filters.appliedFilterCount}
          sortBy={filters.sortBy}
          countLabel={list.countLabel}
          exportItems={exportItems}
          onProjectChange={filters.handleProjectChange}
          onApplyFilters={filters.handleApplyFilters}
          onClearPopoverFilters={filters.handleClearPopoverFilters}
          onSortChange={filters.handleSortChange}
        />

        <ActiveFilterChips
          chips={filters.chips}
          onRemove={filters.handleRemoveChip}
          onClearAll={filters.handleClearAllFilters}
        />

        <DocumentsAlerts list={list} pageAlert={pageAlert} />

        <DocumentsListArea filters={filters} list={list} layout="desktop">
          <DocumentTable
            documents={list.rows}
            isLoading={list.isLoading}
            selectedIds={selectedIds}
            sortBy={filters.sortBy}
            onSortChange={filters.handleSortChange}
            onOpenPreview={onOpenPreview}
            onToggleSelect={selection.toggle}
            onSelectAll={selection.setAll}
            onDownload={documentExport.download}
            onRetry={SHOW_RETRY ? handleRetryProcessing : undefined}
          />
        </DocumentsListArea>
      </div>

      <SelectedDocumentsActions
        selection={selection}
        selectedRows={selectedRows}
        documentExport={documentExport}
        bulkDelete={bulkDelete}
      />
    </>
  );
}
