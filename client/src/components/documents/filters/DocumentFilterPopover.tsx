/*
Popover form for filtering documents by keyword and project. Edits a draft and
applies it only on submit.
*/


import { useId, useState, type FormEvent } from 'react';
import type { Project } from '../../../api/projects';
import { Badge, Button, FormField, Input, Popover, Select } from '../../ui';
import {
  ALL_PROJECTS,
  normaliseFilters,
  type AppliedFilters,
} from './documentFilters';

export interface DocumentFilterPopoverProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  applied: AppliedFilters;
  projects: Project[];
  appliedCount: number;
  onApply: (next: AppliedFilters) => void;
  onClearAll: () => void;
}

interface FilterPanelProps {
  applied: AppliedFilters;
  projects: Project[];
  appliedCount: number;
  onApply: (next: AppliedFilters) => void;
  onClearAll: () => void;
}

function FilterPanel({
  applied,
  projects,
  appliedCount,
  onApply,
  onClearAll,
}: FilterPanelProps) {
  const [draft, setDraft] = useState<AppliedFilters>(applied);
  const keywordId = useId();
  const projectFieldId = useId();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onApply(normaliseFilters(draft));
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-body font-semibold text-ink">Filter documents</h2>
        {appliedCount > 0 && (
          <span className="text-label uppercase text-ink-muted tabular-nums">
            {appliedCount} applied
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Search keywords" htmlFor={keywordId} className="col-span-2">
          <Input
            id={keywordId}
            size="sm"
            leadingIcon="search"
            placeholder="File name or document text"
            value={draft.keyword}
            onChange={(e) => setDraft((prev) => ({ ...prev, keyword: e.target.value }))}
          />
        </FormField>

        <FormField label="Project" htmlFor={projectFieldId}>
          <Select
            id={projectFieldId}
            size="sm"
            value={draft.projectId}
            onChange={(e) => setDraft((prev) => ({ ...prev, projectId: e.target.value }))}
          >
            <option value={ALL_PROJECTS}>All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </FormField>

      </div>

      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <Button variant="ghost" size="sm" onClick={onClearAll}>
          Clear all
        </Button>
        <Button type="submit" variant="dark" size="sm">
          Apply filters
        </Button>
      </div>
    </form>
  );
}

export function DocumentFilterPopover({
  isOpen,
  onOpenChange,
  applied,
  projects,
  appliedCount,
  onApply,
  onClearAll,
}: DocumentFilterPopoverProps) {
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      label="Filter documents"
      kind="dialog"
      align="start"
      panelClassName="w-[520px] p-3"
      renderTrigger={(triggerProps) => (
        <Button
          {...triggerProps}
          variant="secondary"
          size="sm"
          icon="tune"
          aria-label={appliedCount > 0 ? `Filter, ${appliedCount} applied` : undefined}
        >
          Filter
          {appliedCount > 0 && <Badge tone="teal">{appliedCount}</Badge>}
        </Button>
      )}
    >
      {({ close }) => (
        <FilterPanel
          applied={applied}
          projects={projects}
          appliedCount={appliedCount}
          onApply={(next) => {
            onApply(next);
            close();
          }}
          onClearAll={() => {
            onClearAll();
            close();
          }}
        />
      )}
    </Popover>
  );
}
