/*
Tests for the upload page: no project is chosen for the user, so they must pick
one before uploading.
*/

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../api/http';
import Upload from './Upload';

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

describe('Upload page', () => {
  it('starts with no project chosen', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        new URL(String(input)).pathname === '/projects'
          ? json([{ id: 'p1', name: 'First project' }])
          : json([]),
      ),
    );

    render(
      <MemoryRouter>
        <Upload />
      </MemoryRouter>,
    );

    await screen.findByRole('option', { name: 'First project' });
    expect(screen.getByLabelText('Project')).toHaveValue('');
  });
});
