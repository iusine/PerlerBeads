'use client';

import { useEffect, useState } from 'react';
import { StudioView } from '@/components/StudioView';
import { GalleryView } from '@/components/GalleryView';
import { CommunityView } from '@/components/CommunityView';
import { SettingsModal } from '@/components/SettingsModal';
import { OwnerGateModal } from '@/components/OwnerGateModal';
import { ToastHost } from '@/components/ToastHost';
import { go, parseRoute, type Route } from '@/lib/router';
import { isOwnerGateUnlocked, lockOwnerGate, unlockOwnerGate } from '@/lib/owner-gate';
import { useAuthStore } from '@/hooks/use-auth';
import { useStudio } from '@/stores/studio-store';

const NAV: { id: Route; label: string }[] = [
  { id: 'studio', label: '拼豆桌' },
  { id: 'gallery', label: '图库' },
  { id: 'community', label: '社区' },
];

export default function Home() {
  const [route, setRoute] = useState<Route>('studio');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const isAuth = useAuthStore((s) => s.isAuth);

  useEffect(() => setGateUnlocked(isOwnerGateUnlocked()), []);

  const openOwnerPanel = () => (isOwnerGateUnlocked() ? setSettingsOpen(true) : setGateOpen(true));

  useEffect(() => {
    const apply = () => setRoute(parseRoute(window.location.hash));
    apply();
    window.addEventListener('hashchange', apply);
    useStudio.getState().restoreDraft();
    return () => window.removeEventListener('hashchange', apply);
  }, []);

  return (
    <>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => go('studio')} title="返回拼豆桌">
          <img className="brand-logo" src="/luoxiaohei.png" alt="" aria-hidden="true" />
          <span><b>拼豆吧</b><small>BEAD STUDIO</small></span>
        </button>
        <nav className="nav" aria-label="主导航">
          {NAV.map((item) => (
            <button key={item.id} className={route === item.id ? 'active' : ''} onClick={() => go(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
        <button className="owner-pill" onClick={openOwnerPanel} title={gateUnlocked ? '站长设置' : '站长认证'} aria-label={gateUnlocked ? '站长设置' : '站长认证'}>
          <span className={`dot${gateUnlocked && isAuth ? ' on' : ''}`} />
          <span className="label">{gateUnlocked ? '站长设置' : '站长认证'}</span>
        </button>
      </header>

      <main>
        {route === 'studio' ? <StudioView /> : null}
        {route === 'gallery' ? <GalleryView /> : null}
        {route === 'community' ? <CommunityView /> : null}
      </main>

      <ToastHost />
      {gateOpen ? (
        <OwnerGateModal
          onClose={() => setGateOpen(false)}
          onSuccess={() => {
            unlockOwnerGate();
            setGateUnlocked(true);
            setGateOpen(false);
            setSettingsOpen(true);
          }}
        />
      ) : null}
      {settingsOpen ? (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onGateRevoke={() => {
            lockOwnerGate();
            setGateUnlocked(false);
            setSettingsOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
