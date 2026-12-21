import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { login as apiLogin, logout as apiLogout, me as apiMe, type Session, type User } from './api';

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

  signIn: async (email, password) => {
    set({ error: null });
    try {
      const session: Session = await apiLogin(email, password, get().deviceId);
      await Promise.all([
        SecureStore.setItemAsync(ACCESS_KEY, session.accessToken),
        SecureStore.setItemAsync(REFRESH_KEY, session.refreshToken),
        SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user)),
      ]);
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
