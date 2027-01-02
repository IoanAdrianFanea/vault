/*
Tests for renaming and moving a document from its detail view: rename keeps
the extension, move offers the user's projects, and a refused save shows the
server's message.
*/

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../../api/http';
import type { Document } from '../../../types';
import { ToastProvider } from '../../ui';
import { DocumentEditActions } from './DocumentEditActions';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const DOCUMENT: Document = {
  id: 'doc-1',
  fileName: 'scan_0042.pdf',
  mimeType: 'application/pdf',
  fileSize: '1 KB',
  status: 'PROCESSED',
  uploadDate: '1 Dec 2026',
  projectId: 'p1',
  projectName: 'Riverside',
};

const savedDetail = (changes: object) => ({
  id: 'doc-1',
  projectId: 'p1',
  projectName: 'Riverside',
  originalFilename: 'scan_0042.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024,
  uploadedAt: '2026-12-01T10:00:00.000Z',
  status: 'PROCESSED',
  errorMessage: null,
  extractedAt: null,
  pageCount: 1,
  textPreview: null,
  ...changes,
});

/** Stubs the server and records each PATCH body. */
function stubServer(patchResponse: () => Response) {
  const patches: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (init?.method === 'PATCH') {
        patches.push(JSON.parse(String(init.body)));
        return patchResponse();
      }
      if (url.pathname === '/projects') {
        return json([
          { id: 'p1', name: 'Riverside' },
          { id: 'p2', name: 'Harbour' },
        ]);
      }
      return json({});
    }),
  );
  return patches;
}

function renderActions() {
  const onChanged = vi.fn();
  render(
    <ToastProvider>
      <DocumentEditActions document={DOCUMENT} onChanged={onChanged} />
    </ToastProvider>,
  );
  return onChanged;
}

describe('DocumentEditActions', () => {
  it('renames a document and keeps its extension', async () => {
    setAccessToken('token-1');
    const patches = stubServer(() =>
      json(savedDetail({ originalFilename: 'Invoice 0412.pdf' })),
    );
    const onChanged = renderActions();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Rename' }));
    const input = screen.getByLabelText('Name');
    expect(input).toHaveValue('scan_0042');
    expect(screen.getByText('.pdf')).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'Invoice 0412');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Document renamed')).toBeInTheDocument();
    expect(patches).toEqual([{ originalFilename: 'Invoice 0412.pdf' }]);
    expect(onChanged).toHaveBeenCalledWith(
      expect.objectContaining({ fileName: 'Invoice 0412.pdf' }),
    );
  });

  it('moves a document to another of the user’s projects', async () => {
    setAccessToken('token-1');
    const patches = stubServer(() =>
      json(savedDetail({ projectId: 'p2', projectName: 'Harbour' })),
    );
    const onChanged = renderActions();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Move' }));
    const select = screen.getByLabelText('Project');
    expect(
      await screen.findByRole('option', { name: 'Riverside (current)' }),
    ).toBeInTheDocument();

    await user.selectOptions(select, 'Harbour');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Move' }),
    );

    expect(await screen.findByText('Moved to Harbour')).toBeInTheDocument();
    expect(patches).toEqual([{ projectId: 'p2' }]);
    expect(onChanged).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'p2' }),
    );
  });

  it('focuses the project picker while the projects are still loading', async () => {
    setAccessToken('token-1');
    // The project list never arrives during this test.
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    renderActions();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Move' }));

    expect(screen.getByLabelText('Project')).toHaveFocus();
  });

  it("shows the server's message when the move is refused", async () => {
    setAccessToken('token-1');
    const message = 'You are not assigned to this project';
    stubServer(() => json({ statusCode: 403, message }, 403));
    const onChanged = renderActions();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Move' }));
    await screen.findByRole('option', { name: 'Harbour' });
    await user.selectOptions(screen.getByLabelText('Project'), 'Harbour');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Move' }),
    );

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });
});
