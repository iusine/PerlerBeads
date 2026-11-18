export type Route = 'studio' | 'gallery' | 'community';

export function go(route: Route): void {
  if (typeof window === 'undefined') return;
  const target = `#/${route}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = target;
}

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  return (['studio', 'gallery', 'community'] as const).includes(raw as Route) ? (raw as Route) : 'studio';
}
