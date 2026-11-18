import { nearestFromList, nearestPaletteColor } from './bead-core';
import type { BeadPattern } from './community-types';

export type BeadShape = 'round' | 'square';

export function drawPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cell: number,
  color: string,
  shape: BeadShape,
): void {
  if (shape === 'square') {
    ctx.fillStyle = color;
    ctx.fillRect(cx - cell / 2, cy - cell / 2, cell, cell);
    if (cell >= 9) {
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      ctx.fill();
    }
    return;
  }
  const r = cell * 0.44;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (cell >= 9) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.fill();
  }
  if (cell >= 7) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,.14)';
    ctx.lineWidth = Math.max(1, cell * 0.05);
    ctx.stroke();
  }
}

export function drawPatternCanvas(
  canvas: HTMLCanvasElement,
  p: BeadPattern,
  cell: number,
  shape: BeadShape = 'round',
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(p.w * cell * dpr));
  canvas.height = Math.max(1, Math.round(p.h * cell * dpr));
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, p.w * cell, p.h * cell);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const ch = p.rows[y]?.[x];
      if (!ch || ch === '.') continue;
      const hex = p.pal[parseInt(ch, 36)];
      if (!hex) continue;
      const beadShape = p.shapeRows?.[y]?.[x] === 's' ? 'square' : shape;
      drawPill(ctx, x * cell + cell / 2, y * cell + cell / 2, cell, hex, beadShape);
    }
  }
}

export type RenderOptions = {
  cells: (string | null)[];
  w: number;
  h: number;
  cell: number;
  shape: BeadShape;
  shapes?: BeadShape[];
  showGrid: boolean;
  refImg?: HTMLImageElement | null;
  refOn?: boolean;
  refPix?: boolean;
  refOpacity?: number;
};

export function renderStudio(canvas: HTMLCanvasElement, o: RenderOptions): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = o.w * o.cell;
  const H = o.h * o.cell;
  canvas.width = Math.max(1, Math.round(W * dpr));
  canvas.height = Math.max(1, Math.round(H * dpr));
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  if (o.refImg && o.refOn) {
    ctx.save();
    ctx.globalAlpha = o.refOpacity ?? 0.35;
    ctx.imageSmoothingEnabled = !o.refPix;
    ctx.drawImage(o.refImg, 0, 0, W, H);
    ctx.restore();
  }

  if (o.cell >= 5) {
    ctx.fillStyle = '#EFE7DA';
    for (let y = 0; y < o.h; y++) {
      for (let x = 0; x < o.w; x++) {
        if (o.cells[y * o.w + x]) continue;
        ctx.beginPath();
        ctx.arc(x * o.cell + o.cell / 2, y * o.cell + o.cell / 2, Math.max(0.6, o.cell * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let y = 0; y < o.h; y++) {
    for (let x = 0; x < o.w; x++) {
      const hex = o.cells[y * o.w + x];
      if (hex) {
        const beadShape = o.shapes?.[y * o.w + x] ?? o.shape;
        drawPill(ctx, x * o.cell + o.cell / 2, y * o.cell + o.cell / 2, o.cell, hex, beadShape);
      }
    }
  }

  if (o.showGrid && o.cell >= 5) {
    ctx.strokeStyle = 'rgba(32,28,25,.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= o.w; x++) {
      const px = Math.round(x * o.cell) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, H);
    }
    for (let y = 0; y <= o.h; y++) {
      const py = Math.round(y * o.cell) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(W, py);
    }
    ctx.stroke();
  }
}

export function imageToCells(img: HTMLImageElement, w: number, h: number, simplify: boolean): (string | null)[] {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return new Array(w * h).fill(null);
  ctx.imageSmoothingEnabled = true;
  const sw = img.width || 1;
  const sh = img.height || 1;
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  const data = ctx.getImageData(0, 0, w, h).data;
  const next: (string | null)[] = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 40) continue;
      next[y * w + x] = nearestPaletteColor(data[i], data[i + 1], data[i + 2]);
    }
  }
  if (simplify) {
    const counts: Record<string, number> = {};
    for (const hex of next) if (hex) counts[hex] = (counts[hex] || 0) + 1;
    const keep = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 8);
    for (let i = 0; i < next.length; i++) {
      const hex = next[i];
      if (!hex || keep.includes(hex)) continue;
      next[i] = nearestFromList(hex, keep);
    }
  }
  return next;
}

export function exportPNG(opts: RenderOptions & { name: string }): void {
  // 只输出拼豆本身，其余区域保持透明；背景、坐标、网格和图例都不绘制。
  const cell = 22;
  const out = document.createElement('canvas');
  out.width = Math.max(1, opts.w * cell);
  out.height = Math.max(1, opts.h * cell);
  const c = out.getContext('2d');
  if (!c) return;
  for (let y = 0; y < opts.h; y++) {
    for (let x = 0; x < opts.w; x++) {
      const hex = opts.cells[y * opts.w + x];
      if (hex) {
        const beadShape = opts.shapes?.[y * opts.w + x] ?? opts.shape;
        drawPill(c, x * cell + cell / 2, y * cell + cell / 2, cell, hex, beadShape);
      }
    }
  }
  const name = (opts.name || '拼豆图纸').replace(/[\\/:*?"<>|]/g, '-');
  const a = document.createElement('a');
  a.download = `${name}-${opts.w}x${opts.h}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
}
