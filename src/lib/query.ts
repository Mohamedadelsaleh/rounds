import { QueryClient } from '@tanstack/react-query';

/**
 * One client for the app. Lists are stale after a minute, detail after thirty seconds,
 * and a failed request is retried once before the screen shows an error.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
