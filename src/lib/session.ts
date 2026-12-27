import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { queryClient } from './query';
import {
  deleteAccount as apiDeleteAccount,
  login as apiLogin,
  logout as apiLogout,
  me as apiMe,
  register as apiRegister,
  type Session,
  type User,
} from './api';

const ACCESS_KEY = 'rounds.accessToken';
const REFRESH_KEY = 'rounds.refreshToken';
const USER_KEY = 'rounds.user';
const DEVICE_KEY = 'rounds.deviceId';

type State = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  deviceId: string;
  error: string | null;
  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  deleteAccount: (password: string) => Promise<{ ok: boolean; message?: string }>;
  signOut: () => Promise<void>;
  setTokens: (tokens: { accessToken: string; refreshToken: string }) => Promise<void>;
};

function newDeviceId(): string {
  return `device-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export const useSession = create<State>((set, get) => ({
  status: 'loading',
  user: null,
  accessToken: null,
  refreshToken: null,
  deviceId: '',
  error: null,

  hydrate: async () => {
    let deviceId = await SecureStore.getItemAsync(DEVICE_KEY);
    if (!deviceId) {
      deviceId = newDeviceId();
      await SecureStore.setItemAsync(DEVICE_KEY, deviceId);
    }

    const [accessToken, refreshToken, userJson] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);

    if (!accessToken || !refreshToken || !userJson) {
      set({ status: 'signedOut', deviceId });
      return;
    }

    set({ status: 'signedIn', accessToken, refreshToken, user: JSON.parse(userJson) as User, deviceId });

    try {
      const user = await apiMe(accessToken);
      set({ user });
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
    } catch {
      await get().signOut();
    }
  },

  /**
   * Creates the account, then signs in with the same credentials.
   *
   * The API never says whether an address was already taken, so the honest test of "is this
   * account mine" is the sign-in that follows: it works if the account was created, and fails
   * with the generic message if the address belonged to someone else.
   */
  signUp: async (name, email, password) => {
    set({ error: null });
    try {
      await apiRegister(email, password, name);
    } catch (signUpError) {
      set({ error: signUpError instanceof Error ? signUpError.message : 'Could not create the account.' });
      return false;
    }
    return get().signIn(email, password);
  },

  /**
   * Deletes the account and clears the session. The password is checked by the API, not here: this
   * only carries it, so a stray call without it cannot delete anything.
   */
  deleteAccount: async (password: string) => {
    const accessToken = get().accessToken;
    if (!accessToken) return { ok: false, message: 'You are not signed in.' };
    try {
      await apiDeleteAccount(accessToken, password);
    } catch (deleteError) {
      return { ok: false, message: deleteError instanceof Error ? deleteError.message : 'Could not delete the account.' };
    }
    await get().signOut();
    return { ok: true };
  },

  signIn: async (email, password) => {
    set({ error: null });
    try {
      const session: Session = await apiLogin(email, password, get().deviceId);
      await Promise.all([
        SecureStore.setItemAsync(ACCESS_KEY, session.accessToken),
        SecureStore.setItemAsync(REFRESH_KEY, session.refreshToken),
        SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user)),
      ]);
      // Whatever was cached belonged to the last session, or to no session at all. A new account
      // must not see the previous one's sites for even a moment.
      queryClient.clear();
      set({
        status: 'signedIn',
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        user: session.user,
        error: null,
      });
      return true;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Could not sign in.' });
      return false;
    }
  },

  signOut: async () => {
    const token = get().refreshToken;
    if (token) await apiLogout(token).catch(() => undefined);
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
    // Nothing cached belongs to the next person who signs in on this phone.
    queryClient.clear();
    set({ status: 'signedOut', user: null, accessToken: null, refreshToken: null, error: null });
  },

  setTokens: async (tokens) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken),
    ]);
    set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
  },
}));
