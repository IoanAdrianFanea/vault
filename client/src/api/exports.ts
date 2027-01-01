/*
Client for downloading one document or exporting several as a zip. Reads the
filename from the response headers and passes the file to the shared save
helper.
*/


import { saveFile, type SaveResult, type SaveTarget } from '../utils/saveFile';
import { apiDownload } from './http';

export interface DocumentBlobPayload {
  blob: Blob;
  filename: string;
}

/**
 * Fetch a single document as blob payload.
 */
export function getDocumentBlob(documentId: string): Promise<DocumentBlobPayload> {
  return apiDownload(`/documents/${documentId}/download`, {
    fallback: 'Download failed',
    fallbackName: `document-${documentId}.pdf`,
  });
}

/**
 * Download a single document
 */
export async function downloadDocument(
  documentId: string,
  options: { projectName?: string; target?: Promise<SaveTarget> } = {},
): Promise<SaveResult> {
  const { blob, filename } = await getDocumentBlob(documentId);
  return saveFile(blob, filename, options);
}

/**
 * Export multiple documents as ZIP
 */
export async function exportDocuments(
  documentIds: string[],
  options: { projectName?: string; target?: Promise<SaveTarget> } = {},
): Promise<SaveResult> {
  const { blob, filename } = await apiDownload('/exports', {
    method: 'POST',
    body: { documentIds },
    fallback: 'Export failed',
    fallbackName: 'documents-export.zip',
  });
  return saveFile(blob, filename, options);
}
