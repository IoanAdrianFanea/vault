/*
The documents ticked in the list. The selection clears whenever the list shows
something else: other filters, another sort order or another page.
*/

import { useState } from 'react';
import type { Document } from '../../../types';

export type DocumentSelection = ReturnType<typeof useDocumentSelection>;

/** `viewKey` changes whenever the list shows different documents. */
export function useDocumentSelection(rows: Document[], viewKey: string) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Adjusts state during render, so the old selection never shows.
  const [selectionKey, setSelectionKey] = useState(viewKey);
  if (selectionKey !== viewKey) {
    setSelectionKey(viewKey);
    setSelectedIds(new Set());
  }

  const toggle = (docId: string) => {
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

  return {
    selectedIds,
    selectedRows: rows.filter((d) => selectedIds.has(d.id)),
    toggle,
    selectAll: (checked: boolean) =>
      setSelectedIds(checked ? new Set(rows.map((d) => d.id)) : new Set()),
    clear: () => setSelectedIds(new Set()),
  };
}
