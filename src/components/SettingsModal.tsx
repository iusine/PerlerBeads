'use client';

import { useState } from 'react';
import { Check, KeyRound, LockKeyhole, LogOut, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { Modal } from './Modal';
import { GITHUB_CONFIG, getSiteConfig, saveSiteConfig, type SiteConfig } from '@/lib/config';
import { publicKeyFromPem, readFile } from '@/lib/github-client';
import { getPrivateKey, setPrivateKeyValue } from '@/lib/private-key-store';
import { useAuthStore } from '@/hooks/use-auth';
import { useCommunity } from '@/stores/community-store';
import { toast } from '@/lib/toast';

function formatRemaining(ms: number): string {
  if (ms <= 0) return '未缓存';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `剩余 ${h} 小时 ${m} 分钟`;
}

export function SettingsModal({ onClose, onGateRevoke }: { onClose: () => void; onGateRevoke?: () => void }) {
  const { isAuth, cached, remaining, importPem, clearAuth, getToken, refresh } = useAuthStore();
  const publishConfig = useCommunity((s) => s.publishConfig);
  const configured = useCommunity((s) => s.configured);
  const [cfg, setCfg] = useState<SiteConfig>(() => getSiteConfig());
  const [busy, setBusy] = useState(false);

  const update = (key: keyof SiteConfig, value: string) => setCfg((c) => ({ ...c, [key]: value }));

  const onFile = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    if (!/BEGIN [A-Z ]*PRIVATE KEY/.test(text)) {
      toast('这不是有效的 .pem 私钥文件', 'err');
      return;
    }
    setBusy(true);
    try {
      await importPem(text);
      setPrivateKeyValue(text);
      await refresh();
      toast('私钥已导入，站长操作已解锁');
    } catch (error) {
      toast(`导入失败：${error instanceof Error ? error.message : error}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      saveSiteConfig(cfg);
      const token = await getToken(cfg);
      const r = await readFile(cfg, token);
      toast(r.sha ? '连接正常，社区文件已存在' : '连接正常，上传时会新建社区文件');
    } catch (error) {
      toast(`连接失败：${error instanceof Error ? error.message : error}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    setBusy(true);
    try {
      const pem = getPrivateKey();
      if (!pem) throw new Error('请先导入 GitHub App 私钥');
      const publicKey = publicKeyFromPem(pem);
      await publishConfig(publicKey);
      toast('站点身份公钥已写入社区文件');
    } catch (error) {
      toast(`发布失败：${error instanceof Error ? error.message : error}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="站长设置"
      onClose={onClose}
      footer={
        <>
          <button className="btn small ghost" onClick={onClose}>
            关闭
          </button>
          <button
            className="btn small primary"
            disabled={busy}
            onClick={() => {
              saveSiteConfig(cfg);
              toast('站点配置已保存在本机');
              onClose();
            }}
          >
            <Check size={14} /> 保存配置
          </button>
        </>
      }
    >
      <div className="note">
        认证方式与 Blog-Yihe 一致：导入 GitHub App 的 <code>.pem</code> 私钥后即可审核作品。私钥只留在本机（加密缓存 2
        小时），不会上传到服务器。游客上传由服务端用环境变量里的 App 私钥提交，不需要拿到任何令牌。
      </div>

      <div className="auth-status">
        <ShieldCheck size={20} color={isAuth ? 'var(--green)' : 'var(--muted)'} />
        <div style={{ flex: 1 }}>
          <b>{isAuth ? '站长身份已解锁' : '尚未认证'}</b>
          <div className="muted">
            {isAuth ? `私钥${cached ? `已加密缓存，${formatRemaining(remaining)}` : '仅在本次会话有效'}` : '导入私钥后可隐藏 / 删除作品、发布站点身份'}
          </div>
        </div>
        <span className={`badge${isAuth ? ' on' : ''}`}>{isAuth ? '已认证' : '游客'}</span>
      </div>

      <div className="row-wrap">
        <label className="btn small file-btn">
          <KeyRound size={14} /> {busy ? '处理中…' : '导入 .pem 私钥'}
          <input
            type="file"
            accept=".pem"
            disabled={busy}
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <button className="btn small danger-ghost" onClick={clearAuth} disabled={!isAuth}>
          <LogOut size={14} /> 退出登录
        </button>
        {onGateRevoke ? (
          <button className="btn small ghost" onClick={onGateRevoke} title="返回到站长认证状态">
            <LockKeyhole size={14} /> 重新上锁
          </button>
        ) : null}
      </div>

      <div className="block-title" style={{ marginTop: 4 }}>仓库配置</div>
      <div className="row">
        <label className="field" style={{ flex: 1 }}>
          <span>仓库所有者</span>
          <input type="text" value={cfg.owner} onChange={(e) => update('owner', e.target.value)} placeholder={GITHUB_CONFIG.owner} />
        </label>
        <label className="field" style={{ flex: 1 }}>
          <span>仓库名</span>
          <input type="text" value={cfg.repo} onChange={(e) => update('repo', e.target.value)} placeholder={GITHUB_CONFIG.repo} />
        </label>
      </div>
      <div className="row">
        <label className="field" style={{ flex: 1 }}>
          <span>分支</span>
          <input type="text" value={cfg.branch} onChange={(e) => update('branch', e.target.value)} />
        </label>
        <label className="field" style={{ flex: 1 }}>
          <span>数据文件</span>
          <input type="text" value={cfg.path} onChange={(e) => update('path', e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>GitHub App ID</span>
        <input type="text" value={cfg.appId} onChange={(e) => update('appId', e.target.value)} placeholder="App ID" />
      </label>

      <div className="row-wrap">
        <button className="btn small ghost" onClick={() => void test()} disabled={busy}>
          <RefreshCw size={14} /> 测试连接
        </button>
        <button className="btn small" onClick={() => void publish()} disabled={busy || !isAuth}>
          <Send size={14} /> 发布站点公钥
        </button>
      </div>

      <div className="note">
        游客上传服务：{configured ? '服务端已配置 GITHUB_APP_PRIVATE_KEY，可直接上传作品。' : '当前为本地演示模式（作品保存在服务器本地文件）。部署时配置 GITHUB_APP_PRIVATE_KEY 后自动切换为 GitHub 仓库存储。'}
      </div>
    </Modal>
  );
}
