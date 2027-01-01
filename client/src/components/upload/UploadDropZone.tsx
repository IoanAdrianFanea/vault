/*
The Upload page's drop zone on desktop and tablet: drag files onto it, or click
or press Enter to browse.
*/

import { useState, type ChangeEvent, type DragEvent, type RefObject } from 'react';
import { MAX_UPLOAD_MB } from '../../utils/uploadLimits';

interface UploadDropZoneProps {
  /** The hidden file input inside the zone; the queue clears it after adding files. */
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFiles: (files: File[]) => void;
  onFileSelect: (e: ChangeEvent<HTMLInputElement>) => void;
}

export function UploadDropZone({ fileInputRef, onFiles, onFileSelect }: UploadDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Add files: drag files here or browse"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fileInputRef.current?.click();
        }
      }}
      className={`flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-6 text-center transition-colors ${
        isDragging
          ? 'border-accent bg-selected'
          : 'border-line-strong bg-canvas hover:bg-subtle'
      }`}
    >
      <span
        className="material-symbols-outlined text-[32px] text-ink-muted"
        aria-hidden="true"
      >
        upload_file
      </span>
      <p className="text-body text-ink">
        Drag files here or{' '}
        <span className="font-medium text-link underline">browse</span>
      </p>
      <p className="text-small text-ink-muted">PDF, JPG or PNG, up to {MAX_UPLOAD_MB} MB</p>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        multiple
        onChange={onFileSelect}
        className="hidden"
      />
    </div>
  );
}
