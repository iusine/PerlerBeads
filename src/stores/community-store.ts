'use client';

import { create } from 'zustand';
import type { BeadPattern, CommunityDoc, CommunityResponse } from '@/lib/community-types';
import { emptyDoc } from '@/lib/community-types';
import { useAuthStore } from '@/hooks/use-auth';

export type Filter = 'all' | 'mine' | 'hidden';

type CommunityState = {
  doc: CommunityDoc;
  sha: string | null;
  mode: 'github' | 'local';
  configured: boolean;
  loading: boolean;
  error: string;
  filter: Filter;
  query: string;
  likes: Record<string, boolean>;
  load: () => Promise<void>;
  setFilter: (filter: Filter) => void;
  setQuery: (query: string) => void;
  toggleLike: (id: string) => void;
  publish: (pattern: BeadPattern, title: string, author: string) => Promise<boolean>;
  setHidden: (id: string, hide: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
  publishConfig: (publicKey: string) => Promise<void>;
};

async function request(body: unknown, owner = false): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (owner) headers['x-owner-token'] = await useAuthStore.getState().getToken();
  return fetch('/api/community', { method: 'POST', headers, body: JSON.stringify(body) });
}

function loadLikes(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(window.localStorage.getItem('pb.likes') || '{}');
  } catch {
    return {};
  }
}

export const useCommunity = create<CommunityState>((set, get) => ({
  doc: emptyDoc(),
  sha: null,
  mode: 'local',
  configured: false,
  loading: false,
  error: '',
  filter: 'all',
  query: '',
  likes: loadLikes(),

  load: async () => {
    set({ loading: true, error: '' });
    try {
      const res = await fetch('/api/community', { cache: 'no-store' });
      const data = (await res.json()) as CommunityResponse;
      set({
        doc: data.doc || emptyDoc(),
        sha: data.sha,
        mode: data.mode,
        configured: data.configured,
        loading: false,
        error: data.message || '',
      });
    } catch (error) {
      set({ loading: false, error: error instanceof Error ? error.message : String(error) });
    }
  },

  setFilter: (filter) => set({ filter }),
  setQuery: (query) => set({ query }),

  toggleLike: (id) => {
    const likes = { ...get().likes };
    if (likes[id]) delete likes[id];
    else likes[id] = true;
    if (typeof window !== 'undefined') window.localStorage.setItem('pb.likes', JSON.stringify(likes));
    set({ likes });
  },

  publish: async (pattern, title, author) => {
    try {
      const res = await request({ action: 'publish', bead: { ...pattern, title, author } });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '上传失败');
      if (typeof window !== 'undefined') window.localStorage.setItem('pb.author', author);
      await get().load();
      return true;
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent('pb:toast', { detail: { message: `上传失败：${error instanceof Error ? error.message : error}`, kind: 'err' } }),
      );
      return false;
    }
  },

  setHidden: async (id, hide) => {
    try {
      const res = await request({ action: 'hide', id }, true);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '操作失败');
      await get().load();
      window.dispatchEvent(new CustomEvent('pb:toast', { detail: { message: hide ? '作品已隐藏' : '作品已恢复显示' } }));
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent('pb:toast', { detail: { message: error instanceof Error ? error.message : String(error), kind: 'err' } }),
      );
    }
  },

  remove: async (id) => {
    try {
      const res = await request({ action: 'delete', id }, true);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '删除失败');
      await get().load();
      window.dispatchEvent(new CustomEvent('pb:toast', { detail: { message: '作品已删除' } }));
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent('pb:toast', { detail: { message: error instanceof Error ? error.message : String(error), kind: 'err' } }),
      );
    }
  },

  publishConfig: async (publicKey) => {
    try {
      const res = await request({ action: 'config', publicKey }, true);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '发布失败');
      await get().load();
      window.dispatchEvent(new CustomEvent('pb:toast', { detail: { message: '站点身份已发布' } }));
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent('pb:toast', { detail: { message: error instanceof Error ? error.message : String(error), kind: 'err' } }),
      );
    }
  },
}));
