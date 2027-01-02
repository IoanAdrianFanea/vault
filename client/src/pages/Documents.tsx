/*
The documents list. The URL holds the filters, sort order, page and the
document being previewed. Phones get a card list with a filter sheet and a
Take photo bar; larger screens get the table with selection, export and bulk
delete. The sections and their logic live in components/documents.
*/

import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useIsPhone } from '../hooks/useMediaQuery';
import { DocumentPreviewModal } from '../components/documents/detail/DocumentPreviewModal';
import { DocumentsDesktopView } from '../components/documents/list/DocumentsDesktopView';
import { DocumentsPhoneView } from '../components/documents/list/DocumentsPhoneView';
import { useBulkDelete } from '../components/documents/actions/useBulkDelete';
import { useDocumentExport } from '../components/documents/actions/useDocumentExport';
import { useDocumentFilters } from '../components/documents/filters/useDocumentFilters';
import { useDocumentList } from '../components/documents/list/useDocumentList';
import { useDocumentPreview } from '../components/documents/detail/useDocumentPreview';
import { useDocumentSelection } from '../components/documents/list/useDocumentSelection';
import { usePageAlert } from '../components/documents/list/usePageAlert';

export default function Documents() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isPhone = useIsPhone();

  const filters = useDocumentFilters();
  const { applied, statusFilter, sortBy, page, goToPage } = filters;
  const list = useDocumentList(applied, statusFilter, sortBy, page, goToPage);
  const selection = useDocumentSelection(
    list.rows,
    JSON.stringify([applied, statusFilter ?? null, sortBy, page]),
  );
  const pageAlert = usePageAlert();
  const documentExport = useDocumentExport(list.rows, selection, pageAlert);
  const bulkDelete = useBulkDelete(selection, list.reload, pageAlert);
  const previewedDocument = useDocumentPreview(id, list.rows);

  const openPreview = (docId: string) =>
    navigate({ pathname: `/documents/${docId}`, search: location.search });
  const closePreview = () => navigate({ pathname: '/documents', search: location.search });

  return (
    <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      {isPhone ? (
        <DocumentsPhoneView
          filters={filters}
          list={list}
          pageAlert={pageAlert}
          documentExport={documentExport}
          onOpenPreview={openPreview}
        />
      ) : (
        <DocumentsDesktopView
          filters={filters}
          list={list}
          selection={selection}
          pageAlert={pageAlert}
          documentExport={documentExport}
          bulkDelete={bulkDelete}
          onOpenPreview={openPreview}
        />
      )}

      {previewedDocument && (
        <DocumentPreviewModal
          document={previewedDocument}
          onClose={closePreview}
          onChanged={list.reload}
        />
      )}
    </main>
  );
}
