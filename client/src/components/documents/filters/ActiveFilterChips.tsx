/*
Row of removable chips showing the filters currently applied to the documents
list, with a clear-all action.
*/


import { Chip, TextAction } from '../../ui';
import type { FilterChip } from './documentFilters';

export interface ActiveFilterChipsProps {
  chips: FilterChip[];
  onRemove: (key: string) => void;
  onClearAll: () => void;
}

export function ActiveFilterChips({
  chips,
  onRemove,
  onClearAll,
}: ActiveFilterChipsProps) {
  if (chips.length === 0) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="Active filters"
      className="flex shrink-0 flex-wrap items-center gap-1.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:py-0.5"
    >
      {chips.map((chip) => (
        <Chip
          key={chip.key}
          label={chip.label}
          value={chip.value}
          onRemove={() => onRemove(chip.key)}
        />
      ))}
      <TextAction tone="accent" className="ml-1 max-md:shrink-0" onClick={onClearAll}>
        Clear all
      </TextAction>
    </div>
  );
}
