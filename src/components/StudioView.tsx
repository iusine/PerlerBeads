'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Circle, Download, Eraser, Eye, EyeOff, FolderOpen, ImagePlus, Maximize2, PaintBucket, Paintbrush,
  PanelLeft, PanelRight, Pipette, Redo2, Send, Sparkles, Square, Trash2, Undo2, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { PALETTE, paletteName } from '@/data/patterns';
import { countCells } from '@/lib/bead-core';
import { exportPNG, imageToCells, renderStudio } from '@/lib/bead-canvas';
import { readImageFile } from '@/lib/image-compress';
import { toast } from '@/lib/toast';
import { useStudio, type Tool } from '@/stores/studio-store';
import { PresetsModal } from './PresetsModal';
import { UploadModal } from './UploadModal';
import type { BeadPattern } from '@/lib/community-types';

const TOOLS: { id: Tool; label: string; key: string; icon: typeof Paintbrush }[] = [
  { id: 'paint', label: '画笔', key: 'B', icon: Paintbrush },
  { id: 'erase', label: '橡皮', key: 'E', icon: Eraser },
  { id: 'fill', label: '填充', key: 'G', icon: PaintBucket },
  { id: 'pick', label: '吸色', key: 'I', icon: Pipette },
];

let panelsInitialized = false;

function readImage(src: string, onReady: (img: HTMLImageElement) => void) {
  const img = new Image();
  if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
  img.onload = () => onReady(img);
  img.onerror = () => toast('图片读取失败，换一张试试', 'err');
  img.src = src;
}

function importImage(file: File, onReady: (src: string) => void) {
  readImageFile(
    file,
    ({ src, originalBytes, compressedBytes }) => {
      if (compressedBytes < originalBytes) {
        toast(`图片已从 ${(originalBytes / 1024 / 1024).toFixed(1)}MB 压缩到 ${(compressedBytes / 1024 / 1024).toFixed(2)}MB`, 'ok');
      }
      onReady(src);
    },
    () => toast('图片读取失败，换一张试试', 'err'),
  );
}

export function StudioView() {
  const s = useStudio();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const painting = useRef(false);
  const lastCell = useRef<{ x: number; y: number } | null>(null);
  const panning = useRef(false);
  const panStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const spaceDown = useRef(false);
  const [panMode, setPanMode] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [modal, setModal] = useState<'presets' | 'upload' | null>(null);
  const [uploadPattern, setUploadPattern] = useState<BeadPattern | null>(null);
  const [imgUrl, setImgUrl] = useState('');

  /* ---------- 渲染 ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const scroll = scrollRef.current;
    if (!canvas || !scroll) return;
    const draw = () => {
      s.recalcCell(scroll.clientWidth, scroll.clientHeight);
      const cell = useStudio.getState().cell;
      renderStudio(canvas, {
        cells: s.cells,
        w: s.w,
        h: s.h,
        cell,
        shape: s.shape,
        shapes: s.shapes,
        showGrid: s.showGrid,
        refImg: s.refImg,
        refOn: s.refOn,
        refPix: s.refPix,
        refOpacity: s.refOpacity,
      });
    };
    draw();
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [s.cells, s.shapes, s.w, s.h, s.shape, s.showGrid, s.refImg, s.refOn, s.refPix, s.refOpacity, s.zoom, s.recalcCell]);

  /* ---------- 画布滚轮缩放（以指针位置为中心） ---------- */
  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.shiftKey) {
        scroll.scrollLeft += e.deltaY;
        return;
      }
      const st = useStudio.getState();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const next = Math.min(6, Math.max(0.4, st.zoom * Math.exp(-delta * 0.0016)));
      if (Math.abs(next - st.zoom) < 0.0005) return;
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect();
      const fx = rect?.width ? (e.clientX - rect.left) / rect.width : 0.5;
      const fy = rect?.height ? (e.clientY - rect.top) / rect.height : 0.5;
      st.setZoom(next);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = canvasRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        scroll.scrollLeft += r.left - (e.clientX - fx * r.width);
        scroll.scrollTop += r.top - (e.clientY - fy * r.height);
      }));
    };
    scroll.addEventListener('wheel', onWheel, { passive: false });
    return () => scroll.removeEventListener('wheel', onWheel);
  }, []);

  /* ---------- 桌面端默认展开两侧面板，手动关闭后不再自动打开 ---------- */
  useEffect(() => {
    if (panelsInitialized) return;
    panelsInitialized = true;
    if (window.innerWidth > 900) {
      const st = useStudio.getState();
      st.toggleLeft(true);
      st.toggleRight(true);
    }
  }, []);

  /* ---------- 自动保存草稿 ---------- */
  useEffect(() => {
    const timer = setTimeout(() => s.saveDraft(), 700);
    return () => clearTimeout(timer);
  }, [s.cells, s.name, s.color, s.custom, s.saveDraft]);

  /* ---------- 快捷键 ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const st = useStudio.getState();
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        st.redo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!spaceDown.current) {
          spaceDown.current = true;
          setPanMode(true);
        }
        return;
      }
      if (key === 'b') st.setTool('paint');
      else if (key === 'e') st.setTool('erase');
      else if (key === 'g') st.setTool('fill');
      else if (key === 'i') st.setTool('pick');
      else if (key === 'l') st.toggleLeft();
      else if (key === 'r') st.toggleRight();
      else if (key === '+' || key === '=') st.setZoom(st.zoom * 1.25);
      else if (key === '-') st.setZoom(st.zoom / 1.25);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceDown.current = false;
        setPanMode(false);
      }
    };
    const onBlur = () => {
      spaceDown.current = false;
      setPanMode(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  /* ---------- 绘图 ---------- */
  const posFromEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const st = useStudio.getState();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * st.w);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * st.h);
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return null;
    return { x, y };
  };

  const floodFill = (x: number, y: number) => {
    const st = useStudio.getState();
    const target = st.cells[y * st.w + x];
    const replacement = st.tool === 'erase' ? null : st.color;
    if (target === replacement) return;
    const cells = st.cells.slice();
    const shapes = st.shapes.slice();
    const stack: [number, number][] = [[x, y]];
    const seen = new Uint8Array(cells.length);
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      if (cx < 0 || cy < 0 || cx >= st.w || cy >= st.h) continue;
      const i = cy * st.w + cx;
      if (seen[i] || cells[i] !== target) continue;
      seen[i] = 1;
      cells[i] = replacement;
      shapes[i] = replacement ? st.shape : 'round';
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    st.setCells(cells, shapes);
  };

  const applyCell = (x: number, y: number) => {
    const st = useStudio.getState();
    const idx = y * st.w + x;
    if (st.tool === 'pick') {
      const hex = st.cells[idx];
      if (hex) {
        st.setColor(hex);
        toast(`已吸取 ${hex.toUpperCase()}`);
      }
      return;
    }
    const cells = st.cells.slice();
    const shapes = st.shapes.slice();
    const erase = st.tool === 'erase';
    cells[idx] = erase ? null : st.color;
    shapes[idx] = erase ? 'round' : st.shape;
    st.setCells(cells, shapes);
  };

  /* ---------- 画布平移：按压鼠标滚轮（中键）或空格 + 拖动 ---------- */
  const startPan = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 1 && !spaceDown.current) return;
    const scroll = scrollRef.current;
    if (!scroll) return;
    e.preventDefault();
    e.stopPropagation();
    panning.current = true;
    scroll.setPointerCapture(e.pointerId);
    panStart.current = { x: e.clientX, y: e.clientY, ox: panOffset.x, oy: panOffset.y };
  };

  const movePan = (e: React.PointerEvent<HTMLElement>) => {
    if (!panning.current) return;
    e.stopPropagation();
    setPanOffset({
      x: panStart.current.ox + (e.clientX - panStart.current.x),
      y: panStart.current.oy + (e.clientY - panStart.current.y),
    });
  };

  const endPan = (e: React.PointerEvent<HTMLElement>) => {
    if (!panning.current) return;
    e.stopPropagation();
    panning.current = false;
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const pos = posFromEvent(e);
    if (!pos) return;
    const st = useStudio.getState();
    const idx = pos.y * st.w + pos.x;
    if (!st.cells[idx]) return;
    st.snapshot();
    const cells = st.cells.slice();
    const shapes = st.shapes.slice();
    cells[idx] = null;
    shapes[idx] = 'round';
    st.setCells(cells, shapes);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || e.detail >= 2) return;
    const pos = posFromEvent(e);
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const st = useStudio.getState();
    st.snapshot();
    if (st.tool === 'fill') floodFill(pos.x, pos.y);
    else if (st.tool !== 'pick') applyCell(pos.x, pos.y);
    painting.current = st.tool !== 'fill' && st.tool !== 'pick';
    lastCell.current = pos;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!painting.current) return;
    const pos = posFromEvent(e);
    if (!pos) return;
    if (lastCell.current && lastCell.current.x === pos.x && lastCell.current.y === pos.y) return;
    lastCell.current = pos;
    applyCell(pos.x, pos.y);
  };

  const endPaint = () => {
    painting.current = false;
    lastCell.current = null;
  };

  /* ---------- 图片 ---------- */
  const loadConvertImage = (src: string) => {
    readImage(src, (img) => {
      const st = useStudio.getState();
      st.snapshot();
      st.setCells(imageToCells(img, st.w, st.h, st.simplify));
      toast('图片已转换成拼豆图纸');
    });
  };

  const loadRefImage = (src: string) => {
    readImage(src, (img) => {
      useStudio.getState().setRefImage(img);
      toast('参考图已导入，拖动透明度即可描摹');
    });
  };

  const onDrop = (e: React.DragEvent, target: 'ref' | 'canvas') => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    importImage(file, (src) => (target === 'ref' ? loadRefImage(src) : loadConvertImage(src)));
  };

  /* ---------- 操作 ---------- */
  const doExport = () => {
    const st = useStudio.getState();
    exportPNG({
      cells: st.cells,
      w: st.w,
      h: st.h,
      cell: st.cell,
      shape: st.shape,
      shapes: st.shapes,
      showGrid: st.showGrid,
      name: st.name || '拼豆图纸',
    });
    toast('图纸已导出，可直接打印');
  };

  const doPublish = () => {
    const st = useStudio.getState();
    const pattern = st.encode();
    if (!pattern.pal.length) {
      toast('画布还是空的，先画点东西', 'err');
      return;
    }
    setUploadPattern(pattern);
    setModal('upload');
  };

  const stats = countCells(s.cells);
  const statKeys = Object.keys(stats.counts).sort((a, b) => stats.counts[b] - stats.counts[a]);
  const allColors = [...PALETTE.map((p) => p.hex), ...s.custom];
  const RefIcon = s.refOn ? Eye : EyeOff;

  return (
    <div className={`studio-grid${s.leftOpen ? ' left-open' : ''}${s.rightOpen ? ' right-open' : ''}`}>
      {/* ---------- 左侧：参考图 ---------- */}
      <aside className={`side left scroll${s.leftOpen ? ' open' : ''}`} id="studioLeft">
        <div className="side-head">
          <h2><ImagePlus size={16} /> 参考图</h2>
          <button className="icon-btn icon-close" onClick={() => s.toggleLeft(false)} aria-label="收起参考图"><X size={15} /></button>
        </div>

        <div className="ref-preview" onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, 'ref')}>
          {s.refImg ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.refImg.src} alt="参考图" />
              {s.refOn ? <span className="badge">叠加中</span> : null}
            </>
          ) : (
            <div className="empty-hint">拖入图片，或点下方按钮导入<br />描着画更轻松</div>
          )}
        </div>

        <label className="upload">
          <input type="file" accept="image/*" hidden onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) importImage(file, loadRefImage);
            e.target.value = '';
          }} />
          <ImagePlus size={15} /> {s.refImg ? '更换参考图' : '导入参考图'}
        </label>

        <label className="check"><input type="checkbox" checked={s.refOn} onChange={(e) => {
          if (!s.refImg && e.target.checked) {
            toast('先导入一张参考图', 'err');
            return;
          }
          s.setRefOn(e.target.checked);
        }} /> 叠加显示</label>
        <label className="check"><input type="checkbox" checked={s.refPix} onChange={(e) => s.setRefPix(e.target.checked)} /> 像素化预览</label>
        <label className="field">
          <span>透明度 · {Math.round(s.refOpacity * 100)}%</span>
          <input type="range" min={5} max={90} value={Math.round(s.refOpacity * 100)} onChange={(e) => s.setRefOpacity(Number(e.target.value) / 100)} />
        </label>
        <button className="btn small ghost" onClick={() => s.clearRef()} disabled={!s.refImg}>移除参考图</button>

        <div className="block">
          <div className="block-title">操作提示</div>
          <div className="note">
            画笔 <b>B</b> · 橡皮 <b>E</b> · 填充 <b>G</b> · 吸色 <b>I</b>
            <br />撤销 <b>Ctrl+Z</b> · 重做 <b>Ctrl+Shift+Z</b>
            <br />            滚轮缩放 · 按住滚轮拖动平移
            <br />双击左键删除一颗豆
            <br />切换面板 <b>L / R</b>
          </div>
        </div>
      </aside>

      {/* ---------- 中间：画布 + 置顶常用工具 ---------- */}
      <section className="stage">
        <div className="stage-head">
          <button className={`icon-btn panel-toggle${s.leftOpen ? ' active' : ''}`} onClick={() => s.toggleLeft()} aria-pressed={s.leftOpen} title={`${s.leftOpen ? '隐藏' : '显示'}参考图面板 (L)`} aria-label="切换参考图面板"><PanelLeft size={16} /></button>
          <button className={`icon-btn panel-toggle${s.refOn ? ' active' : ''}`} onClick={() => s.refImg ? s.setRefOn(!s.refOn) : toast('先导入一张参考图', 'err')} aria-pressed={s.refOn} title={s.refOn ? '隐藏参考图叠加' : '显示参考图叠加'} aria-label="切换参考图叠加"><RefIcon size={16} /></button>
          <input className="doc-name" value={s.name} onChange={(e) => s.setName(e.target.value)} aria-label="作品名称" />
          <span className="muted">{s.w} × {s.h}</span>
          <span className="spacer" />
          <button className={`icon-btn panel-toggle${s.rightOpen ? ' active' : ''}`} onClick={() => s.toggleRight()} aria-pressed={s.rightOpen} title={`${s.rightOpen ? '隐藏' : '显示'}拼豆桌工具 (R)`} aria-label="切换拼豆桌工具栏"><PanelRight size={16} /></button>
        </div>

        <div className={`canvas-area${panMode ? ' pan-mode' : ''}`}>
        <div
          className="canvas-scroll scroll"
          ref={scrollRef}
          onPointerDownCapture={startPan}
          onPointerMoveCapture={movePan}
          onPointerUpCapture={endPan}
          onPointerCancelCapture={endPan}
          onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
          onAuxClick={(e) => { if (e.button === 1) e.preventDefault(); }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, 'canvas')}
        >
          <div className="canvas-viewport">
            <div className="canvas-wrap" style={{ transform: `translate(${panOffset.x}px, ${panOffset.y}px)` }}>
              <canvas
                ref={canvasRef}
                id="beadCanvas"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endPaint}
                onPointerCancel={endPaint}
                onDoubleClick={onDoubleClick}
              />
            </div>
          </div>
        </div>

        <div className="stage-foot">
          <div className="dock scroll">
            <div className="dock-group">
              {TOOLS.map((t) => {
                const Icon = t.icon;
                return (
                  <button key={t.id} className={`dock-btn${s.tool === t.id ? ' active' : ''}`} onClick={() => s.setTool(t.id)} title={`${t.label} (${t.key})`}>
                    <Icon size={18} />
                    <span>{t.label}</span>
                    <small>{t.key}</small>
                  </button>
                );
              })}
            </div>
            <div className="dock-group">
              <button className={`dock-btn icon-only${s.shape === 'round' ? ' active' : ''}`} onClick={() => s.setShape('round')} title="圆形豆（当前笔刷，可与方豆混拼）"><Circle size={17} /></button>
              <button className={`dock-btn icon-only${s.shape === 'square' ? ' active' : ''}`} onClick={() => s.setShape('square')} title="方形豆（当前笔刷，填满格子）"><Square size={17} /></button>
            </div>
            <div className="dock-group">
              <button className="dock-btn icon-only" onClick={() => s.undo()} disabled={!s.undoStack.length} title="撤销 Ctrl+Z"><Undo2 size={17} /></button>
              <button className="dock-btn icon-only" onClick={() => s.redo()} disabled={!s.redoStack.length} title="重做 Ctrl+Shift+Z"><Redo2 size={17} /></button>
            </div>
            <div className="dock-group">
              <div className="zoom-box">
                <button onClick={() => s.setZoom(s.zoom / 1.25)} aria-label="缩小"><ZoomOut size={15} /></button>
                <span>{Math.round(s.zoom * 100)}%</span>
                <button onClick={() => s.setZoom(s.zoom * 1.25)} aria-label="放大"><ZoomIn size={15} /></button>
                <button onClick={() => { s.setZoom(1); setPanOffset({ x: 0, y: 0 }); }} title="适应窗口"><Maximize2 size={14} /></button>
              </div>
            </div>
            <div className="dock-group">
              <span className="color-chip" style={{ background: s.color }} title={`当前颜色 ${s.color}`} />
              <button className="dock-btn icon-only" onClick={doExport} title="导出 PNG（仅豆子，背景透明）"><Download size={17} /></button>
            </div>
          </div>
          <div className="stage-hint">选颜色/豆形后点击落豆 · 双击左键删除一颗 · 滚轮缩放 · 按住滚轮拖动平移</div>
        </div>
        </div>
      </section>

      {/* ---------- 右侧：工作室工具栏 ---------- */}
      <aside className={`side right scroll${s.rightOpen ? ' open' : ''}`} id="studioRight">
        <div className="side-head">
          <h2><Sparkles size={16} /> 拼豆桌工具</h2>
          <button className="icon-btn icon-close" onClick={() => s.toggleRight(false)} aria-label="收起工具栏"><X size={15} /></button>
        </div>

        <div className="block">
          <div className="block-title">快捷操作</div>
          <button className="btn danger-ghost" onClick={() => { if (confirm('清空当前画布上的所有拼豆？')) s.clear(); }}><Trash2 size={15} /> 清空画布</button>
          <div style={{ height: 8 }} />
          <button className="btn primary" onClick={doPublish}><Send size={15} /> 发布到社区</button>
        </div>

        <div className="block">
          <div className="block-title">画布</div>
          <label className="field">
            <span>网格尺寸</span>
            <select value={s.w} onChange={(e) => s.setGridSize(Number(e.target.value))}>
              {[16, 20, 24, 32, 40, 48, 60, 80, 100, 120].map((n) => <option key={n} value={n}>{n} × {n}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={s.showGrid} onChange={(e) => s.setShowGrid(e.target.checked)} /> 显示网格线</label>
        </div>

        <div className="block">
          <div className="block-title">图片转拼豆</div>
          <label className="upload">
            <input type="file" accept="image/*" hidden onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) importImage(file, loadConvertImage);
              e.target.value = '';
            }} />
            <ImagePlus size={15} /> 上传图片自动转换
          </label>
          <div className="row">
            <input type="url" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="或粘贴图片 URL" />
            <button className="btn small" onClick={() => imgUrl.trim() ? loadConvertImage(imgUrl.trim()) : toast('先粘贴一个图片地址', 'err')}>转换</button>
          </div>
          <label className="check"><input type="checkbox" checked={s.simplify} onChange={(e) => s.setSimplify(e.target.checked)} /> 自动简化配色</label>
        </div>

        <div className="block">
          <div className="block-title"><span>调色板</span><span>{s.color.toUpperCase()}</span></div>
          <div className="palette">
            {allColors.map((hex, i) => (
              <button
                key={`${hex}-${i}`}
                className={`sw${s.color.toLowerCase() === hex.toLowerCase() ? ' active' : ''}`}
                style={{ background: hex }}
                title={`${paletteName(hex)} ${hex}`}
                onClick={() => s.setColor(hex)}
                aria-label={paletteName(hex)}
              />
            ))}
          </div>
          <div className="row">
            <input type="color" value={s.color} onChange={(e) => s.setColor(e.target.value)} aria-label="自定义颜色" />
            <button className="btn small" onClick={() => s.addCustom(s.color)}>加入调色板</button>
          </div>
        </div>

        <div className="block">
          <div className="block-title"><span>颜色统计</span><span>{stats.total} 颗 · {stats.colors} 色</span></div>
          <div className="stats scroll">
            {!statKeys.length ? (
              <p className="muted">还没有落豆，先选颜色画几颗试试。</p>
            ) : (
              statKeys.slice(0, 12).map((hex) => (
                <div className="stat" key={hex}>
                  <i style={{ background: hex }} />
                  <span>{paletteName(hex)}</span>
                  <b>{stats.counts[hex]} 颗</b>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="block">
          <div className="block-title">图纸与导出</div>
          <button className="btn" onClick={doExport}><Download size={15} /> 导出 PNG 图纸</button>
          <div style={{ height: 8 }} />
          <button className="btn ghost" onClick={() => setModal('presets')}><FolderOpen size={15} /> 从图库载入图案</button>
        </div>
      </aside>

      {modal === 'presets' ? <PresetsModal onClose={() => setModal(null)} /> : null}
      {modal === 'upload' && uploadPattern ? (
        <UploadModal pattern={uploadPattern} suggested={s.name} onClose={() => setModal(null)} />
      ) : null}
    </div>
  );
}
