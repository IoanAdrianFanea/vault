/*
The documents list on phones: view, sort, filter and photograph only, with no
selection, bulk actions, export or retry.
*/

import type { DocumentExport } from '../actions/useDocumentExport';
import { ActiveFilterChips } from '../filters/ActiveFilterChips';
import type { DocumentFiltersState } from '../filters/useDocumentFilters';
import { DocumentCardList } from './DocumentCardList';
import { DocumentsAlerts } from './DocumentsAlerts';
import { DocumentsListArea } from './DocumentsListArea';
import { DocumentsPhoneToolbar } from './DocumentsPhoneToolbar';
import { TakePhotoBar } from './TakePhotoBar';
import type { DocumentListState } from './useDocumentList';
import type { PageAlert } from '../../../hooks/usePageAlert';

interface DocumentsPhoneViewProps {
  filters: DocumentFiltersState;
  list: DocumentListState;
  pageAlert: PageAlert;
  documentExport: DocumentExport;
  onOpenPreview: (docId: string) => void;
}

export function DocumentsPhoneView({
  filters,
  list,
  pageAlert,
  documentExport,
  onOpenPreview,
}: DocumentsPhoneViewProps) {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pt-3 pb-24">
        <DocumentsPhoneToolbar filters={filters} countLabel={list.countLabel} />

        <ActiveFilterChips
          chips={filters.chips}
          onRemove={filters.handleRemoveChip}
          onClearAll={filters.handleClearAllFilters}
        />

        <DocumentsAlerts list={list} pageAlert={pageAlert} />

        <DocumentsListArea filters={filters} list={list} layout="phone">
          <DocumentCardList
            documents={list.rows}
            isLoading={list.isLoading}
            onOpen={onOpenPreview}
            onDownload={documentExport.download}
          />
        </DocumentsListArea>
      </div>

      <TakePhotoBar />
    </>
  );
}
