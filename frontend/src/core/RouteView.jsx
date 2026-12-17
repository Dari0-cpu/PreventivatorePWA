import { Suspense, lazy } from 'react';
import { LoadingPlaceholder } from './feedback';
import { ErrorBoundary } from './ErrorBoundary';
import { useRoute } from './router';

/**
 * Mostra la route corrente. Ogni route è `{ path, moduleId, load }` dove
 * `load` è `() => import('...')` (modulo con export default = componente):
 * il codice del modulo si scarica solo quando serve (React.lazy).
 *
 * Il componente riceve `{ params, query }`.
 */

const lazyCache = new WeakMap();

function lazyComponentFor(route) {
  if (!lazyCache.has(route)) lazyCache.set(route, lazy(route.load));
  return lazyCache.get(route);
}

export function RouteView({ routes, fallback = '/', notFound = null }) {
  const resolved = useRoute(routes, { fallback: notFound ? undefined : fallback });

  if (!resolved) return notFound;

  const { route, params, query, path } = resolved;
  const Component = route.component || lazyComponentFor(route);

  return (
    <ErrorBoundary moduleId={route.moduleId} resetKey={path}>
      <Suspense fallback={<LoadingPlaceholder />}>
        <Component params={params} query={query} />
      </Suspense>
    </ErrorBoundary>
  );
}
