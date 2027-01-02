/*
The ways a search result is opened: the drawer beside the results on larger
screens, and the preview window. A /search/:id link on a phone opens the
preview window instead of the drawer.
*/

import type { Document } from '../../types';
import { DocumentDrawer, type DrawerDocumentState } from '../documents/detail/DocumentDrawer';
import { DocumentPreviewModal } from '../documents/detail/DocumentPreviewModal';
import type { ResultActions } from './useResultActions';

interface SearchDocumentViewsProps {
  drawerState: DrawerDocumentState | null;
  isPhone: boolean;
  preview: ResultActions['preview'];
  onCloseDrawer: () => void;
  onDelete: (documentId: string) => void;
  onChanged: (saved: Document) => void;
}

export function SearchDocumentViews({
  drawerState,
  isPhone,
  preview,
  onCloseDrawer,
  onDelete,
  onChanged,
}: SearchDocumentViewsProps) {
  return (
    <>
      {drawerState && !isPhone && (
        <DocumentDrawer
          state={drawerState}
          onClose={onCloseDrawer}
          onDelete={onDelete}
          onOpenPreview={preview.show}
          onChanged={onChanged}
        />
      )}

      {isPhone && drawerState?.status === 'ready' && !preview.document && (
        <DocumentPreviewModal document={drawerState.document} onClose={onCloseDrawer} />
      )}

      {preview.document && (
        <DocumentPreviewModal document={preview.document} onClose={preview.close} />
      )}
    </>
  );
}
