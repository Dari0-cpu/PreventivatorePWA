import { describe, expect, it } from 'vitest';
import { buildHash, matchRoute, parseHash, resolveRoute } from './router';

describe('parseHash / buildHash', () => {
  it('legge path e query', () => {
    expect(parseHash('#/interventi/abc?tab=foto')).toEqual({
      path: '/interventi/abc',
      query: { tab: 'foto' },
    });
    expect(parseHash('')).toEqual({ path: '/', query: {} });
    expect(parseHash('#/')).toEqual({ path: '/', query: {} });
    expect(parseHash('#/a/b/')).toEqual({ path: '/a/b', query: {} });
  });

  it('compone un hash, saltando i valori vuoti', () => {
    expect(buildHash('/interventi', { id: 'x', tab: '' })).toBe('#/interventi?id=x');
    expect(buildHash('verbali')).toBe('#/verbali');
    expect(buildHash('/')).toBe('#/');
  });
});

describe('matchRoute', () => {
  it('path statici', () => {
    expect(matchRoute('/verbali', '/verbali')).toEqual({ params: {} });
    expect(matchRoute('/verbali', '/verbali/')).toEqual({ params: {} });
    expect(matchRoute('/verbali', '/altro')).toBeNull();
    expect(matchRoute('/', '/')).toEqual({ params: {} });
    expect(matchRoute('/', '/x')).toBeNull();
  });

  it('parametro obbligatorio e facoltativo', () => {
    expect(matchRoute('/interventi/:id', '/interventi/a1')).toEqual({ params: { id: 'a1' } });
    expect(matchRoute('/interventi/:id', '/interventi')).toBeNull();
    expect(matchRoute('/interventi/:id?', '/interventi')).toEqual({ params: {} });
    expect(matchRoute('/interventi/:id?', '/interventi/a1')).toEqual({ params: { id: 'a1' } });
    expect(matchRoute('/interventi/:id', '/interventi/a/b')).toBeNull();
  });

  it('decodifica i parametri', () => {
    expect(matchRoute('/c/:name', '/c/Mario%20Rossi')).toEqual({ params: { name: 'Mario Rossi' } });
  });

  it('non tratta i caratteri speciali del pattern come regex', () => {
    expect(matchRoute('/a.b', '/axb')).toBeNull();
  });
});

describe('resolveRoute', () => {
  const routes = [
    { path: '/', id: 'home' },
    { path: '/interventi/:id?', id: 'int' },
    { path: '/verbali', id: 'ver' },
  ];

  it('sceglie la prima route che combacia', () => {
    const r = resolveRoute(routes, '#/interventi/x1?tab=2');
    expect(r.route.id).toBe('int');
    expect(r.params).toEqual({ id: 'x1' });
    expect(r.query).toEqual({ tab: '2' });
  });

  it('hash vuoto = home; sconosciuto = null', () => {
    expect(resolveRoute(routes, '').route.id).toBe('home');
    expect(resolveRoute(routes, '#/boh')).toBeNull();
  });
});
