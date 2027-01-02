/*
Getting documents out of the list: download one, export the shown or selected
ones as CSV, or open the ZIP export window for the selected ones. Save results
and errors show in the page alert.
*/

import { useState } from 'react';
import { downloadDocument } from '../../../api/exports';
import type { Document } from '../../../types';
import { downloadCsv } from '../../../utils/csv';
import {
  beginSave,
  commonProjectName,
  describeSaveResult,
  type SaveResult,
} from '../../../utils/saveFile';
import type { PageAlert } from '../../../hooks/usePageAlert';
import type { RangeSelection } from '../../../hooks/useRangeSelection';
import { buildDocumentsCsv, documentsCsvFileName } from './documentCsv';

export type DocumentExport = ReturnType<typeof useDocumentExport>;

export function useDocumentExport(
  rows: Document[],
  selection: RangeSelection,
  pageAlert: PageAlert,
) {
  const [isZipOpen, setIsZipOpen] = useState(false);

  const showSaveResult = (result: SaveResult) => {
    const notice = describeSaveResult(result);
    if (notice) pageAlert.show(notice);
  };

  const exportCsv = (documents: Document[]) => {
    const target = beginSave();
    void downloadCsv(documentsCsvFileName(new Date()), buildDocumentsCsv(documents), {
      projectName: commonProjectName(documents.map((d) => d.projectName)),
      target,
    }).then(showSaveResult);
  };

  const download = async (docId: string) => {
    const target = beginSave();
    try {
      const result = await downloadDocument(docId, {
        projectName: rows.find((d) => d.id === docId)?.projectName,
        target,
      });
      showSaveResult(result);
    } catch (err) {
      pageAlert.show({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to download document',
      });
    }
  };

  return {
    download,
    exportShownCsv: () => exportCsv(rows),
    exportSelectedCsv: () => exportCsv(rows.filter((d) => selection.selectedIds.has(d.id))),
    showSaveResult,
    zip: {
      isOpen: isZipOpen,
      open: () => setIsZipOpen(true),
      close: () => setIsZipOpen(false),
    },
  };
}
