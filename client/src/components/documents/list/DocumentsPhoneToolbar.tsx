/*
The top of the documents list on phones: the title and count, the project
picker, and Filter and Sort buttons. Both buttons open the filter sheet, where
the filters and sort order are chosen.
*/

import { useState } from 'react';
import { Badge, Button, Dropdown, type DropdownOption } from '../../ui';
import { formatCount } from '../../../utils/format';
import { DocumentFilterSheet, type DocumentFilterSheetApply } from '../filters/DocumentFilterSheet';
import { ALL_PROJECTS, DOCUMENT_SORT_OPTIONS } from '../filters/documentFilters';
import type { DocumentFiltersState } from '../filters/useDocumentFilters';

interface DocumentsPhoneToolbarProps {
  filters: DocumentFiltersState;
  countLabel: string | null;
}

export function DocumentsPhoneToolbar({ filters, countLabel }: DocumentsPhoneToolbarProps) {
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const { chips } = filters;

  const projectOptions: DropdownOption<string>[] = [
    { value: ALL_PROJECTS, label: 'All projects' },
    ...filters.projects.map((p) => ({ value: p.id, label: p.name })),
  ];
  const sortLabel =
    DOCUMENT_SORT_OPTIONS.find((opt) => opt.value === filters.sortBy)?.label ?? '';

  const handleApplyFilterSheet = (next: DocumentFilterSheetApply) => {
    filters.handleApplyFilterSheet(next);
    setIsFilterSheetOpen(false);
  };

  const handleClearFilterSheet = () => {
    filters.handleClearAllFilters();
    setIsFilterSheetOpen(false);
  };

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-section text-ink">All documents</h1>
        {countLabel && (
          <span className="text-right text-small text-ink-muted tabular-nums" aria-live="polite">
            {countLabel}
          </span>
        )}
      </div>

      <Dropdown
        label="Project"
        value={filters.applied.projectId}
        options={projectOptions}
        onChange={filters.handleProjectChange}
        fullWidth
      />

      <div className="flex gap-2">
        <Button
          icon="tune"
          aria-haspopup="dialog"
          aria-label={chips.length > 0 ? `Filter, ${chips.length} applied` : undefined}
          onClick={() => setIsFilterSheetOpen(true)}
        >
          Filter
          {chips.length > 0 && <Badge tone="teal">{formatCount(chips.length)}</Badge>}
        </Button>
        <Button
          aria-haspopup="dialog"
          onClick={() => setIsFilterSheetOpen(true)}
          className="min-w-0 flex-1"
        >
          <span className="text-ink-muted">Sort:</span>
          <span className="min-w-0 flex-1 truncate text-left text-ink">{sortLabel}</span>
          <span
            className="material-symbols-outlined text-[20px] leading-none text-ink-muted"
            aria-hidden="true"
          >
            expand_more
          </span>
        </Button>
      </div>

      {isFilterSheetOpen && (
        <DocumentFilterSheet
          applied={filters.applied}
          sortBy={filters.sortBy}
          status={filters.statusFilter}
          appliedCount={chips.length}
          onApply={handleApplyFilterSheet}
          onClearAll={handleClearFilterSheet}
          onClose={() => setIsFilterSheetOpen(false)}
        />
      )}
    </>
  );
}
