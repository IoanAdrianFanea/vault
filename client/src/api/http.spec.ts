/*
Tests for apiFetch's handling of the server's PASSWORD_CHANGE_REQUIRED answer:
a user who must change a temporary password is sent to the change-password
page from wherever they are, including after a page refresh. Also checks that
apiRequest reports a refused request as an ApiError.
*/

import { describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, apiRequest, setAccessToken } from './http';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const passwordChangeRequired = () =>
  json(403, {
    statusCode: 403,
    error: 'Forbidden',
    code: 'PASSWORD_CHANGE_REQUIRED',
    message: 'Change your password to continue.',
  });

/** Replaces window.location, which jsdom cannot navigate, with a stand-in. */
function stubLocation(pathname: string) {
  const assign = vi.fn();
  vi.stubGlobal('location', { pathname, search: '', assign });
  return assign;
}

describe('apiFetch', () => {
  it('sends a user who must change their password to the change-password page', async () => {
    setAccessToken('token-1');
    vi.stubGlobal('fetch', vi.fn(async () => passwordChangeRequired()));
    const assign = stubLocation('/documents');

    await expect(apiFetch('/documents')).rejects.toThrow(
      'Change your password to continue.',
    );
    expect(assign).toHaveBeenCalledWith('/change-password');
  });

  it('does not redirect again when already on the change-password page', async () => {
    setAccessToken('token-1');
    vi.stubGlobal('fetch', vi.fn(async () => passwordChangeRequired()));
    const assign = stubLocation('/change-password');

    await expect(apiFetch('/projects')).rejects.toThrow(
      'Change your password to continue.',
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it('returns any other 403 to the caller unchanged', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json(403, { message: 'Only admins can access this resource' }),
      ),
    );
    const assign = stubLocation('/admin/users');

    const response = await apiFetch('/users');

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      message: 'Only admins can access this resource',
    });
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('apiRequest', () => {
  it("throws an ApiError with the server's status, code and message", async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          json(409, { message: 'Name is taken.', code: 'NAME_TAKEN' }),
        )
        .mockResolvedValueOnce(json(500, {})),
    );

    const refused = await apiRequest('/projects', {
      method: 'POST',
      body: { name: 'Site A' },
      fallback: 'Failed to create project',
    }).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(ApiError);
    expect(refused).toMatchObject({
      status: 409,
      code: 'NAME_TAKEN',
      message: 'Name is taken.',
    });

    // Without a message from the server, the caller's fallback is shown.
    await expect(
      apiRequest('/projects', { fallback: 'Failed to load projects' }),
    ).rejects.toMatchObject({ status: 500, message: 'Failed to load projects' });
  });
});
