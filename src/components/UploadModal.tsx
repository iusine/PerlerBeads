'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { Modal } from './Modal';
import { PatternCanvas } from './PatternCanvas';
import type { BeadPattern } from '@/lib/community-types';
import { useCommunity } from '@/stores/community-store';
import { toast } from '@/lib/toast';

type Props = { pattern: BeadPattern; suggested: string; onClose: () => void };

export function UploadModal({ pattern, suggested, onClose }: Props) {
  const publish = useCommunity((s) => s.publish);
  const configured = useCommunity((s) => s.configured);
  const [title, setTitle] = useState(suggested || '我的拼豆作品');
  const [author, setAuthor] = useState(() => (typeof window !== 'undefined' ? localStorage.getItem('pb.author') || '游客' : '游客'));
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const ok = await publish(pattern, title.trim() || '未命名作品', author.trim() || '游客');
    setBusy(false);
    if (ok) {
      toast('作品已上传到社区');
      onClose();
    }
  };

  return (
    <Modal
      title="发布到社区"
      onClose={onClose}
      footer={
        <>
          <button className="btn small ghost" onClick={onClose}>取消</button>
          <button className="btn small primary" disabled={busy} onClick={() => void submit()}>
            <Send size={14} /> {busy ? '上传中…' : '上传作品'}
          </button>
        </>
      }
    >
      <div className="card-art" style={{ borderRadius: 12 }}>
        <PatternCanvas pattern={pattern} cell={8} />
      </div>
      <p className="muted" style={{ textAlign: 'center' }}>
        {pattern.w} × {pattern.h} · {pattern.pal.length} 色 · {pattern.rows.join('').replace(/\./g, '').length} 颗
      </p>
      <label className="field">
        <span>作品标题</span>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
      </label>
      <label className="field">
        <span>署名</span>
        <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={40} />
      </label>
      <div className="note">
        {configured
          ? '作品会通过服务端提交到社区仓库，公开可见。游客只能新增作品，不能删除或隐藏任何内容。'
          : '当前为本地演示模式：作品保存在服务器本地文件中。'}
        请勿上传包含个人隐私的图片内容。
      </div>
    </Modal>
  );
}
