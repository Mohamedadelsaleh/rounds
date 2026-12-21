import Constants from 'expo-constants';

/**
 * The API lives on Vercel. The base URL is overridable three ways, in this order:
 * app.json extra.apiBaseUrl, the EXPO_PUBLIC_API_BASE_URL environment variable, then this default.
 * Nothing else in the app may hardcode a host.
 */
const FALLBACK = 'https://rounds-one-sage.vercel.app';

export const API_BASE_URL: string =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
  process.env.EXPO_PUBLIC_API_BASE_URL ??
  FALLBACK;

export const REQUEST_TIMEOUT_MS = 15000;
