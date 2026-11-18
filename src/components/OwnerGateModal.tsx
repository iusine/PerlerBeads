'use client';

import { useState } from 'react';
import { KeyRound, LockKeyhole } from 'lucide-react';
import { Modal } from './Modal';
import { verifyOwnerPassword } from '@/lib/owner-gate';
import { toast } from '@/lib/toast';

type Props = {
  onSuccess: () => void;
  onClose: () => void;
};

export function OwnerGateModal({ onSuccess, onClose }: Props) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    if (!verifyOwnerPassword(password)) {
      setError('密码不正确，请重试');
      setPassword('');
      return;
    }
    toast('认证成功，站长设置已解锁');
    onSuccess();
  };

  return (
    <Modal
      title="站长认证"
      onClose={onClose}
      footer={
        <>
          <button className="btn small ghost" onClick={onClose}>取消</button>
          <button className="btn small primary" onClick={submit}>
            <LockKeyhole size={14} /> 确认认证
          </button>
        </>
      }
    >
      <div className="gate-icon"><KeyRound size={26} /></div>
      <p className="muted" style={{ textAlign: 'center', marginTop: 0 }}>
        请输入站长密码以打开设置面板
      </p>
      <label className="field">
        <span>密码</span>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={password}
          onChange={(e) => { setPassword(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder="请输入密码"
        />
      </label>
      {error ? <div className="gate-error">{error}</div> : null}
    </Modal>
  );
}
