'use client';

import { create } from 'zustand';
import { findPattern, type Pattern } from '@/data/patterns';
import { blankCells, blankShapes, decodePattern, decodeShapes, encodeCells, type BeadShapeValue } from '@/lib/bead-core';
import type { BeadPattern } from '@/lib/community-types';
import type { BeadShape } from '@/lib/bead-canvas';

export type Tool = 'paint' | 'erase' | 'fill' | 'pick';

type Snapshot = { cells: (string | null)[]; shapes: BeadShapeValue[] };

type StudioState = {
  w: number;
  h: number;
  cells: (string | null)[];
  shapes: BeadShapeValue[];
  name: string;
  zoom: number;
  cell: number;
  shape: BeadShape;
  showGrid: boolean;
  tool: Tool;
  color: string;
  custom: string[];
  undoStack: Snapshot[];
  redoStack: Snapshot[];
  refImg: HTMLImageElement | null;
  refOn: boolean;
  refPix: boolean;
  refOpacity: number;
  simplify: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
  hydrated: boolean;

  setGridSize: (n: number) => void;
  setShape: (shape: BeadShape) => void;
  setShowGrid: (v: boolean) => void;
  setTool: (tool: Tool) => void;
  setColor: (hex: string) => void;
  addCustom: (hex: string) => void;
  setName: (name: string) => void;
  setSimplify: (v: boolean) => void;
  snapshot: () => void;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  loadPattern: (p: BeadPattern) => void;
  loadPreset: (id: string) => void;
  setCells: (cells: (string | null)[], shapes?: BeadShapeValue[]) => void;
  setRefImage: (img: HTMLImageElement | null) => void;
  setRefOn: (v: boolean) => void;
  setRefPix: (v: boolean) => void;
  setRefOpacity: (v: number) => void;
  clearRef: () => void;
  setZoom: (zoom: number) => void;
  recalcCell: (availW: number, availH: number) => void;
  toggleLeft: (v?: boolean) => void;
  toggleRight: (v?: boolean) => void;
  saveDraft: () => void;
  restoreDraft: () => void;
  encode: () => BeadPattern;
};

const DRAFT_KEY = 'pb.draft.v2';

function fitCell(w: number, h: number, availW: number, availH: number, zoom: number, narrow: boolean): number {
  const aw = Math.max(220, availW - 56);
  const ah = Math.max(220, availH - 56);
  let base = Math.min(aw / w, ah / h);
  if (narrow) base = Math.min(base, 24);
  base = Math.min(base, 30);
  base = Math.max(base, 2.2);
  return Math.max(1.6, base * zoom);
}

export const useStudio = create<StudioState>((set, get) => ({
  w: 32,
  h: 32,
  cells: blankCells(32, 32),
  shapes: blankShapes(32, 32),
  name: '心形',
  zoom: 1,
  cell: 16,
  shape: 'round',
  showGrid: true,
  tool: 'paint',
  color: '#E63329',
  custom: [],
  undoStack: [],
  redoStack: [],
  refImg: null,
  refOn: false,
  refPix: false,
  refOpacity: 0.35,
  simplify: true,
  leftOpen: false,
  rightOpen: false,
  hydrated: false,

  setGridSize: (n) => {
    const s = get();
    s.snapshot();
    const old = { w: s.w, h: s.h, cells: s.cells, shapes: s.shapes };
    const next = blankCells(n, n);
    const nextShapes = blankShapes(n, n);
    const ox = Math.floor((n - old.w) / 2);
    const oy = Math.floor((n - old.h) / 2);
    for (let y = 0; y < old.h; y++) {
      for (let x = 0; x < old.w; x++) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        next[ny * n + nx] = old.cells[y * old.w + x];
        nextShapes[ny * n + nx] = old.shapes[y * old.w + x] || 'round';
      }
    }
    set({ w: n, h: n, cells: next, shapes: nextShapes });
  },

  setShape: (shape) => set({ shape }),
  setShowGrid: (showGrid) => set({ showGrid }),
  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color: color.toUpperCase(), tool: 'paint' }),
  addCustom: (hex) => {
    const value = hex.toUpperCase();
    const custom = get().custom.includes(value) ? get().custom : [...get().custom, value];
    set({ custom, color: value, tool: 'paint' });
  },
  setName: (name) => set({ name }),
  setSimplify: (simplify) => set({ simplify }),

  snapshot: () => {
    const s = get();
    const stack = [...s.undoStack, { cells: s.cells.slice(), shapes: s.shapes.slice() }].slice(-60);
    set({ undoStack: stack, redoStack: [] });
  },

  undo: () => {
    const s = get();
    if (!s.undoStack.length) return;
    const last = s.undoStack[s.undoStack.length - 1];
    set({
      cells: last.cells,
      shapes: last.shapes,
      undoStack: s.undoStack.slice(0, -1),
      redoStack: [...s.redoStack, { cells: s.cells.slice(), shapes: s.shapes.slice() }].slice(-60),
    });
  },

  redo: () => {
    const s = get();
    if (!s.redoStack.length) return;
    const last = s.redoStack[s.redoStack.length - 1];
    set({
      cells: last.cells,
      shapes: last.shapes,
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, { cells: s.cells.slice(), shapes: s.shapes.slice() }].slice(-60),
    });
  },

  clear: () => {
    get().snapshot();
    const { w, h } = get();
    set({ cells: blankCells(w, h), shapes: blankShapes(w, h) });
  },

  loadPattern: (p) => {
    const cells = decodePattern(p);
    const shapes = decodeShapes(p);
    set({ w: p.w, h: p.h, cells, shapes, name: get().name || '我的拼豆作品', undoStack: [], redoStack: [] });
  },

  loadPreset: (id) => {
    const p = findPattern(id);
    if (p) {
      get().loadPattern(p);
      set({ name: p.title });
    }
  },

  setCells: (cells, shapes) => {
    const s = get();
    const nextShapes = shapes || cells.map((hex) => (hex ? s.shape : 'round'));
    set({ cells, shapes: nextShapes });
  },
  setRefImage: (refImg) => set({ refImg, refOn: !!refImg, leftOpen: true }),
  setRefOn: (refOn) => set({ refOn: refOn && !!get().refImg }),
  setRefPix: (refPix) => set({ refPix }),
  setRefOpacity: (refOpacity) => set({ refOpacity }),
  clearRef: () => set({ refImg: null, refOn: false }),
  setZoom: (zoom) => set({ zoom: Math.min(6, Math.max(0.4, zoom)) }),
  recalcCell: (availW, availH) => {
    const s = get();
    set({ cell: fitCell(s.w, s.h, availW, availH, s.zoom, typeof window !== 'undefined' && window.innerWidth <= 900) });
  },
  toggleLeft: (v) => set((s) => ({ leftOpen: v ?? !s.leftOpen })),
  toggleRight: (v) => set((s) => ({ rightOpen: v ?? !s.rightOpen })),

  saveDraft: () => {
    if (typeof window === 'undefined') return;
    const s = get();
    try {
      window.localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ ...encodeCells(s.cells, s.w, s.h, s.shapes), name: s.name, color: s.color, custom: s.custom }),
      );
    } catch {
      /* 存储不可用时静默跳过 */
    }
  },

  restoreDraft: () => {
    if (typeof window === 'undefined' || get().hydrated) return;
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const data = JSON.parse(raw) as BeadPattern & { name?: string; color?: string; custom?: string[] };
        if (Array.isArray(data.rows) && Array.isArray(data.pal)) {
          const w = Number(data.w) || 32;
          const h = Number(data.h) || 32;
          set({
            w,
            h,
            cells: decodePattern(data),
            shapes: decodeShapes(data, w, h),
            name: data.name || '我的拼豆作品',
            color: data.color || '#E63329',
            custom: Array.isArray(data.custom) ? data.custom : [],
          });
          return;
        }
      }
    } catch {
      /* 忽略损坏的草稿 */
    }
    const start = findPattern('classic/heart');
    if (start) {
      const w = start.rows[0].length;
      const h = start.rows.length;
      set({ w, h, cells: decodePattern(start), shapes: blankShapes(w, h), name: start.title });
    }
  },

  encode: () => {
    const s = get();
    return encodeCells(s.cells, s.w, s.h, s.shapes);
  },
}));
