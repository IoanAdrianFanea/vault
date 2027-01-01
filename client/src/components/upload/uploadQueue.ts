/*
Files waiting on the Upload page: what a queued file looks like, and the check
that sorts chosen files into accepted, wrong type and too large.
*/

import { MAX_UPLOAD_BYTES } from '../../utils/uploadLimits';

export interface UploadQueueItem {
  id: string;
  file: File;
  status: 'waiting' | 'uploading' | 'uploaded' | 'failed';
  errorMessage?: string;
}

const allowedMimeTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

interface FileBatch {
  accepted: File[];
  rejected: string[];
  oversize: string[];
}

export function partitionFiles(files: File[]): FileBatch {
  const batch: FileBatch = { accepted: [], rejected: [], oversize: [] };
  for (const file of files) {
    if (!allowedMimeTypes.has(file.type)) {
      batch.rejected.push(file.name);
    } else if (file.size > MAX_UPLOAD_BYTES) {
      batch.oversize.push(file.name);
    } else {
      batch.accepted.push(file);
    }
  }
  return batch;
}

export function toQueueItems(files: File[]): UploadQueueItem[] {
  return files.map((file) => ({
    file,
    id: Math.random().toString(36).substring(2, 9),
    status: 'waiting',
  }));
}
