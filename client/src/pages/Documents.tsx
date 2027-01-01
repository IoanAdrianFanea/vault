/*
Main documents list: filters, sorting, status filter from the URL, bulk
selection, ZIP and CSV export, delete and preview. It combines the toolbar,
table and summary bar components and keeps the filters in the page state. While
documents are processing it quietly refreshes the list every few seconds. Phones
get a card list, a filter sheet and a Take photo bar instead of the table,
selection and export. The list,
filter and preview logic lives in components/documents.
*/


import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { documentsService } from '../api/documents';
import { filtersService } from '../api/filters';
import { downloadDocument } from '../api/exports';
import { useIsAdmin } from '../components/layout/currentUser';
import {
  Badge,
  Button,
  ConfirmDialog,
  Dropdown,
  InlineAlert,
  type DropdownOption,
  type MenuItem,
} from '../components/ui';
import {
  formatCount,
  formatCountLabel,
} from '../utils/format';
import { downloadCsv } from '../utils/csv';
import {
  beginSave,
  commonProjectName,
  describeSaveResult,
  type SaveResult,
} from '../utils/saveFile';
import { readRouteNotice } from '../utils/routeNotice';
import { setPendingUploads } from '../utils/pendingUploads';
import { useIsPhone } from '../hooks/useMediaQuery';
import {
  buildDocumentsCsv,
  documentsCsvFileName,
} from '../components/documents/documentCsv';
import {
  ALL_PROJECTS,
  DOCUMENT_LIST_LIMIT,
  DOCUMENT_SORT_OPTIONS,
  buildFilterChips,
  countAppliedFilters,
  getMatchingTotal,
  hasActiveFilters,
  sortFilterDefinitions,
} from '../components/documents/documentFilters';
import { BulkActionBar } from '../components/documents/BulkActionBar';
import { DocumentCardList } from '../components/documents/DocumentCardList';
import { DocumentFilterChips } from '../components/documents/DocumentFilterChips';
import {
  DocumentFilterSheet,
  type DocumentFilterSheetApply,
} from '../components/documents/DocumentFilterSheet';
import { DocumentPreviewModal } from '../components/documents/DocumentPreviewModal';
import { DocumentTable } from '../components/documents/DocumentTable';
import { DocumentsSummaryBar } from '../components/documents/DocumentsSummaryBar';
import { DocumentsToolbar } from '../components/documents/DocumentsToolbar';
import { ExportModal } from '../components/documents/ExportModal';
import { DocumentsEmptyState } from '../components/documents/DocumentsEmptyState';
import { useDocumentFilters } from '../components/documents/useDocumentFilters';
import { useDocumentList } from '../components/documents/useDocumentList';
import { useDocumentPreview } from '../components/documents/useDocumentPreview';
import { useApiData } from '../hooks/useApiData';

interface PageAlert {
  tone: 'error' | 'warning' | 'success';
  message: string;
}

// Retry and Generate register PDF stay hidden until the backend has their
// endpoints (see the TODO(backend) handlers below).
const SHOW_RETRY = false;
const SHOW_REGISTER_PDF = false;

const loadFilterDefinitions = () => filtersService.listFilters().then(sortFilterDefinitions);

export default function Documents() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = useIsAdmin();
  const isPhone = useIsPhone();
  const {
    statusFilter,
    applied,
    setApplied,
    sortBy,
    setSortBy,
    projects,
    setStatusParam,
    handleProjectChange,
    handleApplyFilters,
    handleClearPopoverFilters,
    handleClearAllFilters,
    handleRemoveChip,
    handleSortChange,
    handleShowFailed,
  } = useDocumentFilters();
  const { data: filterDefinitions } = useApiData(
    loadFilterDefinitions,
    [],
    'Failed to load filters',
  );
  const {
    snapshot,
    rows,
    counts,
    isLoading,
    loadError,
    pollTimedOut,
    hasInProgress,
    reload,
    handleRetryLoad,
  } = useDocumentList(applied, statusFilter, sortBy);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectedDocument = useDocumentPreview(id, rows);
  const [initialNotice] = useState(() => readRouteNotice(location.state));
  const [pageAlert, setPageAlert] = useState<PageAlert | null>(initialNotice);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  // The sheet is phone-only, so it shouldn't reopen after rotating to a wider screen and back.
  if (!isPhone && isFilterSheetOpen) {
    setIsFilterSheetOpen(false);
  }
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Stops a reload showing the upload notice again
  useEffect(() => {
    if (initialNotice) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Selection reset on result key change (adjust state during render)
  const resultKey = JSON.stringify([applied, statusFilter ?? null, sortBy]);
  const [selectionKey, setSelectionKey] = useState(resultKey);
  if (selectionKey !== resultKey) {
    setSelectionKey(resultKey);
    setSelectedIds(new Set());
  }

  // Derived values
  const total = counts ? getMatchingTotal(counts, statusFilter) : rows.length;
  const isCapped = counts ? total > DOCUMENT_LIST_LIMIT : rows.length >= DOCUMENT_LIST_LIMIT;
  const totalBytes = rows.reduce((acc, doc) => acc + (doc.sizeBytes ?? 0), 0);
  const selectedRows = rows.filter((d) => selectedIds.has(d.id));
  const projectName =
    applied.projectId === ALL_PROJECTS
      ? null
      : projects.find((p) => p.id === applied.projectId)?.name ?? null;

  const chips = buildFilterChips({
    filters: applied,
    projectName,
    definitions: filterDefinitions,
    status: statusFilter,
  });
  const appliedFilterCount = countAppliedFilters(applied, filterDefinitions);
  const hasFilters = hasActiveFilters(applied, statusFilter);

  const countLabel = !snapshot
    ? null
    : isCapped
    ? `Showing the first ${DOCUMENT_LIST_LIMIT} documents — narrow with filters`
    : `Showing ${formatCountLabel(rows.length, 'document', 'documents')}`;

  const handleOpenPreview = (docId: string) => {
    navigate({ pathname: `/documents/${docId}`, search: location.search });
  };

  const handleClosePreview = () => {
    navigate({ pathname: '/documents', search: location.search });
  };

  const handleToggleSelect = (docId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) {
        next.delete(docId);
      } else {
        next.add(docId);
      }
      return next;
    });
  };

  const handleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? new Set(rows.map((d) => d.id)) : new Set());
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const showSaveResult = (result: SaveResult) => {
    const notice = describeSaveResult(result);
    if (notice) setPageAlert(notice);
  };

  const handleDownloadDocument = async (docId: string) => {
    const target = beginSave();
    try {
      const result = await downloadDocument(docId, {
        projectName: rows.find((d) => d.id === docId)?.projectName,
        target,
      });
      showSaveResult(result);
    } catch (err) {
      setPageAlert({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to download document',
      });
    }
  };

  const handleRetryProcessing = (_docId: string) => {
    void _docId;
    // TODO(backend): endpoint to re-run text extraction for a FAILED document (for example POST /documents/:id/retry), then reload the list.
  };

  const handleGenerateRegisterPdf = () => {
    // TODO(backend): endpoint that renders the filtered document register as a PDF.
  };

  const handleExportShownCsv = () => {
    const target = beginSave();
    void downloadCsv(documentsCsvFileName(new Date()), buildDocumentsCsv(rows), {
      projectName: commonProjectName(rows.map((d) => d.projectName)),
      target,
    }).then(showSaveResult);
  };

  const handleExportSelectedCsv = () => {
    const target = beginSave();
    void downloadCsv(documentsCsvFileName(new Date()), buildDocumentsCsv(selectedRows), {
      projectName: commonProjectName(selectedRows.map((d) => d.projectName)),
      target,
    }).then(showSaveResult);
  };

  const handleOpenZipExport = () => {
    setShowExportModal(true);
  };

  const handleRequestDelete = () => {
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      const ids = Array.from(selectedIds);
      const result = await documentsService.bulkDeleteDocuments(ids);
      if (result.failed.length > 0) {
        setPageAlert({
          tone: 'warning',
          message: `${formatCountLabel(result.deleted, 'document', 'documents')} moved to the recycle bin. ${formatCount(result.failed.length)} couldn't be deleted.`,
        });
      } else {
        setPageAlert(null);
      }
      setSelectedIds(new Set());
      reload();
    } catch (err) {
      setPageAlert({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to delete documents',
      });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
    }
  };

  const handleApplyFilterSheet = (next: DocumentFilterSheetApply) => {
    setApplied(next.filters);
    setSortBy(next.sortBy);
    // Only touch the URL when the status changed, so Apply doesn't stack history entries.
    if (next.status !== (statusFilter ?? null)) setStatusParam(next.status);
    setIsFilterSheetOpen(false);
  };

  const handleClearFilterSheet = () => {
    handleClearAllFilters();
    setIsFilterSheetOpen(false);
  };

  const handlePhotosTaken = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setPendingUploads(files);
    navigate('/upload');
  };

  const projectOptions: DropdownOption<string>[] = [
    { value: ALL_PROJECTS, label: 'All projects' },
    ...projects.map((p) => ({ value: p.id, label: p.name })),
  ];
  const sortLabel = DOCUMENT_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? '';

  const exportItems: MenuItem[] = [
    {
      id: 'export-shown',
      label: `Export shown as CSV (${formatCount(rows.length)})`,
      disabled: rows.length === 0,
      onSelect: handleExportShownCsv,
    },
    {
      id: 'export-selected-csv',
      label: `Export selected as CSV (${formatCount(selectedRows.length)})`,
      disabled: selectedRows.length === 0,
      onSelect: handleExportSelectedCsv,
    },
    {
      id: 'export-selected-zip',
      label: `Download selected as ZIP (${formatCount(selectedIds.size)})`,
      disabled: selectedIds.size === 0,
      onSelect: handleOpenZipExport,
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

  const alerts = (
    <>
      {pageAlert && (
        <InlineAlert tone={pageAlert.tone} onDismiss={() => setPageAlert(null)}>
          {pageAlert.message}
        </InlineAlert>
      )}

      {pollTimedOut && hasInProgress && (
        <InlineAlert tone="info">
          Some documents are still processing. Refresh the page to check again.
        </InlineAlert>
      )}

      {isLoading && (
        <p className="sr-only" role="status">
          Loading documents…
        </p>
      )}
    </>
  );

  const emptyOrErrorState =
    (loadError || rows.length === 0) && !isLoading ? (
      <DocumentsEmptyState
        loadError={loadError}
        hasFilters={hasFilters}
        onRetry={handleRetryLoad}
        onClearFilters={handleClearAllFilters}
      />
    ) : null;

  const renderSummaryBar = (compact: boolean) =>
    snapshot && rows.length > 0 ? (
      <DocumentsSummaryBar
        total={total}
        totalBytes={totalBytes}
        shownCount={rows.length}
        isCapped={isCapped}
        updatedAt={snapshot.updatedAt}
        counts={counts}
        isFailedFilterActive={statusFilter === 'FAILED'}
        onShowFailed={handleShowFailed}
        compact={compact}
      />
    ) : null;

  const previewModal = selectedDocument && (
    <DocumentPreviewModal
      document={selectedDocument}
      filterDefinitions={filterDefinitions}
      onClose={handleClosePreview}
    />
  );

  // Phones only view, sort, filter and photograph: no selection, bulk actions,
  // export or retry.
  if (isPhone) {
    return (
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pt-3 pb-24">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-section text-ink">All documents</h1>
            {countLabel && (
              <span className="text-right text-small text-ink-muted tabular-nums" aria-live="polite">
                {countLabel}
              </span>
            )}
          </div>

          <Dropdown
            label="Project"
            value={applied.projectId}
            options={projectOptions}
            onChange={handleProjectChange}
            fullWidth
          />

          <div className="flex gap-2">
            <Button
              icon="tune"
              aria-haspopup="dialog"
              aria-label={chips.length > 0 ? `Filter, ${chips.length} applied` : undefined}
              onClick={() => setIsFilterSheetOpen(true)}
            >
              Filter
              {chips.length > 0 && <Badge tone="teal">{formatCount(chips.length)}</Badge>}
            </Button>
            <Button
              aria-haspopup="dialog"
              onClick={() => setIsFilterSheetOpen(true)}
              className="min-w-0 flex-1"
            >
              <span className="text-ink-muted">Sort:</span>
              <span className="min-w-0 flex-1 truncate text-left text-ink">{sortLabel}</span>
              <span
                className="material-symbols-outlined text-[20px] leading-none text-ink-muted"
                aria-hidden="true"
              >
                expand_more
              </span>
            </Button>
          </div>

          <DocumentFilterChips
            chips={chips}
            onRemove={handleRemoveChip}
            onClearAll={handleClearAllFilters}
          />

          {alerts}

          {emptyOrErrorState ?? (
            <>
              {renderSummaryBar(true)}
              <DocumentCardList
                documents={rows}
                isLoading={isLoading}
                onOpen={handleOpenPreview}
                onDownload={handleDownloadDocument}
              />
            </>
          )}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-bulkbar border-t border-line bg-canvas px-4 pb-5 pt-3">
          <Button
            variant="dark"
            icon="photo_camera"
            onClick={() => cameraInputRef.current?.click()}
            className="w-full max-md:h-12"
          >
            Take photo
          </Button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={handlePhotosTaken}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>

        {isFilterSheetOpen && (
          <DocumentFilterSheet
            applied={applied}
            sortBy={sortBy}
            status={statusFilter}
            filterDefinitions={filterDefinitions}
            appliedCount={chips.length}
            onApply={handleApplyFilterSheet}
            onClearAll={handleClearFilterSheet}
            onClose={() => setIsFilterSheetOpen(false)}
          />
        )}

        {previewModal}
      </main>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <div
        className={`flex min-h-0 flex-1 flex-col gap-2 px-4 pt-3 ${
          selectedIds.size > 0 ? 'pb-20' : 'pb-4'
        }`}
      >
        <DocumentsToolbar
          projects={projects}
          isAdmin={isAdmin}
          applied={applied}
          filterDefinitions={filterDefinitions}
          appliedFilterCount={appliedFilterCount}
          sortBy={sortBy}
          countLabel={countLabel}
          exportItems={exportItems}
          onProjectChange={handleProjectChange}
          onApplyFilters={handleApplyFilters}
          onClearPopoverFilters={handleClearPopoverFilters}
          onSortChange={handleSortChange}
        />

        <DocumentFilterChips
          chips={chips}
          onRemove={handleRemoveChip}
          onClearAll={handleClearAllFilters}
        />

        {alerts}

        {emptyOrErrorState ?? (
          <>
            <DocumentTable
              documents={rows}
              isLoading={isLoading}
              selectedIds={selectedIds}
              sortBy={sortBy}
              onSortChange={handleSortChange}
              onOpenPreview={handleOpenPreview}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
              onDownload={handleDownloadDocument}
              onRetry={SHOW_RETRY ? handleRetryProcessing : undefined}
            />
            {renderSummaryBar(false)}
          </>
        )}
      </div>

      {previewModal}

      {selectedIds.size > 0 && (
        <BulkActionBar
          selectedCount={selectedIds.size}
          onExport={handleOpenZipExport}
          onExportCsv={handleExportSelectedCsv}
          onDelete={handleRequestDelete}
          onClear={handleClearSelection}
        />
      )}

      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        documentIds={Array.from(selectedIds)}
        projectName={commonProjectName(selectedRows.map((d) => d.projectName))}
        onSaved={showSaveResult}
      />

      <ConfirmDialog
        isOpen={isDeleteConfirmOpen}
        title={
          selectedIds.size === 1
            ? 'Delete 1 document?'
            : `Delete ${formatCount(selectedIds.size)} documents?`
        }
        message={
          selectedIds.size === 1
            ? "It'll move to the recycle bin. An admin can restore it for 30 days."
            : "They'll move to the recycle bin. An admin can restore them for 30 days."
        }
        confirmLabel="Delete"
        isConfirming={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setIsDeleteConfirmOpen(false)}
      />
    </main>
  );
}
