/*
Shown in place of the documents list when it couldn't load (with Try again),
when no documents match the filters, or when there are no documents yet.
*/

import { Button, ButtonLink, EmptyState, InlineAlert } from '../../ui';

interface DocumentsEmptyStateProps {
  loadError: string;
  hasFilters: boolean;
  onRetry: () => void;
  onClearFilters: () => void;
}

export function DocumentsEmptyState({
  loadError,
  hasFilters,
  onRetry,
  onClearFilters,
}: DocumentsEmptyStateProps) {
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <InlineAlert tone="error">
          <p className="font-medium">Couldn't load documents.</p>
          <p>{loadError}</p>
        </InlineAlert>
        <Button
          variant="secondary"
          size="sm"
          icon="refresh"
          onClick={onRetry}
        >
          Try again
        </Button>
      </div>
    );
  }

  return hasFilters ? (
    <EmptyState
      className="rounded border border-line"
      icon="filter_alt_off"
      title="No documents match these filters"
      description="Remove a filter or clear them all."
      action={
        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <EmptyState
      className="rounded border border-line"
      icon="folder_open"
      title="No documents yet"
      description="Upload PDF, JPG or PNG files to add them to the register."
      action={
        <ButtonLink to="/upload" variant="dark" size="sm" icon="add">
          Upload document
        </ButtonLink>
      }
    />
  );
}
