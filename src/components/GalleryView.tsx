'use client';

import { useState } from 'react';
import { PatternCanvas } from './PatternCanvas';
import { PATTERNS, PICKS, THEMES, USES, findPattern, patternStats, type Pattern } from '@/data/patterns';
import { go } from '@/lib/router';
import { useStudio } from '@/stores/studio-store';
import { toast } from '@/lib/toast';

export function GalleryView() {
  const [theme, setTheme] = useState('all');
  const [use, setUse] = useState('all');
  const loadPattern = useStudio((s) => s.loadPattern);
  const setName = useStudio((s) => s.setName);

  const open = (p: Pattern) => {
    loadPattern(p);
    setName(p.title);
    go('studio');
    toast(`已载入「${p.title}」，可以继续修改`);
  };

  const list = PATTERNS.filter((p) => (theme === 'all' || p.theme === theme) && (use === 'all' || p.tags.includes(use)));

  const card = (p: Pattern, rank?: number) => {
    const st = patternStats(p);
    return (
      <button className="card" key={p.id} onClick={() => open(p)}>
        <div className="card-art">
          <PatternCanvas pattern={p} cell={8} />
          {rank ? <span className="rank">#{rank}</span> : null}
        </div>
        <div className="card-body">
          <b>{p.title}</b>
          <p>{p.desc}</p>
          <div className="card-meta">
            <span className="tag">{st.total} 颗</span>
            <span className="tag">{st.colors} 色</span>
            {p.tags.slice(0, 2).map((t) => <span className="tag" key={t}>{t}</span>)}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">图库</p>
        <h1>可以直接开工的拼豆图案</h1>
        <p className="lead">按主题和用途挑一个，点开就能带进拼豆桌改尺寸、换配色、导图纸。</p>
      </header>

      <section className="sect">
        <div className="sect-head">
          <h2>编辑精选</h2>
          <span className="muted">识别度高、上手快，适合第一次动手</span>
        </div>
        <div className="cards">
          {PICKS.map((id, i) => {
            const p = findPattern(id);
            return p ? card(p, i + 1) : null;
          })}
        </div>
      </section>

      <section className="sect">
        <div className="sect-head">
          <h2>主题库</h2>
          <span className="muted">{list.length} / {PATTERNS.length} 个图案</span>
        </div>
        <div className="chips">
          <button className={`chip${theme === 'all' ? ' active' : ''}`} onClick={() => setTheme('all')}>全部主题</button>
          {THEMES.map((t) => (
            <button className={`chip${theme === t.id ? ' active' : ''}`} key={t.id} onClick={() => setTheme(t.id)} title={t.desc}>{t.name}</button>
          ))}
        </div>
        <div className="chips secondary">
          <button className={`chip${use === 'all' ? ' active' : ''}`} onClick={() => setUse('all')}>全部用途</button>
          {USES.map((u) => (
            <button className={`chip${use === u ? ' active' : ''}`} key={u} onClick={() => setUse(u)}>{u}</button>
          ))}
        </div>
        <div className="cards">
          {list.length ? list.map((p) => card(p)) : <div className="empty">这个筛选组合下还没有图案，换一个主题或用途看看。</div>}
        </div>
      </section>
    </div>
  );
}
