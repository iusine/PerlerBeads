'use client';

import { useEffect, useState } from 'react';
import { EyeOff, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { PatternCanvas } from './PatternCanvas';
import { UploadModal } from './UploadModal';
import { useCommunity } from '@/stores/community-store';
import { useAuthStore } from '@/hooks/use-auth';
import { useStudio } from '@/stores/studio-store';
import { fmtDate } from '@/lib/bead-core';
import { fetchQuote, type Quote } from '@/lib/quote';
import { toast } from '@/lib/toast';
import type { BeadPattern } from '@/lib/community-types';
import type { Filter } from '@/stores/community-store';

export function CommunityView() {
  const { doc, loading, filter, query, likes, load, setFilter, setQuery, toggleLike, setHidden, remove } = useCommunity();
  const isAuth = useAuthStore((s) => s.isAuth);
  const [uploadPattern, setUploadPattern] = useState<BeadPattern | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void fetchQuote().then(setQuote);
  }, []);

  const list = (doc.beads || [])
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .filter((b) => !(doc.deleted || []).includes(b.id))
    .filter((b) => isAuth || !(doc.hidden || []).includes(b.id))
    .filter((b) => (filter === 'hidden' ? (doc.hidden || []).includes(b.id) : filter !== 'all' ? !(doc.hidden || []).includes(b.id) : true))
    .filter((b) => (filter === 'mine' ? b.author === (typeof window !== 'undefined' ? localStorage.getItem('pb.author') || '' : '') : true))
    .filter((b) => {
      const q = query.toLowerCase();
      return !q || String(b.title).toLowerCase().includes(q) || String(b.author).toLowerCase().includes(q);
    });

  useEffect(() => {
    if (!isAuth && filter === 'hidden') setFilter('all');
  }, [isAuth, filter, setFilter]);

  const openUpload = () => {
    const pattern = useStudio.getState().encode();
    if (!pattern.pal.length) {
      toast('拼豆桌画布是空的，先画一张再来上传', 'err');
      return;
    }
    setUploadPattern(pattern);
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">社区</p>
        <h1>大家的拼豆作品墙</h1>
        <p className="lead">大家可以上传自己的作品，让其他人看到你的拼豆创意吧。</p>
      </header>

      <div className="quote-card">
        <span className="quote-mark" aria-hidden="true">“</span>
        <div className="quote-main">
          <p>{quote ? quote.text : '正在找一句好话…'}</p>
          {quote?.from ? <span className="quote-from">—— {quote.from}</span> : null}
        </div>
        <button className="quote-refresh" onClick={() => void fetchQuote().then(setQuote)} title="换一句" aria-label="换一句励志语">
          <RefreshCw size={16} />
        </button>
      </div>

      <div className="sect-head">
        <h2>作品墙</h2>
        <div className="row-wrap" style={{ marginLeft: 'auto' }}>
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索标题或署名" style={{ width: 170 }} />
          <select value={filter} onChange={(e) => {
            const v = e.target.value as Filter;
            if (v === 'hidden' && !isAuth) {
              toast('「已隐藏」只有站长可以查看', 'err');
              return;
            }
            setFilter(v);
          }} style={{ width: 'auto' }}>
            <option value="all">全部作品</option>
            <option value="mine">我的上传</option>
            <option value="hidden">已隐藏（站长）</option>
          </select>
          <button className="btn small primary" onClick={openUpload}><Upload size={14} /> 上传作品</button>
        </div>
      </div>

      <div className="cards">
        {loading && !list.length ? <div className="empty">正在读取社区数据…</div> : null}
        {!loading && !list.length ? <div className="empty">这里还没有作品。到拼豆桌画一张，点「发布到社区」就能上传。</div> : null}
        {list.map((bead) => {
          const hidden = (doc.hidden || []).includes(bead.id);
          return (
            <div className="card comm-card" key={bead.id} style={{ cursor: 'default' }}>
              <div className="card-art">
                <PatternCanvas pattern={bead} cell={7} />
                {hidden ? <span className="rank hidden-badge">已隐藏</span> : null}
              </div>
              <div className="card-body">
                <b>{bead.title || '未命名作品'}</b>
                <p>{bead.author || '匿名'} · {bead.w}×{bead.h} · {(bead.pal || []).length} 色</p>
                <p className="muted">{fmtDate(bead.createdAt)}</p>
                <button className={`like-btn${likes[bead.id] ? ' on' : ''}`} onClick={() => toggleLike(bead.id)}>
                  {likes[bead.id] ? '♥ 已赞' : '♡ 赞'}
                </button>
                {isAuth ? (
                  <div className="card-actions">
                    <button className="btn small ghost" onClick={() => void setHidden(bead.id, !hidden)}>
                      <EyeOff size={13} /> {hidden ? '恢复' : '隐藏'}
                    </button>
                    <button className="btn small danger-ghost" onClick={() => {
                      if (confirm('删除后该作品将从作品墙移除，确定继续？')) void remove(bead.id);
                    }}>
                      <Trash2 size={13} /> 删除
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {uploadPattern ? <UploadModal pattern={uploadPattern} suggested={useStudio.getState().name} onClose={() => setUploadPattern(null)} /> : null}
    </div>
  );
}
