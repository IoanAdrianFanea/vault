/*
Search results on phones: simple cards with the file name and the matching
snippet. Tapping a card opens the document view; there is no selection.
*/

import type { SearchResult } from '../../api/documents';
import { SearchSnippet } from './SearchSnippet.tsx';

interface SearchResultCardsProps {
  results: SearchResult[];
  isLoading: boolean;
  /** True while a preview is loading, so no second one starts. */
  isOpening: boolean;
  onOpen: (documentId: string) => void;
}

export function SearchResultCards({ results, isLoading, isOpening, onOpen }: SearchResultCardsProps) {
  if (isLoading && results.length === 0) {
    return (
      <ul className="flex flex-col gap-2" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <li key={index} className="flex flex-col gap-2 rounded border border-line bg-canvas p-3">
            <span className="block h-4 w-3/4 animate-pulse rounded-sm bg-line" />
            <span className="block h-3 w-full animate-pulse rounded-sm bg-line" />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul
      aria-label="Search results"
      aria-busy={isLoading || undefined}
      className={`flex flex-col gap-2 ${isLoading ? 'opacity-60' : ''}`}
    >
      {results.map((result) => (
        <li key={result.documentId}>
          <button
            type="button"
            disabled={isOpening}
            onClick={() => onOpen(result.documentId)}
            className="flex w-full flex-col gap-1 rounded border border-line bg-canvas p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait"
          >
            <span className="line-clamp-2 text-[14px] font-medium leading-5 text-ink [overflow-wrap:anywhere]">
              {result.filename}
            </span>
            <SearchSnippet
              snippet={result.snippet}
              className="line-clamp-2 text-small text-ink-muted"
            />
          </button>
        </li>
      ))}
    </ul>
  );
}
