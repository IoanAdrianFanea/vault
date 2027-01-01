/*
Shared request helpers for every API call. apiFetch adds the access token,
refreshes it once on a 401 and retries, and turns network, rate-limit and size
failures into readable errors. It also holds the access token in session
storage and sends the user to the login page when their session has ended, or
to the change-password page when the server says they must replace a temporary
password. apiRequest and apiDownload build on it: they send JSON or a form,
and turn a refused request into an ApiError with the server's message.
*/

import { getFilenameFromContentDisposition } from '../utils/contentDisposition';

export const API_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:3000');

export const TOO_MANY_ATTEMPTS_MESSAGE = 'Too many attempts. Wait a few minutes and try again.';
export const SESSION_ENDED_MESSAGE = 'Your session has ended. Sign in again.';
export const SERVER_UNAVAILABLE_MESSAGE = "Can't reach the server right now. Try again in a moment.";
export const PASSWORD_CHANGE_REQUIRED_MESSAGE = 'Change your password to continue.';

// The server's error code for a user who must change a temporary password.
const PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED';
const CHANGE_PASSWORD_PATH = '/change-password';

const ACCESS_TOKEN_KEY = 'accessToken';
const PUBLIC_PATHS = ['/login', '/register', '/verify-email'];

export function getAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

/**
 * A request the server refused, or that never reached it. `status` is the HTTP
 * status (0 when the server couldn't be reached) and `code` the server's error
 * code, when it sends one. The message is the server's, or the caller's
 * fallback when the server sends none.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Builds the ApiError for a refused request. Validation errors come as a list
 * of messages, joined here into sentences.
 */
async function toApiError(response: Response, fallback: string): Promise<ApiError> {
  const data = await response.json().catch(() => null);
  const message = data?.message;
  const text =
    typeof message === 'string'
      ? message
      : Array.isArray(message) && message.every((item) => typeof item === 'string')
        ? message.join(' ')
        : fallback;
  return new ApiError(text, response.status, typeof data?.code === 'string' ? data.code : undefined);
}

export async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  return (await toApiError(response, fallback)).message;
}

export type RefreshResult =
  | { kind: 'ok'; token: string }
  | { kind: 'signed-out' }
  | { kind: 'unavailable' };

let inFlight: Promise<RefreshResult> | null = null;

async function performRefresh(): Promise<RefreshResult> {
  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });

    if (response.ok) {
      const body = await response.json().catch(() => null);
      if (body && typeof body.accessToken === 'string') {
        setAccessToken(body.accessToken);
        return { kind: 'ok', token: body.accessToken };
      }
      return { kind: 'unavailable' };
    }
    if (response.status === 401 || response.status === 403) {
      return { kind: 'signed-out' };
    }
    return { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

export function refreshAccessToken(): Promise<RefreshResult> {
  if (inFlight) return inFlight;

  const run = async (): Promise<RefreshResult> => {
    if (!('locks' in navigator)) return performRefresh();
    return await navigator.locks.request('docindex-auth-refresh', () => performRefresh());
  };

  const tracked = run().finally(() => {
    inFlight = null;
  });
  inFlight = tracked;
  return tracked;
}

export async function ensureSession(): Promise<'signed-in' | 'signed-out' | 'unavailable'> {
  if (getAccessToken()) return 'signed-in';
  const result = await refreshAccessToken();
  return result.kind === 'ok' ? 'signed-in' : result.kind;
}

let redirecting = false;

function handleSessionEnded(): void {
  clearAccessToken();
  if (redirecting || PUBLIC_PATHS.includes(window.location.pathname)) return;
  redirecting = true;
  window.location.assign(
    `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
  );
}

let redirectingToPasswordChange = false;

function handlePasswordChangeRequired(): void {
  if (redirectingToPasswordChange || window.location.pathname === CHANGE_PASSWORD_PATH) return;
  redirectingToPasswordChange = true;
  window.location.assign(CHANGE_PASSWORD_PATH);
}

export async function apiFetch(
  path: string,
  init: RequestInit & { auth?: boolean } = {},
): Promise<Response> {
  const { auth = true, headers, ...rest } = init;

  const send = (token: string | null) => {
    const requestHeaders = new Headers(headers);
    if (auth && token) requestHeaders.set('Authorization', `Bearer ${token}`);
    return fetch(`${API_URL}${path}`, { ...rest, headers: requestHeaders, credentials: 'include' });
  };

  let token: string | null = null;
  if (auth) {
    token = getAccessToken();
    if (!token) {
      const result = await refreshAccessToken();
      if (result.kind === 'signed-out') {
        handleSessionEnded();
        throw new ApiError(SESSION_ENDED_MESSAGE, 401);
      }
      if (result.kind === 'unavailable') {
        throw new ApiError(SERVER_UNAVAILABLE_MESSAGE, 0);
      }
      token = result.token;
    }
  }

  let response: Response;
  try {
    response = await send(token);
  } catch {
    throw new ApiError(SERVER_UNAVAILABLE_MESSAGE, 0);
  }

  if (auth && response.status === 401) {
    const result = await refreshAccessToken();
    if (result.kind === 'signed-out') {
      handleSessionEnded();
      throw new ApiError(SESSION_ENDED_MESSAGE, 401);
    }
    if (result.kind === 'unavailable') {
      throw new ApiError(SERVER_UNAVAILABLE_MESSAGE, 0);
    }
    try {
      response = await send(result.token);
    } catch {
      throw new ApiError(SERVER_UNAVAILABLE_MESSAGE, 0);
    }
    if (response.status === 401) {
      handleSessionEnded();
      throw new ApiError(SESSION_ENDED_MESSAGE, 401);
    }
  }

  if (auth && response.status === 403) {
    const body = await response.clone().json().catch(() => null);
    if (body?.code === PASSWORD_CHANGE_REQUIRED) {
      handlePasswordChangeRequired();
      throw new ApiError(
        typeof body.message === 'string' ? body.message : PASSWORD_CHANGE_REQUIRED_MESSAGE,
        403,
        PASSWORD_CHANGE_REQUIRED,
      );
    }
  }

  if (response.status === 413) {
    throw await toApiError(response, 'The file is too large to upload.');
  }
  if (response.status === 429) {
    throw await toApiError(response, TOO_MANY_ATTEMPTS_MESSAGE);
  }

  return response;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** Sent as JSON, or as it is when it is a FormData (file uploads). */
  body?: unknown;
  /** False for the requests made before signing in. */
  auth?: boolean;
  /** The message to show when the server refuses and sends none. */
  fallback: string;
}

/** Sends a request and throws an ApiError when the server refuses it. */
async function send(
  path: string,
  { method = 'GET', body, auth, fallback }: ApiRequestOptions,
): Promise<Response> {
  const isForm = body instanceof FormData;
  const response = await apiFetch(path, {
    method,
    auth,
    ...(body !== undefined && {
      body: isForm ? body : JSON.stringify(body),
      headers: isForm ? undefined : { 'Content-Type': 'application/json' },
    }),
  });
  if (!response.ok) throw await toApiError(response, fallback);
  return response;
}

/**
 * Sends a request and returns its JSON answer as T, a shape from the API
 * contract (see schema.ts). Answers without a body return undefined.
 */
export async function apiRequest<T = void>(path: string, options: ApiRequestOptions): Promise<T> {
  const response = await send(path, options);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Downloads a file: its content, and the name the server gives it or fallbackName. */
export async function apiDownload(
  path: string,
  options: ApiRequestOptions & { fallbackName: string },
): Promise<{ blob: Blob; filename: string }> {
  const response = await send(path, options);
  return {
    blob: await response.blob(),
    filename: getFilenameFromContentDisposition(
      response.headers.get('Content-Disposition'),
      options.fallbackName,
    ),
  };
}
