import { PALETTE, type Pattern } from '@/data/patterns';
import type { BeadPattern } from './community-types';

export type BeadShapeValue = 'round' | 'square';

export function blankCells(w: number, h: number): (string | null)[] {
  return new Array(w * h).fill(null);
}

export function blankShapes(w: number, h: number): BeadShapeValue[] {
  return new Array(w * h).fill('round');
}

export function countCells(cells: (string | null)[]): { counts: Record<string, number>; total: number; colors: number } {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const hex of cells) {
    if (!hex) continue;
    counts[hex] = (counts[hex] || 0) + 1;
    total++;
  }
  return { counts, total, colors: Object.keys(counts).length };
}

/** 把画布编码成社区/图纸通用的紧凑格式，调色板按使用量排序。 */
export function encodeCells(
  cells: (string | null)[],
  w: number,
  h: number,
  shapes?: BeadShapeValue[],
): BeadPattern {
  const { counts } = countCells(cells);
  const pal = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 36);
  const rows: string[] = [];
  const shapeRows: string[] = [];
  let hasSquare = false;
  for (let y = 0; y < h; y++) {
    let line = '';
    let shapeLine = '';
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const hex = cells[i];
      if (!hex) {
        line += '.';
        shapeLine += '.';
        continue;
      }
      const idx = pal.indexOf(hex);
      line += (idx < 0 ? 0 : idx).toString(36);
      const square = shapes?.[i] === 'square';
      shapeLine += square ? 's' : 'o';
      if (square) hasSquare = true;
    }
    rows.push(line);
    shapeRows.push(shapeLine);
  }
  return hasSquare ? { w, h, pal, rows, shapeRows } : { w, h, pal, rows };
}

export function decodePattern(p: BeadPattern): (string | null)[] {
  const cells = blankCells(p.w, p.h);
  for (let y = 0; y < p.h; y++) {
    const row = p.rows[y] || '';
    for (let x = 0; x < p.w; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const hex = p.pal[parseInt(ch, 36)];
      if (hex) cells[y * p.w + x] = String(hex).toUpperCase();
    }
  }
  return cells;
}

export function decodeShapes(p: BeadPattern, w = p.w, h = p.h): BeadShapeValue[] {
  const shapes = blankShapes(w, h);
  if (!Array.isArray(p.shapeRows)) return shapes;
  for (let y = 0; y < h; y++) {
    const row = p.shapeRows[y] || '';
    for (let x = 0; x < w; x++) {
      if (row[x] === 's') shapes[y * w + x] = 'square';
    }
  }
  return shapes;
}

export function encodePattern(p: Pattern): BeadPattern {
  const { w, h } = { w: p.rows[0]?.length ?? 0, h: p.rows.length };
  return encodeCells(decodePattern(p), w, h);
}

export function nearestPaletteColor(r: number, g: number, b: number): string {
  let best = PALETTE[0].hex.toUpperCase();
  let bestD = Infinity;
  for (const item of PALETTE) {
    const hex = item.hex;
    const dr = r - parseInt(hex.slice(1, 3), 16);
    const dg = g - parseInt(hex.slice(3, 5), 16);
    const db = b - parseInt(hex.slice(5, 7), 16);
    const d = 0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db;
    if (d < bestD) {
      bestD = d;
      best = hex.toUpperCase();
    }
  }
  return best;
}

export function nearestFromList(hex: string, list: string[]): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  let best = list[0] || hex;
  let bestD = Infinity;
  for (const cand of list) {
    const dr = r - parseInt(cand.slice(1, 3), 16);
    const dg = g - parseInt(cand.slice(3, 5), 16);
    const db = b - parseInt(cand.slice(5, 7), 16);
    const d = 0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db;
    if (d < bestD) {
      bestD = d;
      best = cand;
    }
  }
  return best;
}

export function uid(): string {
  return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => (n < 10 ? '0' + n : String(n));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
