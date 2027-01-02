/*
The actions on one search result: open its preview and download it. Failures and
save results are shown in the page alert.
*/

import { useState } from 'react';
import type { Document } from '../../types';
import { documentsService, type SearchResult } from '../../api/documents';
import { downloadDocument } from '../../api/exports';
import { toUiDocument } from '../documents/documentConvert';
import { beginSave, describeSaveResult, type SaveResult } from '../../utils/saveFile';
import type { PageAlert } from '../../hooks/usePageAlert';

export type ResultActions = ReturnType<typeof useResultActions>;

export function useResultActions(results: SearchResult[], pageAlert: PageAlert) {
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const openPreview = async (documentId: string) => {
    setPreviewLoadingId(documentId);
    try {
      const apiDoc = await documentsService.getDocument(documentId);
      setPreviewDocument(toUiDocument(apiDoc));
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: `Couldn't open the preview. ${err instanceof Error ? err.message : ''}`.trim(),
      });
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const showSaveResult = (result: SaveResult) => {
    const notice = describeSaveResult(result);
    if (notice) pageAlert.show(notice);
  };

  const download = async (documentId: string) => {
    const target = beginSave();
    setDownloadingId(documentId);
    try {
      const result = await downloadDocument(documentId, {
        projectName: results.find((r) => r.documentId === documentId)?.projectName,
        target,
      });
      showSaveResult(result);
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: `Couldn't download the document. ${err instanceof Error ? err.message : ''}`.trim(),
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return {
    preview: {
      document: previewDocument,
      loadingId: previewLoadingId,
      open: openPreview,
      /** Shows a document that is already loaded, such as the one in the drawer. */
      show: setPreviewDocument,
      close: () => setPreviewDocument(null),
    },
    downloadingId,
    download,
    showSaveResult,
  };
}
