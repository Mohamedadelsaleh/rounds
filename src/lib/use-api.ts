import { useCallback } from 'react';

import { ApiError, authorized } from './api';
import { useSession } from './session';

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown };

/**
 * A GET/POST bound to the current session. A 401 refreshes once and retries; if the refresh itself
 * fails the session is dropped and the gate sends the user back to sign in.
 */
export function useApi() {
  const accessToken = useSession((state) => state.accessToken);
  const refreshToken = useSession((state) => state.refreshToken);
  const deviceId = useSession((state) => state.deviceId);
  const setTokens = useSession((state) => state.setTokens);
  const signOut = useSession((state) => state.signOut);

  return useCallback(
    async <T,>(path: string, options: Options = {}): Promise<T> => {
      if (!accessToken || !refreshToken) {
        throw new ApiError('signed_out', 'Sign in to continue.', 401);
      }
      try {
        return await authorized<T>(
          path,
          { ...options, accessToken, refreshToken, deviceId },
          async (tokens) => setTokens(tokens),
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await signOut();
        throw error;
      }
    },
    [accessToken, refreshToken, deviceId, setTokens, signOut],
  );
}
