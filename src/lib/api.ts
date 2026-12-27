import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';

export type Role = 'inspector' | 'supervisor';

export type User = { id: string; email: string; name: string; role: Role };

export type Session = { accessToken: string; refreshToken: string; user: User };

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string;
};

async function raw<T>(path: string, options: RequestOptions): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        ...(options.accessToken ? { authorization: `Bearer ${options.accessToken}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const text = await response.text();
    const payload = text ? (JSON.parse(text) as unknown) : null;

    if (!response.ok) {
      const error = (payload as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiError(
        error?.code ?? 'request_failed',
        error?.message ?? 'Something went wrong. Try again.',
        response.status,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('timeout', 'The server took too long to answer. Check your connection.', 0);
    }
    throw new ApiError('network', 'No connection to the server. Check your signal and try again.', 0);
  } finally {
    clearTimeout(timer);
  }
}

export async function login(email: string, password: string, deviceId: string): Promise<Session> {
  return raw<Session>('/api/auth/login', {
    method: 'POST',
    body: { email: email.trim().toLowerCase(), password, deviceId },
  });
}

/** Creates an account. The API answers the same way whether the email was free or taken. */
export async function register(email: string, password: string, name: string): Promise<void> {
  await raw('/api/auth/register', {
    method: 'POST',
    body: { email: email.trim().toLowerCase(), password, name: name.trim() },
  });
}

/**
 * Deletes the signed-in account. There is no id in the call: the account is the token's owner, so
 * this can only ever reach the caller's own.
 */
export async function deleteAccount(accessToken: string, password: string): Promise<{ ok: boolean }> {
  return raw('/api/auth/account', { method: 'DELETE', body: { password }, accessToken });
}

export async function refreshSession(
  refreshToken: string,
  deviceId: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  return raw('/api/auth/refresh', { method: 'POST', body: { refreshToken, deviceId } });
}

export async function logout(refreshToken: string): Promise<void> {
  await raw('/api/auth/logout', { method: 'POST', body: { refreshToken } });
}

export async function me(accessToken: string): Promise<User> {
  return raw<User>('/api/me', { accessToken });
}

/** Calls the API with an access token and, on a 401, refreshes once and retries. */
export async function authorized<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    accessToken: string;
    refreshToken: string;
    deviceId: string;
  },
  onRefreshed: (tokens: { accessToken: string; refreshToken: string }) => Promise<void>,
): Promise<T> {
  try {
    return await raw<T>(path, { method: options.method, body: options.body, accessToken: options.accessToken });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const tokens = await refreshSession(options.refreshToken, options.deviceId);
    await onRefreshed(tokens);
    return raw<T>(path, { method: options.method, body: options.body, accessToken: tokens.accessToken });
  }
}
