import { create } from 'zustand';
import type { UserProfile } from '../api/types';
import { setAccessToken } from '../api/client';
import { clearAllKeys } from '../db/keyStore';

interface AuthState {
  user: UserProfile | null;
  privateKey: CryptoKey | null;
  publicKey: CryptoKey | null;
  isReady: boolean;
  setAuth: (
    user: UserProfile,
    tokens: { access_token: string; refresh_token: string },
    privateKey: CryptoKey,
    publicKey: CryptoKey,
  ) => void;
  setKeys: (privateKey: CryptoKey, publicKey: CryptoKey) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  privateKey: null,
  publicKey: null,
  isReady: false,

  setAuth(user, tokens, privateKey, publicKey) {
    setAccessToken(tokens.access_token);
    sessionStorage.setItem('refresh_token', tokens.refresh_token);
    set({ user, privateKey, publicKey, isReady: true });
  },

  setKeys(privateKey, publicKey) {
    set({ privateKey, publicKey });
  },

  async logout() {
    setAccessToken(null);
    sessionStorage.removeItem('refresh_token');
    await clearAllKeys();
    set({ user: null, privateKey: null, publicKey: null, isReady: false });
  },
}));
