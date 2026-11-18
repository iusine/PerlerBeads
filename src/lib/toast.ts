export type ToastKind = 'ok' | 'err';

export function toast(message: string, kind: ToastKind = 'ok'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('pb:toast', { detail: { message, kind } }));
}
