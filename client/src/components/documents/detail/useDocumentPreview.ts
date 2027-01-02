/*
The document opened for preview, from the id in the URL: taken from the loaded
list when it is there, otherwise fetched on its own.
*/

import { useEffect, useState } from 'react';
import type { Document } from '../../../types';
import { documentsService } from '../../../api/documents';
import { toUiDocument } from '../documentConvert';

export function useDocumentPreview(id: string | undefined, rows: Document[]) {
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);

  // Preview document
  useEffect(() => {
    if (!id) {
      setSelectedDocument(null);
      return;
    }
    const existing = rows.find((d) => d.id === id);
    if (existing) {
      setSelectedDocument(existing);
      return;
    }
    let isActive = true;
    documentsService
      .getDocument(id)
      .then((apiDoc) => {
        if (!isActive) return;
        setSelectedDocument(toUiDocument(apiDoc));
      })
      .catch((err) => {
        if (!isActive) return;
        console.error('Failed to fetch document:', err);
        setSelectedDocument(null);
      });
    return () => {
      isActive = false;
    };
  }, [id, rows]);

  return selectedDocument;
}
