/*
Tests for the admin's create-user form: the temporary password must meet the
same minimum length as the server and the change-password form.
*/

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../../api/http';
import { CreateUserModal } from './CreateUserModal';

const createdUser = {
  id: 'user-1',
  email: 'new@example.com',
  fullName: 'New User',
  role: 'USER',
  accountStatus: 'ACTIVE',
  createdAt: '2026-12-29T10:00:00.000Z',
};

async function fillIn(password: string) {
  const user = userEvent.setup();
  render(<CreateUserModal isOpen onClose={vi.fn()} onCreated={vi.fn()} />);
  await user.type(screen.getByLabelText('Full name'), 'New User');
  await user.type(screen.getByLabelText('Email'), 'new@example.com');
  await user.type(screen.getByLabelText('Temporary password'), password);
  await user.click(screen.getByRole('button', { name: 'Create user' }));
}

describe('CreateUserModal', () => {
  it('refuses a temporary password shorter than 10 characters', async () => {
    setAccessToken('token-1');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await fillIn('abcdefghi');

    expect(
      await screen.findByText(
        'Temporary password must be at least 10 characters.',
      ),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a 10-character temporary password to the server', async () => {
    setAccessToken('token-1');
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(createdUser), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await fillIn('abcdefghij');

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(new URL(url).pathname).toBe('/users');
    expect(JSON.parse(String(init.body))).toMatchObject({
      password: 'abcdefghij',
    });
  });
});
