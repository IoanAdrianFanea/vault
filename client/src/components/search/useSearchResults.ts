/*
The results for the query in the URL, loaded from the server's file name and
text search once the query has at least 2 characters. Also keeps the shown
results in step after a rename, move or delete.
*/

import { useEffect, useState } from 'react';
import type { Document } from '../../types';
import { documentsService, type SearchResult } from '../../api/documents';
import { formatCountLabel } from '../../utils/format';

export type SearchResultsState = ReturnType<typeof useSearchResults>;

export function useSearchResults(query: string) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setResults([]);
      setError(null);
      return;
    }

    let isActive = true;
    setIsLoading(true);
    setError(null);

    documentsService
      .searchDocuments(query.trim())
      .then((data) => {
        if (!isActive) return;
        setResults(data.results);
      })
      .catch((err) => {
        if (!isActive) return;
        setError(err instanceof Error ? err.message : 'Search failed');
        setResults([]);
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [query]);

  const hasSearchQuery = query.trim().length >= 2;

  const description =
    hasSearchQuery && !error && !isLoading
      ? results.length === 20
        ? 'Showing the top 20 results — refine your search'
        : `"${query}" — ${formatCountLabel(results.length, 'result', 'results')}`
      : undefined;

  return {
    query,
    results,
    isLoading,
    error,
    hasSearchQuery,
    description,
    /** Shows a saved document's new name and project. */
    applySaved: (saved: Document) => {
      setResults((prev) =>
        prev.map((result) =>
          result.documentId === saved.id
            ? {
                ...result,
                filename: saved.fileName,
                projectName: saved.projectName ?? result.projectName,
              }
            : result,
        ),
      );
    },
    /** Takes deleted documents out of the results. */
    remove: (ids: string[]) => {
      setResults((prev) => prev.filter((r) => !ids.includes(r.documentId)));
    },
  };
}
