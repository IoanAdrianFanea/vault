/*
Scrollable content wrapper used by each admin page, with an optional toolbar
and page message above the content, and extra bottom space when a bulk action
bar is showing.
*/


import type { ReactNode } from 'react';
import type { PageAlert } from '../../../hooks/usePageAlert';
import { InlineAlert } from '../../ui';

export interface AdminSectionProps {
  toolbarStart?: ReactNode;
  toolbarEnd?: ReactNode;
  /** The page's message, such as the result of the last action. */
  alert?: PageAlert;
  bulkBarSpace?: boolean;
  children: ReactNode;
}

export function AdminSection({
  toolbarStart,
  toolbarEnd,
  alert,
  bulkBarSpace = false,
  children,
}: AdminSectionProps) {
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto custom-scrollbar px-4 pt-3 ${
        bulkBarSpace ? 'pb-20' : 'pb-4'
      }`}
    >
      {(toolbarStart || toolbarEnd) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">{toolbarStart}</div>
          {toolbarEnd && (
            <div className="ml-auto flex items-center gap-2">{toolbarEnd}</div>
          )}
        </div>
      )}
      {alert?.message && (
        <InlineAlert tone={alert.message.tone} onDismiss={alert.dismiss}>
          {alert.message.message}
        </InlineAlert>
      )}
      {children}
    </div>
  );
}
