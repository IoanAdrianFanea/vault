/*
Confirmation modal for downloading the selected documents as one ZIP. It starts
the save as soon as the user clicks, so browsers still allow the folder picker.
*/


import { useState } from 'react';
import { exportDocuments } from '../../../api/exports';
import { Button, InlineAlert, Modal } from '../../ui';
import { formatCountLabel } from '../../../utils/format';
import { beginSave, type SaveResult } from '../../../utils/saveFile';

export interface ZipExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentIds: string[];
  projectName?: string;
  onSaved?: (result: SaveResult) => void;
}

export function ZipExportModal({
  isOpen,
  onClose,
  documentIds,
  projectName,
  onSaved,
}: ZipExportModalProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string>('');

  const handleClose = () => {
    setError('');
    onClose();
  };

  const handleExport = async () => {
    const target = beginSave();
    setIsExporting(true);
    try {
      const result = await exportDocuments(documentIds, { projectName, target });
      onSaved?.(result);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export documents');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Download as ZIP"
      size="sm"
      closeDisabled={isExporting}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isExporting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="folder_zip"
            loading={isExporting}
            onClick={handleExport}
          >
            Download ZIP
          </Button>
        </>
      }
    >
      <p className="text-body text-ink-body">
        {formatCountLabel(documentIds.length, 'document', 'documents')} will be packaged into
        one ZIP file and downloaded.
      </p>
      {error && (
        <InlineAlert tone="error" className="mt-3">
          {error}
        </InlineAlert>
      )}
    </Modal>
  );
}
