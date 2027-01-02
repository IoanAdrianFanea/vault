/*
The document shown in the drawer, loaded from the id in the URL (/search/:id).
*/

import { useEffect, useState } from 'react';
import { documentsService } from '../../api/documents';
import { toUiDocument } from '../documents/documentConvert';
import type { DrawerDocumentState } from '../documents/detail/DocumentDrawer';

export function useDrawerDocument(id: string | undefined) {
  const [state, setState] = useState<DrawerDocumentState | null>(null);

  useEffect(() => {
    if (!id) {
      setState(null);
      return;
    }

    let isActive = true;
    setState({ status: 'loading' });

    documentsService
      .getDocument(id)
      .then((apiDoc) => {
        if (!isActive) return;
        setState({ status: 'ready', document: toUiDocument(apiDoc) });
      })
      .catch((err) => {
        if (!isActive) return;
        setState({
          status: 'error',
          message: err instanceof Error ? err.message : "Couldn't load this document.",
        });
      });

    return () => {
      isActive = false;
    };
  }, [id]);

  return { state, setState };
}
