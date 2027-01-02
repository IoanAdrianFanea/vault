/*
One deleted project, opened from the recycle bin's Projects tab: its details,
buttons to restore it or delete it permanently, and its deleted documents.
*/

import type { DeletedDocument, DeletedProject } from '../../../api/recycleBin';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  InlineAlert,
  TableCell,
  TableHeaderCell,
  TableRow,
  TextAction,
} from '../../ui';
import { formatCountLabel, formatDate, formatFileSize } from '../../../utils/format';
import type { PageAlert } from '../../../hooks/usePageAlert';
import { getExpiryDisplay } from './recycleBinExpiry';

interface DeletedProjectViewProps {
  project: DeletedProject;
  documents: DeletedDocument[];
  isLoading: boolean;
  /** The page's message, shown above the documents. */
  pageAlert: PageAlert;
  onBack: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

export function DeletedProjectView({
  project,
  documents,
  isLoading,
  pageAlert,
  onBack,
  onRestore,
  onDelete,
}: DeletedProjectViewProps) {
  return (
    <div className="space-y-4">
      <TextAction
        tone="muted"
        onClick={onBack}
        className="inline-flex items-center gap-1 mb-1"
      >
        <span
          className="material-symbols-outlined text-[14px]"
          aria-hidden="true"
        >
          arrow_back
        </span>
        <span>Back to recycle bin</span>
      </TextAction>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-section text-ink">
              {project.name}
            </h2>
            {project.isArchived && (
              <Badge
                tone="slate"
                title="Stored in the project archive – restore the whole project"
              >
                Archived
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-small text-ink-muted tabular-nums">
            {formatCountLabel(
              project.documentCount,
              'document',
              'documents',
            )}{' '}
            · Deleted {formatDate(project.deletedAt)} by{' '}
            {project.deletedByName ??
              project.deletedByEmail ??
              '—'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon="restore_from_trash"
            onClick={onRestore}
          >
            Restore
          </Button>
          <Button
            variant="danger"
            size="sm"
            icon="delete_forever"
            onClick={onDelete}
          >
            Delete permanently
          </Button>
        </div>
      </div>

      {pageAlert.message && (
        <InlineAlert tone={pageAlert.message.tone} onDismiss={pageAlert.dismiss}>
          {pageAlert.message.message}
        </InlineAlert>
      )}

      {isLoading && documents.length === 0 ? null : documents.length === 0 ? (
        <EmptyState
          icon="description"
          title="No deleted documents"
        />
      ) : (
        <DataTable
          label={`Deleted documents in ${project.name}`}
          fixed
          busy={isLoading}
          tableClassName="max-lg:min-w-[600px] touch:min-w-[600px]"
        >
          <thead>
            <TableRow>
              <TableHeaderCell>Document</TableHeaderCell>
              <TableHeaderCell>Deleted by</TableHeaderCell>
              <TableHeaderCell className="w-[110px]">
                Deleted
              </TableHeaderCell>
              <TableHeaderCell className="w-[110px]">
                Expires
              </TableHeaderCell>
            </TableRow>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const exp = getExpiryDisplay(doc.daysRemaining);

              return (
                <TableRow key={doc.id}>
                  <TableCell>
                    <span
                      className="block truncate font-medium text-ink"
                      title={doc.originalFilename}
                    >
                      {doc.originalFilename}
                    </span>
                    <span className="block text-small text-ink-muted tabular-nums">
                      {formatFileSize(doc.sizeBytes)}
                    </span>
                  </TableCell>
                  <TableCell className="truncate">
                    {doc.deletedByName ?? doc.deletedByEmail ?? '—'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-small text-ink-muted tabular-nums">
                    {formatDate(doc.deletedAt)}
                  </TableCell>
                  <TableCell>
                    {exp.tone ? (
                      <Badge tone={exp.tone}>{exp.label}</Badge>
                    ) : (
                      <span className="text-small text-ink-muted tabular-nums">
                        {exp.label}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
