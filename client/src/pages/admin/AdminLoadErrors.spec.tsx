/*
Tests that an admin page whose first load fails shows only the error: no empty
table and no empty-state message that would claim there is nothing there.
*/

import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../api/http';
import AdminArchive from './AdminArchive';
import AdminProjects from './AdminProjects';
import AdminRecycleBin from './AdminRecycleBin';

const renderWithFailingServer = (page: ReactElement) => {
  setAccessToken('token-1');
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ statusCode: 500, message: 'Database unavailable' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
    ),
  );
  render(<MemoryRouter>{page}</MemoryRouter>);
};

describe('Admin pages when the first load fails', () => {
  it('Projects shows the error without an empty table', async () => {
    renderWithFailingServer(<AdminProjects />);
    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('Archive shows the error without an empty table', async () => {
    renderWithFailingServer(<AdminArchive />);
    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('Recycle bin shows the error without saying it has no deleted documents', async () => {
    renderWithFailingServer(<AdminRecycleBin />);
    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No deleted documents')).not.toBeInTheDocument();
  });
});
