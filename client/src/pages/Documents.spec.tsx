/*
Tests for the documents page: actions whose backend doesn't exist yet (Retry
on a failed document, Generate register PDF) are not shown.
*/

import { render, screen } from '@testing-library/react';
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

describe('Documents page', () => {
  it('shows no Retry or Generate register PDF actions', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(String(input)).pathname;
        if (path === '/documents') {
          return json([
            {
              id: 'doc-1',
              projectId: 'p1',
              projectName: 'First project',
              originalFilename: 'scan.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 100,
              uploadedAt: '2026-12-01T10:00:00.000Z',
              status: 'FAILED',
              errorMessage: "Couldn't read text from this file.",
              uploadedByEmail: 'jane@example.com',
            },
          ]);
        }
        if (path === '/documents/status-counts') return json({ FAILED: 1 });
        return json([]);
      }),
    );
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/documents']}>
        <Routes>
          <Route path="/documents" element={<Documents />} />
        </Routes>
      </MemoryRouter>,
    );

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
});
