'use client';

import { create } from 'zustand';
import {
  clearAllAuthCache,
  getAuthToken,
  getPemCacheRemaining,
  getPemFromCache,
  hasAuth,
  savePemToCache,
} from '@/lib/auth';
import { getPrivateKey, setPrivateKeyValue } from '@/lib/private-key-store';
import type { SiteConfig } from '@/lib/config';

type AuthState = {
  ready: boolean;
  isAuth: boolean;
  cached: boolean;
  remaining: number;
  importPem: (pem: string) => Promise<void>;
  clearAuth: () => void;
  getToken: (cfg?: SiteConfig) => Promise<string>;
  refresh: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  ready: false,
  isAuth: false,
  cached: false,
  remaining: 0,

  importPem: async (pem) => {
    const persisted = await savePemToCache(pem);
    set({ isAuth: true, cached: persisted, remaining: getPemCacheRemaining() });
  },

  clearAuth: () => {
    clearAllAuthCache();
    set({ isAuth: false, cached: false, remaining: 0 });
  },

  getToken: async (cfg) => {
    const token = await getAuthToken(cfg, (msg) => {
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pb:progress', { detail: msg }));
    });
    await get().refresh();
    return token;
  },

  refresh: async () => {
    const pem = getPrivateKey() || (await getPemFromCache());
    if (pem && !getPrivateKey()) setPrivateKeyValue(pem);
    set({
      isAuth: await hasAuth(),
      cached: getPemCacheRemaining() > 0,
      remaining: getPemCacheRemaining(),
      ready: true,
    });
  },
}));

if (typeof window !== 'undefined') {
  void useAuthStore.getState().refresh();
  window.addEventListener('focus', () => void useAuthStore.getState().refresh());
}
