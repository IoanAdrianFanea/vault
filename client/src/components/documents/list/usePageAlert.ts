/*
The one message shown above the documents list: the result of the last action,
or a notice passed in by the previous page (for example after an upload).
*/

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { readRouteNotice } from '../../../utils/routeNotice';

export interface PageAlertMessage {
  tone: 'error' | 'warning' | 'success';
  message: string;
}

export type PageAlert = ReturnType<typeof usePageAlert>;

export function usePageAlert() {
  const navigate = useNavigate();
  const location = useLocation();
  const [initialNotice] = useState(() => readRouteNotice(location.state));
  const [message, setMessage] = useState<PageAlertMessage | null>(initialNotice);

  // Stops a reload showing the notice again.
  useEffect(() => {
    if (initialNotice) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    message,
    /** Shows a message, or clears it with null. */
    show: setMessage,
    dismiss: () => setMessage(null),
  };
}
