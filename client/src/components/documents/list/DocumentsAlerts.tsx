/*
The messages above the documents list: the last action's result, a note when
documents are still processing after polling stopped, and a screen-reader
loading status.
*/

import { InlineAlert } from '../../ui';
import type { DocumentListState } from './useDocumentList';
import type { PageAlert } from '../../../hooks/usePageAlert';

interface DocumentsAlertsProps {
  list: DocumentListState;
  pageAlert: PageAlert;
}

export function DocumentsAlerts({ list, pageAlert }: DocumentsAlertsProps) {
  const { message } = pageAlert;
  return (
    <>
      {message && (
        <InlineAlert tone={message.tone} onDismiss={pageAlert.dismiss}>
          {message.message}
        </InlineAlert>
      )}

      {list.pollTimedOut && list.hasInProgress && (
        <InlineAlert tone="info">
          Some documents are still processing. Refresh the page to check again.
        </InlineAlert>
      )}

      {list.isLoading && (
        <p className="sr-only" role="status">
          Loading documents…
        </p>
      )}
    </>
  );
}
