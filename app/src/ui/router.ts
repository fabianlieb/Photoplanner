// Minimal URL-based routing via `?view=` (also usable as deep links for a Shortcuts automation).
import { useEffect, useState } from 'react';

export type View = 'weekend' | 'settings' | 'shoot' | 'check' | 'shared' | 'backup' | 'sources' | 'map' | 'spots' | 'spot' | 'gear' | 'pick' | 'body' | 'lens' | 'profile';
const VIEWS: View[] = ['weekend', 'settings', 'shoot', 'check', 'shared', 'backup', 'sources', 'map', 'spots', 'spot', 'gear', 'pick', 'body', 'lens', 'profile'];

export interface Route {
  view: View;
  params: Record<string, string>;
}

export function parseRoute(search: string): Route {
  const q = new URLSearchParams(search);
  const v = q.get('view') as View | null;
  const params: Record<string, string> = {};
  q.forEach((value, key) => {
    if (key !== 'view') params[key] = value;
  });
  return { view: v && VIEWS.includes(v) ? v : 'weekend', params };
}

const listeners = new Set<(r: Route) => void>();

export function navigate(view: View, params: Record<string, string> = {}, replace = false): void {
  const route = { view, params };
  const q = new URLSearchParams({ view, ...params });
  const url = `${window.location.pathname}?${q.toString()}`;
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
  window.scrollTo(0, 0);
  listeners.forEach((l) => l(route));
}

/** Opens a shared plan inside the app (the plan is in the URL's fragment). */
export function openShared(data: string): void {
  window.history.pushState(null, '', `${window.location.pathname}?view=shared#s=${data}`);
  window.scrollTo(0, 0);
  listeners.forEach((l) => l({ view: 'shared', params: {} }));
}

export function goBack(fallback: View): void {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.search));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.search));
    listeners.add(setRoute);
    window.addEventListener('popstate', onPop);
    return () => {
      listeners.delete(setRoute);
      window.removeEventListener('popstate', onPop);
    };
  }, []);
  return route;
}
