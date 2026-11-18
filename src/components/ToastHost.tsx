'use client';

import { useEffect, useRef, useState } from 'react';

type ToastState = { message: string; kind: 'ok' | 'err'; show: boolean };

export function ToastHost() {
  const [state, setState] = useState<ToastState>({ message: '', kind: 'ok', show: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<{ message: string; kind?: 'ok' | 'err' }>).detail;
      setState({ message: detail.message, kind: detail.kind || 'ok', show: true });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setState((s) => ({ ...s, show: false })), 2800);
    };
    const onProgress = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      setState({ message, kind: 'ok', show: true });
    };
    window.addEventListener('pb:toast', onToast);
    window.addEventListener('pb:progress', onProgress);
    return () => {
      window.removeEventListener('pb:toast', onToast);
      window.removeEventListener('pb:progress', onProgress);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className={`toast${state.show ? ' show' : ''}${state.kind === 'err' ? ' err' : ''}`} role="status" aria-live="polite">
      {state.message}
    </div>
  );
}
