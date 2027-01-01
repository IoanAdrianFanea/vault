/*
The Upload page's file queue: adds chosen files (turning away wrong or
oversized ones), removes them, and uploads them one by one into the chosen
project, saving a local copy of each. After a fully successful run it goes
back to the documents list. Photos taken from the documents list on a phone
start out in the queue.
*/

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { documentsService } from '../../api/documents';
import type { Project } from '../../api/projects';
import { formatCountLabel } from '../../utils/format';
import { beginSave, saveFile } from '../../utils/saveFile';
import { clearPendingUploads, peekPendingUploads } from '../../utils/pendingUploads';
import { partitionFiles, toQueueItems, type UploadQueueItem } from './uploadQueue';

interface UploadQueueOptions {
  projects: Project[];
  selectedProjectId: string;
  /** Custom filter field values applied to every uploaded file. */
  filterValues: Record<string, string>;
}

export function useUploadQueue({
  projects,
  selectedProjectId,
  filterValues,
}: UploadQueueOptions) {
  const navigate = useNavigate();
  // Photos taken from the documents list on a phone arrive through this store.
  const [initialBatch] = useState(() => partitionFiles(peekPendingUploads()));
  const [queue, setQueue] = useState<UploadQueueItem[]>(() =>
    toQueueItems(initialBatch.accepted),
  );
  const [rejectedFileNames, setRejectedFileNames] = useState<string[]>(initialBatch.rejected);
  const [oversizeFileNames, setOversizeFileNames] = useState<string[]>(initialBatch.oversize);
  const [isUploading, setIsUploading] = useState(false);
  const [runResult, setRunResult] = useState<{
    tone: 'success' | 'warning';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const addFiles = (files: File[]) => {
    const { accepted, rejected, oversize } = partitionFiles(files);

    setRejectedFileNames(rejected);
    setOversizeFileNames(oversize);
    setRunResult(null);

    if (accepted.length > 0) {
      const newItems = toQueueItems(accepted);
      setQueue((prev) => [...prev, ...newItems]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    clearPendingUploads();
  }, []);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFiles(Array.from(e.target.files));
    }
  };

  const handlePhotosTaken = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) addFiles(files);
  };

  const removeFile = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearList = () => {
    setQueue([]);
    setRejectedFileNames([]);
    setOversizeFileNames([]);
    setRunResult(null);
  };

  const handleUploadAll = async () => {
    const saveTarget = beginSave();
    const runItems = queue.filter(
      (item) => item.status === 'waiting' || item.status === 'failed',
    );
    if (runItems.length === 0 || !selectedProjectId) {
      return;
    }
    const runIds = runItems.map((item) => item.id);
    const projectName = projects.find((p) => p.id === selectedProjectId)?.name;

    setQueue((prev) =>
      prev.map((item) =>
        runIds.includes(item.id)
          ? { ...item, status: 'waiting', errorMessage: undefined }
          : item,
      ),
    );
    setIsUploading(true);
    setRunResult(null);

    let failedCount = 0;
    let copiesSaved = 0;
    let copiesFailed = 0;
    let savedTo = '';

    for (const item of runItems) {
      setQueue((prev) =>
        prev.map((f) =>
          f.id === item.id ? { ...f, status: 'uploading' } : f,
        ),
      );

      try {
        await documentsService.uploadDocument(
          item.file,
          selectedProjectId,
          filterValues,
        );
        setQueue((prev) =>
          prev.map((f) =>
            f.id === item.id ? { ...f, status: 'uploaded' } : f,
          ),
        );
        const copy = await saveFile(item.file, item.file.name, {
          projectName,
          target: saveTarget,
          fallbackToDownload: false,
        });
        if (copy.savedTo) {
          copiesSaved++;
          savedTo = copy.savedTo;
        }
        if (copy.warning) {
          copiesFailed++;
        }
      } catch (err) {
        failedCount++;
        const errorMessage =
          err instanceof Error ? err.message : 'Upload failed';
        setQueue((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, status: 'failed', errorMessage }
              : f,
          ),
        );
      }
    }

    if (failedCount === 0) {
      let tone: 'success' | 'warning' = 'success';
      let message = `${formatCountLabel(runIds.length, 'file', 'files')} uploaded`;
      if (copiesFailed > 0) {
        tone = 'warning';
        message += `, but ${formatCountLabel(copiesFailed, 'copy', 'copies')} couldn't be saved to your folder.`;
      } else if (copiesSaved > 0) {
        message += `. Copies saved to ${savedTo}.`;
      }
      setRunResult({ tone, message });
      redirectTimerRef.current = window.setTimeout(() => {
        navigate('/documents', { state: { notice: { tone, message } } });
      }, 1500);
    } else {
      let message = `${failedCount} of ${runIds.length} files couldn't be uploaded. Upload them again or remove them.`;
      if (copiesFailed > 0) {
        message += ` ${formatCountLabel(copiesFailed, 'copy', 'copies')} couldn't be saved to your folder.`;
      }
      setRunResult({ tone: 'warning', message });
    }

    setIsUploading(false);
  };

  const retryableCount = queue.filter(
    (item) => item.status === 'waiting' || item.status === 'failed',
  ).length;

  return {
    queue,
    rejectedFileNames,
    setRejectedFileNames,
    oversizeFileNames,
    setOversizeFileNames,
    isUploading,
    runResult,
    fileInputRef,
    addFiles,
    handleFileSelect,
    handlePhotosTaken,
    removeFile,
    clearList,
    handleUploadAll,
    retryableCount,
  };
}
