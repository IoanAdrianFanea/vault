/*
Converts a document from the API into the display shape the document list and
preview window render, with the size and date already formatted. It takes either API
shape: a list row (with the uploader) or a single document (with a text
preview).
*/


import type { Document } from '../../types';
import type { DocumentDetail, DocumentListItem } from '../../api/documents';
import { formatDateTime, formatFileSize } from '../../utils/format';

export function toUiDocument(apiDoc: DocumentListItem | DocumentDetail): Document {
  const listRow = 'uploadedByEmail' in apiDoc ? apiDoc : undefined;
  const detail = 'textPreview' in apiDoc ? apiDoc : undefined;
  return {
    id: apiDoc.id,
    fileName: apiDoc.originalFilename,
    mimeType: apiDoc.mimeType,
    fileSize: formatFileSize(apiDoc.sizeBytes),
    status: apiDoc.status,
    uploadDate: formatDateTime(apiDoc.uploadedAt),
    uploadedBy: listRow?.uploadedByEmail ?? undefined,
    errorMessage: apiDoc.errorMessage ?? undefined,
    pageCount: detail?.pageCount ?? undefined,
    extractedText: detail?.textPreview ?? undefined,
    projectId: apiDoc.projectId,
    projectName: apiDoc.projectName,
    sizeBytes: apiDoc.sizeBytes,
    uploadedAt: apiDoc.uploadedAt,
    snippet: listRow?.snippet,
  };
}
