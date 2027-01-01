/*
Tests that the user and filter API helpers pass on the server's message when
a request is refused. Validation errors come as a list of messages, which
must read as sentences, not as one comma-joined string.
*/

import { describe, expect, it, vi } from 'vitest';
import { filtersService } from './filters';
import { ApiError, setAccessToken } from './http';
import { createUser } from './users';

const MESSAGES = ["Filter name can't be blank.", 'Pick a filter type.'];
const READABLE = "Filter name can't be blank. Pick a filter type.";

/** Answers every request with a 400 that lists two validation messages. */
function refuseWithMessages() {
  setAccessToken('token-1');
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            statusCode: 400,
            error: 'Bad Request',
            message: MESSAGES,
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
    ),
  );
}

describe('API error messages', () => {
  it.each([
    [
      'createUser',
      () =>
        createUser({
          fullName: 'New User',
          email: 'new@example.com',
          password: 'abcdefghij',
          role: 'USER',
        }),
    ],
    ['createFilter', () => filtersService.createFilter('  ', 'TEXT')],
  ])('%s shows a list of server messages as sentences', async (_name, call) => {
    refuseWithMessages();

    await expect(call()).rejects.toThrow(new ApiError(READABLE, 400));
  });
});
