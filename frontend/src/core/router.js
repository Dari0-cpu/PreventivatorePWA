import { createElement, lazy, useCallback, useEffect, useSyncExternalStore } from 'react';
import { SchemaPrint } from './print/SchemaPrint';

/**
 * Router a hash (`#/interventi/abc123`): il tasto Indietro del browser/telefono
 * funziona e un link a un documento si può ricaricare o condividere.
 *
 * Le route sono dichiarate come `{ path: '/interventi/:id?', ... }`:
 *   :nome   parametro obbligatorio
 *   :nome?  parametro facoltativo (solo in coda)
 */

/** "#/a/b?x=1" -> { path: '/a/b', query: { x: '1' } }. */
export function parseHash(hash = '') {
  const raw = String(hash).replace(/^#/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = `/${pathPart.replace(/^\/+|\/+$/g, '')}`;
  const query = {};
  new URLSearchParams(queryPart).forEach((value, key) => {
    query[key] = value;
  });
  return { path, query };
}

/** Compone l'hash: buildHash('/interventi', { id: 'x' }) -> "#/interventi?id=x". */
export function buildHash(path, query = {}) {
  const clean = `/${String(path).replace(/^#?\/*/, '').replace(/\/+$/, '')}`;
  const qs = new URLSearchParams(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ).toString();
  return `#${clean}${qs ? `?${qs}` : ''}`;
}

function compile(pattern) {
  const keys = [];
  const source = pattern
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      const param = /^:([A-Za-z_]\w*)(\?)?$/.exec(segment);
      if (!param) return `/${segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`;
      keys.push(param[1]);
      return param[2] ? '(?:/([^/]+))?' : '/([^/]+)';
    })
    .join('');
  return { regex: new RegExp(`^${source}/?$`), keys };
}

/** Confronta un path con un pattern: { params } oppure null. */
export function matchRoute(pattern, path) {
  const { regex, keys } = compile(pattern);
  const match = regex.exec(path);
  if (!match) return null;
  const params = {};
  keys.forEach((key, i) => {
    if (match[i + 1] !== undefined) params[key] = decodeURIComponent(match[i + 1]);
  });
  return { params };
}

/** Prima route che combacia: { route, params, query, path } oppure null. */
export function resolveRoute(routes, hash) {
  const { path, query } = parseHash(hash);
  for (const route of routes) {
    const m = matchRoute(route.path, path);
    if (m) return { route, params: m.params, query, path };
  }
  return null;
}

/* ---- navigazione ---- */

const subscribeHash = (listener) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};
const getHash = () => window.location.hash;

export function navigate(path, { query, replace = false } = {}) {
  const hash = buildHash(path, query);
  if (replace) {
    window.history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}

export function goBack(fallback = '/') {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback, { replace: true });
}

/** Route corrente (si aggiorna da sola a ogni cambio di hash). */
export function useRoute(routes, { fallback } = {}) {
  const hash = useSyncExternalStore(subscribeHash, getHash, () => '');
  const resolved = resolveRoute(routes, hash);

  useEffect(() => {
    if (!resolved && fallback) navigate(fallback, { replace: true });
  }, [resolved, fallback]);

  return resolved;
}

export function useNavigate() {
  return useCallback((path, options) => navigate(path, options), []);
}

/* ---- moduli caricati solo quando servono ---- */

export const InterventiModule = lazy(() => import('../modules/interventi/InterventiModule'));
export const DicoModule = lazy(() => import('../modules/dico/DicoModule'));
export const LibrettoModule = lazy(() => import('../modules/libretto/LibrettoModule'));
export const PreventivoModule = lazy(() => import('../modules/preventivo/PreventivoModule'));
export const ContrattiModule = lazy(() =>
  import('../modules/contratti/ContrattiModule').then((m) => ({ default: m.ContrattiModule })),
);

export const FirmaDocumentiView = lazy(() => import('../firma/FirmaDocumentiView'));

export const FgasModule = lazy(() =>
  import('../modules/fgas/FgasModule').then((m) => ({ default: m.FgasModule })),
);
export const RaeeModule = lazy(() =>
  import('../modules/raee/RaeeModule').then((m) => ({ default: m.RaeeModule })),
);
export const Rcee1Module = lazy(() =>
  import('../modules/rcee1/Rcee1Module').then((m) => ({ default: m.Rcee1Module })),
);
export const Rcee2Module = lazy(() =>
  import('../modules/rcee2/Rcee2Module').then((m) => ({ default: m.Rcee2Module })),
);
export const VerbaliModule = lazy(() =>
  import('../modules/verbali/VerbaliModule').then((m) => ({ default: m.VerbaliModule })),
);

/** Stampa di un modulo caricato a parte: schema e layout restano nel suo chunk. */
const lazyPrint = (load, name) =>
  lazy(async () => {
    const module = await load();
    return { default: (props) => createElement(SchemaPrint, { schema: module[name], ...props }) };
  });

export const ContrattoPrint = lazyPrint(() => import('../modules/contratti/schema'), 'contrattoSchema');
export const InterventoPrint = lazyPrint(() => import('../modules/interventi/schema'), 'interventoSchema');
export const DicoPrint = lazyPrint(() => import('../modules/dico/schema'), 'dicoSchema');
export const LibrettoPrint = lazyPrint(() => import('../modules/libretto/schema'), 'librettoSchema');
export const PreventivoPrint = lazyPrint(() => import('../modules/preventivo/schema'), 'preventivoSchema');
