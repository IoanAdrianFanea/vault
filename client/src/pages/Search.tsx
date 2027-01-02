/*
Search results page for the query in the URL, with highlighted snippets, row
selection, bulk export and delete, and a document drawer and preview. Results
come from the server's file name and text search. Phones get simple result cards
that open the document view, with no selection or bulk actions.
*/

import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Document } from '../types';
import { InlineAlert, PageHeader } from '../components/ui';
import { SearchDeleteDialog } from '../components/search/SearchDeleteDialog';
import { SearchDocumentViews } from '../components/search/SearchDocumentViews';
import { SearchResultsArea } from '../components/search/SearchResultsArea';
import { SelectedResultsActions } from '../components/search/SelectedResultsActions';
import { useDrawerDocument } from '../components/search/useDrawerDocument';
import { useResultActions } from '../components/search/useResultActions';
import { useSearchDelete } from '../components/search/useSearchDelete';
import { useSearchResults } from '../components/search/useSearchResults';
import { useIsPhone } from '../hooks/useMediaQuery';
import { usePageAlert } from '../hooks/usePageAlert';
import { useRangeSelection } from '../hooks/useRangeSelection';

export default function Search() {
  const [searchParams] = useSearchParams();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const query = searchParams.get('q') || '';
  const queryString = query ? `?q=${encodeURIComponent(query)}` : '';

  const search = useSearchResults(query);
  const selection = useRangeSelection(
    search.results.map((r) => r.documentId),
    query,
  );
  const drawer = useDrawerDocument(id);
  const pageAlert = usePageAlert();
  const actions = useResultActions(search.results, pageAlert);

  const openDocument = (documentId: string) => navigate(`/search/${documentId}${queryString}`);
  const closeDrawer = () => navigate(`/search${queryString}`);

  const searchDelete = useSearchDelete({
    selection,
    removeResults: search.remove,
    drawerId: id,
    closeDrawer,
    pageAlert,
  });

  // Show the new name and project in the drawer and the results.
  const handleDocumentChanged = (saved: Document) => {
    drawer.setState({ status: 'ready', document: saved });
    search.applySaved(saved);
  };

  return (
    <>
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <div
          className={`flex min-h-0 flex-1 flex-col gap-2 px-4 pt-3 ${
            !isPhone && selection.selectedIds.size > 0 ? 'pb-20' : 'pb-4'
          } ${isPhone ? 'overflow-y-auto' : ''}`}
        >
          <PageHeader title="Search results" description={search.description} />

          {pageAlert.message && (
            <InlineAlert tone={pageAlert.message.tone} onDismiss={pageAlert.dismiss}>
              {pageAlert.message.message}
            </InlineAlert>
          )}

          <SearchResultsArea
            search={search}
            isPhone={isPhone}
            selection={selection}
            actions={actions}
            onOpenDocument={openDocument}
          />
        </div>
      </main>

      <SearchDocumentViews
        drawerState={drawer.state}
        isPhone={isPhone}
        preview={actions.preview}
        onCloseDrawer={closeDrawer}
        onDelete={searchDelete.requestOne}
        onChanged={handleDocumentChanged}
      />

      {!isPhone && (
        <SelectedResultsActions
          results={search.results}
          selection={selection}
          onDelete={searchDelete.requestSelected}
          onSaved={actions.showSaveResult}
        />
      )}

      <SearchDeleteDialog searchDelete={searchDelete} selectedCount={selection.selectedIds.size} />
    </>
  );
}
