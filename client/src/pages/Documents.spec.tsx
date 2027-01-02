/*
Tests for the documents page: actions whose backend doesn't exist yet (Retry
on a failed document, Generate register PDF) are not shown, the list pages
through the documents 50 at a time, its state comes from the URL, Shift-click
ticks a range of rows, and a keyword shows where it matched.
*/

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../api/http';
import Documents from './Documents';

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

const listItem = (id: string, fileName: string) => ({
  id,
  projectId: 'p1',
  projectName: 'First project',
  originalFilename: fileName,
  mimeType: 'application/pdf',
  sizeBytes: 100,
  uploadedAt: '2026-12-01T10:00:00.000Z',
  status: 'PROCESSED',
  errorMessage: null,
  uploadedByEmail: 'jane@example.com',
});

const renderDocumentsPage = (url = '/documents') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/documents" element={<Documents />} />
      </Routes>
    </MemoryRouter>,
  );

describe('Documents page', () => {
  it('shows no Retry or Generate register PDF actions', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(String(input)).pathname;
        if (path === '/documents') {
          return json({
            items: [
              {
                ...listItem('doc-1', 'scan.pdf'),
                status: 'FAILED',
                errorMessage: "Couldn't read text from this file.",
              },
            ],
            total: 1,
            page: 1,
            pageSize: 50,
          });
        }
        if (path === '/documents/status-counts') return json({ FAILED: 1 });
        return json([]);
      }),
    );
    const user = userEvent.setup();

    renderDocumentsPage();

    expect(
      await screen.findByRole('button', { name: 'Preview scan.pdf' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Retry processing/ }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Export/ }));
    expect(await screen.findAllByRole('menuitem')).not.toHaveLength(0);
    expect(
      screen.queryByRole('menuitem', { name: /Generate register PDF/ }),
    ).not.toBeInTheDocument();
  });

  it('shows which documents are on screen and moves between pages', async () => {
    setAccessToken('token-1');
    const total = 120;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        if (url.pathname === '/documents') {
          const page = Number(url.searchParams.get('page') ?? '1');
          const first = (page - 1) * 50 + 1;
          const last = Math.min(page * 50, total);
          const items = [];
          for (let n = first; n <= last; n++) items.push(listItem(`doc-${n}`, `file-${n}.pdf`));
          return json({ items, total, page, pageSize: 50 });
        }
        if (url.pathname === '/documents/status-counts') return json({ PROCESSED: total });
        return json([]);
      }),
    );
    const user = userEvent.setup();

    renderDocumentsPage();

    expect(await screen.findByText('Showing 1–50 of 120 documents')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Showing 51–100 of 120 documents')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Preview file-51.pdf' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Preview file-1.pdf' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Showing 101–120 of 120 documents')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('opens the list the URL describes, and a new sort order goes back to page 1', async () => {
    setAccessToken('token-1');
    const listQueries: URLSearchParams[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        if (url.pathname === '/documents') {
          listQueries.push(url.searchParams);
          const page = Number(url.searchParams.get('page') ?? '1');
          return json({ items: [listItem(`doc-${page}`, `file-${page}.pdf`)], total: 120, page, pageSize: 50 });
        }
        if (url.pathname === '/documents/status-counts') return json({ PROCESSED: 120 });
        return json([]);
      }),
    );
    const user = userEvent.setup();

    renderDocumentsPage('/documents?page=2&sort=name-asc&keyword=invoice&status=PROCESSED');

    expect(await screen.findByText('Showing 51–51 of 120 documents')).toBeInTheDocument();
    expect(Object.fromEntries(listQueries[0])).toEqual({
      page: '2',
      sortBy: 'name-asc',
      mainFilter: 'invoice',
      status: 'PROCESSED',
    });

    // The Document column header switches the name sort from A–Z to Z–A.
    await user.click(screen.getByRole('button', { name: /^Document/ }));
    expect(await screen.findByText('Showing 1–1 of 120 documents')).toBeInTheDocument();
    expect(Object.fromEntries(listQueries[listQueries.length - 1])).toEqual({
      sortBy: 'name-desc',
      mainFilter: 'invoice',
      status: 'PROCESSED',
    });
  });

  it('shows where the keyword matched, with the match highlighted', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(String(input)).pathname;
        if (path === '/documents') {
          const item = { ...listItem('doc-1', 'weekly.pdf'), snippet: 'The <mark>concrete</mark> pour' };
          return json({ items: [item], total: 1, page: 1, pageSize: 50 });
        }
        if (path === '/documents/status-counts') return json({ PROCESSED: 1 });
        return json([]);
      }),
    );

    renderDocumentsPage('/documents?keyword=concrete');

    const table = await screen.findByRole('table', { name: 'Documents' });
    const match = await within(table).findByText('concrete');
    expect(match.tagName).toBe('MARK');
    expect(match.parentElement).toHaveTextContent('The concrete pour');
  });

  it('ticks every row between two ticked rows on Shift-click', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(String(input)).pathname;
        if (path === '/documents') {
          const items = [1, 2, 3, 4].map((n) => listItem(`doc-${n}`, `file-${n}.pdf`));
          return json({ items, total: 4, page: 1, pageSize: 50 });
        }
        if (path === '/documents/status-counts') return json({ PROCESSED: 4 });
        return json([]);
      }),
    );
    const user = userEvent.setup();

    renderDocumentsPage();

    await user.click(await screen.findByRole('checkbox', { name: 'Select file-1.pdf' }));
    await user.keyboard('{Shift>}');
    await user.click(screen.getByRole('checkbox', { name: 'Select file-3.pdf' }));
    await user.keyboard('{/Shift}');

    expect(screen.getByText('3 selected')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Select file-2.pdf' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Select file-4.pdf' })).not.toBeChecked();
  });
});
