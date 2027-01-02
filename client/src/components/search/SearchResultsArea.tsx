/*
The search results area: a prompt when the query is too short, the error, "no
results", or the results themselves. Phones get cards; larger screens get the
selectable table.
*/

import { ButtonLink, EmptyState, InlineAlert } from '../ui';
import type { RangeSelection } from '../../hooks/useRangeSelection';
import { SearchResultCards } from './SearchResultCards';
import { SearchResultsTable } from './SearchResultsTable';
import type { ResultActions } from './useResultActions';
import type { SearchResultsState } from './useSearchResults';

interface SearchResultsAreaProps {
  search: SearchResultsState;
  isPhone: boolean;
  selection: RangeSelection;
  actions: ResultActions;
  onOpenDocument: (documentId: string) => void;
}

export function SearchResultsArea({
  search,
  isPhone,
  selection,
  actions,
  onOpenDocument,
}: SearchResultsAreaProps) {
  const { query, results, isLoading, error } = search;

  if (!search.hasSearchQuery) {
    return (
      <EmptyState
        className="rounded border border-line"
        icon="search"
        title="Search your documents"
        description="Type at least 2 characters in the search bar to search file names and document text."
      />
    );
  }

  if (error) {
    return (
      <InlineAlert tone="error">
        <p className="font-medium">Couldn't search documents.</p>
        <p>{error}</p>
      </InlineAlert>
    );
  }

  if (!isLoading && results.length === 0) {
    return (
      <EmptyState
        className="rounded border border-line"
        icon="search_off"
        title={`No results for "${query}"`}
        description="Try a different word, or browse all documents."
        action={
          <ButtonLink to="/documents" variant="secondary" size="sm">
            Browse documents
          </ButtonLink>
        }
      />
    );
  }

  return isPhone ? (
    <SearchResultCards
      results={results}
      isLoading={isLoading}
      isOpening={actions.preview.loadingId !== null}
      onOpen={actions.preview.open}
    />
  ) : (
    <SearchResultsTable
      results={results}
      isLoading={isLoading}
      selection={selection}
      actions={actions}
      onOpenDocument={onOpenDocument}
    />
  );
}
