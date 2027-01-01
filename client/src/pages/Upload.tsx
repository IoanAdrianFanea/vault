/*
Upload page: choose a project, fill in the custom filter fields, add PDF, JPG or
PNG files by dragging or browsing, and upload them one by one. It rejects wrong
or oversized files up front and can save a local copy of each upload. Phones
get a photo grid with the camera instead of the drop zone and queue table, and
photos taken from the documents list arrive already queued. Its pieces live in
components/upload.
*/


import { useState, useRef, useEffect } from 'react';
import { projectsService } from '../api/projects';
import { filtersService, type FilterDefinition } from '../api/filters';
import {
  Button,
  InlineAlert,
  PageHeader,
  TextAction,
} from '../components/ui';
import { UploadDetailsPanel } from '../components/upload/UploadDetailsPanel';
import { UploadDropZone } from '../components/upload/UploadDropZone';
import { UploadPhotoTile } from '../components/upload/UploadPhotoTile';
import { UploadQueueTable } from '../components/upload/UploadQueueTable';
import { useUploadQueue } from '../components/upload/useUploadQueue';
import { useApiData } from '../hooks/useApiData';
import { useIsPhone } from '../hooks/useMediaQuery';
import {
  formatCount,
  formatCountLabel,
  formatFileSize,
} from '../utils/format';
import { MAX_UPLOAD_MB } from '../utils/uploadLimits';

const loadUploadableProjects = () => projectsService.listProjects('uploadable');

export default function Upload() {
  const {
    data: projects,
    isLoading: isLoadingProjects,
    error: projectsError,
  } = useApiData(loadUploadableProjects, [], 'Failed to load projects');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [filterDefs, setFilterDefs] = useState<FilterDefinition[]>([]);
  const [filtersError, setFiltersError] = useState<string | null>(null);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const isPhone = useIsPhone();

  useEffect(() => {
    let isActive = true;

    filtersService
      .listFilters()
      .then((defs) => {
        if (!isActive) return;
        setFilterDefs(defs);
        setFiltersError(null);
      })
      .catch(() => {
        if (!isActive) return;
        setFiltersError(
          "Couldn't load the document fields. You can still upload without them.",
        );
      });

    return () => {
      isActive = false;
    };
  }, []);

  const {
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
  } = useUploadQueue({ projects, selectedProjectId, filterValues });

  const projectError =
    retryableCount > 0 && !selectedProjectId && !isLoadingProjects
      ? 'Choose a project before uploading.'
      : undefined;

  const uploadButtonLabel =
    retryableCount === 1
      ? 'Upload 1 file'
      : retryableCount > 1
      ? `Upload ${formatCount(retryableCount)} files`
      : 'Upload files';

  const alerts = (
    <>
      {projectsError && (
        <InlineAlert tone="error">{projectsError}</InlineAlert>
      )}
      {filtersError && (
        <InlineAlert tone="warning">{filtersError}</InlineAlert>
      )}
      {rejectedFileNames.length > 0 && (
        <InlineAlert
          tone="warning"
          onDismiss={() => setRejectedFileNames([])}
        >
          These files weren't added because they aren't PDF, JPG or PNG:{' '}
          {rejectedFileNames.join(', ')}
        </InlineAlert>
      )}
      {oversizeFileNames.length > 0 && (
        <InlineAlert
          tone="warning"
          onDismiss={() => setOversizeFileNames([])}
        >
          These files are larger than {MAX_UPLOAD_MB} MB and weren't added:{' '}
          {oversizeFileNames.join(', ')}
        </InlineAlert>
      )}
      {runResult && (
        <InlineAlert tone={runResult.tone}>{runResult.message}</InlineAlert>
      )}
    </>
  );

  const detailsPanel = (
    <UploadDetailsPanel
      projects={projects}
      isLoadingProjects={isLoadingProjects}
      selectedProjectId={selectedProjectId}
      setSelectedProjectId={setSelectedProjectId}
      projectError={projectError}
      filterDefs={filterDefs}
      filterValues={filterValues}
      setFilterValues={setFilterValues}
    />
  );

  // Phones replace the drop zone and queue table with a photo grid and a
  // bottom bar. The upload logic is shared.
  if (isPhone) {
    const queuedBytes = queue.reduce((acc, item) => acc + item.file.size, 0);
    const allImages = queue.every((item) => item.file.type.startsWith('image/'));
    const queueSummary =
      queue.length === 0
        ? `PDF, JPG or PNG, up to ${MAX_UPLOAD_MB} MB each`
        : `${formatCountLabel(
            queue.length,
            allImages ? 'photo' : 'file',
            allImages ? 'photos' : 'files',
          )} · ${formatFileSize(queuedBytes)} · up to ${MAX_UPLOAD_MB} MB each`;

    return (
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-28">
          <PageHeader
            back={{ label: 'Back to documents', to: '/documents' }}
            title="Upload documents"
            description="Photograph delivery notes, invoices and site photos."
          />

          {alerts}

          <ul aria-label="Files to upload" className="grid grid-cols-3 gap-2">
            {queue.map((item) => (
              <UploadPhotoTile
                key={item.id}
                file={item.file}
                status={item.status}
                errorMessage={item.errorMessage}
                showStatus={isUploading || item.status !== 'waiting'}
                canRemove={
                  (item.status === 'waiting' || item.status === 'failed') && !isUploading
                }
                onRemove={() => removeFile(item.id)}
              />
            ))}
            <li>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isUploading}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed border-accent bg-selected text-body font-medium text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[28px] leading-none" aria-hidden="true">
                  photo_camera
                </span>
                {queue.length === 0 ? 'Take photo' : 'Take another'}
              </button>
            </li>
          </ul>

          <div className="flex items-center justify-between gap-3">
            <span className="text-small text-ink-muted tabular-nums">{queueSummary}</span>
            <TextAction
              tone="accent"
              variant="inline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="shrink-0 underline"
            >
              Choose files
            </TextAction>
          </div>

          {detailsPanel}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-bulkbar flex gap-2 border-t border-line bg-canvas px-4 pb-5 pt-3">
          <Button
            variant="secondary"
            onClick={clearList}
            disabled={queue.length === 0 || isUploading}
            className="max-md:h-12"
          >
            Clear list
          </Button>
          <Button
            variant="dark"
            icon="upload"
            loading={isUploading}
            disabled={!selectedProjectId || retryableCount === 0 || isUploading}
            onClick={handleUploadAll}
            className="flex-1 max-md:h-12"
          >
            {uploadButtonLabel}
          </Button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          onChange={handlePhotosTaken}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />
      </main>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-3 pb-4 overflow-y-auto custom-scrollbar">
        <PageHeader
          back={{ label: 'Back to documents', to: '/documents' }}
          title="Upload documents"
          description="Add delivery notes, invoices and site photos to a project."
        />

        {alerts}

        <div className="grid grid-cols-2 gap-4 md:max-lg:grid-cols-1">
          {detailsPanel}

          <UploadDropZone
            fileInputRef={fileInputRef}
            onFiles={addFiles}
            onFileSelect={handleFileSelect}
          />
        </div>

        {queue.length > 0 && (
          <UploadQueueTable
            queue={queue}
            isUploading={isUploading}
            onRemove={removeFile}
          />
        )}

        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={clearList}
            disabled={queue.length === 0 || isUploading}
          >
            Clear list
          </Button>
          <Button
            variant="primary"
            icon="upload"
            loading={isUploading}
            disabled={!selectedProjectId || retryableCount === 0 || isUploading}
            onClick={handleUploadAll}
          >
            {uploadButtonLabel}
          </Button>
        </div>
      </div>
    </main>
  );
}
