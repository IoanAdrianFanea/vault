/*
Tests for the sign-in page. Only the network is faked: fetch answers like the
server would, and everything else (page, router, API helpers) is the real code.
*/

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { getAccessToken } from '../api/http';
import Login from './Login';

/** Fakes the server: maps a request path to the response it returns. */
function fakeServer(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname;
    const respond = routes[path];
    if (!respond) throw new Error(`Unexpected request to ${path}`);
    return respond();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

// No refresh cookie: the visitor is signed out.
const signedOut = () => json(401, { message: 'Unauthorized' });

function renderLoginPage() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/documents" element={<p>Documents page</p>} />
        <Route path="/change-password" element={<p>Change password page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function signIn(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('Login page', () => {
  it('shows the sign-in form to a signed-out visitor', async () => {
    fakeServer({ '/auth/refresh': signedOut });

    renderLoginPage();

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument();
  });

  it("shows the server's message when sign-in fails", async () => {
    fakeServer({
      '/auth/refresh': signedOut,
      '/auth/login': () => json(401, { message: 'Invalid email or password' }),
    });

    renderLoginPage();
    await signIn('someone@example.com', 'wrong-password');

    expect(
      await screen.findByText('Invalid email or password'),
    ).toBeInTheDocument();
    expect(getAccessToken()).toBeNull();
  });

  it('sends a user with a temporary password to change it', async () => {
    fakeServer({
      '/auth/refresh': signedOut,
      '/auth/login': () =>
        json(200, { accessToken: 'token-1', mustChangePassword: true }),
    });

    renderLoginPage();
    await signIn('someone@example.com', 'Temporary-password-1');

    expect(await screen.findByText('Change password page')).toBeInTheDocument();
    expect(getAccessToken()).toBe('token-1');
  });
});
