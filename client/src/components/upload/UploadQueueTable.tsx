/*
The Upload page's queue on desktop and tablet: each file with its size and
upload status, and a button to remove it while it is not uploading.
*/

import {
  Badge,
  DataTable,
  IconButton,
  Spinner,
  TableCell,
  TableHeaderCell,
  TableRow,
} from '../ui';
import { formatFileSize } from '../../utils/format';
import type { UploadQueueItem } from './uploadQueue';

interface UploadQueueTableProps {
  queue: UploadQueueItem[];
  isUploading: boolean;
  onRemove: (id: string) => void;
}

export function UploadQueueTable({ queue, isUploading, onRemove }: UploadQueueTableProps) {
  return (
    <DataTable label="Upload queue" fixed>
      <thead>
        <TableRow>
          <TableHeaderCell>File name</TableHeaderCell>
          <TableHeaderCell align="end" className="w-[100px]">
            Size
          </TableHeaderCell>
          <TableHeaderCell className="w-[140px]">Status</TableHeaderCell>
          <TableHeaderCell className="w-10">
            <span className="sr-only">Remove</span>
          </TableHeaderCell>
        </TableRow>
      </thead>
      <tbody>
        {queue.map((item) => (
          <TableRow key={item.id}>
            <TableCell>
              <span
                className="block truncate font-medium text-ink"
                title={item.file.name}
              >
                {item.file.name}
              </span>
            </TableCell>
            <TableCell align="end">
              <span className="text-small text-ink-muted tabular-nums">
                {formatFileSize(item.file.size)}
              </span>
            </TableCell>
            <TableCell>
              {item.status === 'waiting' ? (
                <Badge tone="slate">Waiting</Badge>
              ) : item.status === 'uploading' ? (
                <Badge tone="amber">
                  <Spinner size="sm" />
                  <span>Uploading</span>
                </Badge>
              ) : item.status === 'uploaded' ? (
                <Badge tone="teal" dot>
                  Uploaded
                </Badge>
              ) : (
                <Badge tone="red" dot title={item.errorMessage}>
                  Failed
                </Badge>
              )}
            </TableCell>
            <TableCell align="end">
              {(item.status === 'waiting' || item.status === 'failed') &&
                !isUploading && (
                  <IconButton
                    icon="close"
                    size="sm"
                    label={`Remove ${item.file.name}`}
                    onClick={() => onRemove(item.id)}
                  />
                )}
            </TableCell>
          </TableRow>
        ))}
      </tbody>
    </DataTable>
  );
}
