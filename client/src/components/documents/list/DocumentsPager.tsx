/*
Previous and Next buttons under the documents list, with the page number.
Shown only when the documents fill more than one page.
*/

import { formatCount } from '../../../utils/format';
import { Button } from '../../ui';

export interface DocumentsPagerProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}

export function DocumentsPager({ page, pageCount, onPageChange }: DocumentsPagerProps) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-2">
      <span className="text-small text-ink-muted tabular-nums">
        Page {formatCount(page)} of {formatCount(pageCount)}
      </span>
      <Button icon="chevron_left" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        Previous
      </Button>
      <Button
        icon="chevron_right"
        disabled={page >= pageCount}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
