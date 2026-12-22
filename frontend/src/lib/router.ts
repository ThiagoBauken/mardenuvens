import { useEffect, useState } from 'react';
import type { CustomPlace } from '../types';
import { isStaticRuntime } from './clientEngine';

export type Route =
  | { kind: 'home' }
  | { kind: 'mountain'; id: string }
  | { kind: 'custom'; place: CustomPlace }
  | { kind: 'compare'; ids: string[] }
  | { kind: 'about' };

function useHashMode(): boolean {
  const base = import.meta.env.BASE_URL || '/';
  return isStaticRuntime() || base !== '/';
}

export function parseRoutePath(rawPath: string): Route {
  const p = rawPath.replace(/^#?\/+|\/+$/g, '');
  if (!p) return { kind: 'home' };

  const slashIdx = p.indexOf('/');
  const head = slashIdx === -1 ? p : p.slice(0, slashIdx);
  const rest = slashIdx === -1 ? '' : p.slice(slashIdx + 1);

  if (head === 'm' && rest) {
    return { kind: 'mountain', id: decodeURIComponent(rest) };
  }
  if (head === 'sobre') {
    return { kind: 'about' };
  }
  if (head === 'compare' && rest) {
    const ids = rest
      .split(',')
      .map((s) => decodeURIComponent(s.trim()))
      .filter(Boolean)
      .slice(0, 3);
    if (ids.length === 0) return { kind: 'home' };
    return { kind: 'compare', ids };
  }
  if (head === 'custom' && rest) {
    // formato: lat,lon,elev,state,name
    const parts = rest.split(',');
    const lat = Number(parts[0]);
    const lon = Number(parts[1]);
    const elevationM = Number(parts[2] ?? 0);
    const state = decodeURIComponent(parts[3] ?? 'BR');
    const name = decodeURIComponent(parts.slice(4).join(',') || 'Local personalizado');
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return {
        kind: 'custom',
        place: {
          lat,
          lon,
          elevationM: Number.isFinite(elevationM) ? Math.max(0, Math.round(elevationM)) : 0,
          state,
          name,
        },
      };
    }
  }
  return { kind: 'home' };
}

export function buildPath(route: Route): string {
  switch (route.kind) {
    case 'home':
      return '/';
    case 'mountain':
      return `/m/${encodeURIComponent(route.id)}`;
    case 'custom': {
      const { lat, lon, elevationM, state, name } = route.place;
      return `/custom/${lat.toFixed(4)},${lon.toFixed(4)},${Math.round(elevationM)},${encodeURIComponent(state)},${encodeURIComponent(name)}`;
    }
    case 'compare':
      return `/compare/${route.ids.map(encodeURIComponent).join(',')}`;
    case 'about':
      return '/sobre';
  }
}

export function buildHref(route: Route): string {
  const path = buildPath(route);
  if (useHashMode()) {
    return path === '/' ? '#/' : `#${path}`;
  }
  return path;
}

export function buildShareUrl(route: Route): string {
  if (typeof window === 'undefined') return buildHref(route);
  if (useHashMode()) {
    const cleanBase = `${window.location.origin}${window.location.pathname}`;
    const href = buildHref(route);
    return href === '#/' ? cleanBase : `${cleanBase}${href}`;
  }
  return `${window.location.origin}${buildPath(route)}`;
}

function readCurrentRoute(): Route {
  if (useHashMode()) {
    return parseRoutePath(window.location.hash || '/');
  }
  // Compatibilidade: links antigos com #/m/... no modo servidor
  if (window.location.hash) {
    const h = window.location.hash.replace(/^#\/?/, '');
    const [head] = h.split('/');
    if (head === 'm' || head === 'compare' || head === 'custom' || head === 'sobre') {
      const newPath = '/' + h;
      window.history.replaceState(null, '', newPath);
      return parseRoutePath(newPath);
    }
  }
  return parseRoutePath(window.location.pathname);
}

export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => readCurrentRoute());

  useEffect(() => {
    const onChange = (): void => setRoute(readCurrentRoute());
    window.addEventListener('popstate', onChange);
    window.addEventListener('hashchange', onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener('hashchange', onChange);
    };
  }, []);

  const navigate = (r: Route): void => {
    if (useHashMode()) {
      const targetHash = buildHref(r);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      setRoute(r);
      window.scrollTo({ top: 0 });
      return;
    }

    const next = buildPath(r);
    if (next !== window.location.pathname) {
      window.history.pushState(null, '', next);
      setRoute(r);
      window.scrollTo({ top: 0 });
    }
  };

  return [route, navigate];
}
