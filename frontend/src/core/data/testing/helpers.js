import { createDb } from '../db';

let counter = 0;

/** Database IndexedDB (finto) nuovo per ogni test. */
export function freshDb() {
  counter += 1;
  return createDb({ name: `test-db-${counter}-${Math.random().toString(16).slice(2)}` });
}

/** localStorage finto con la sola API usata dal nucleo. */
export function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    keys: () => [...map.keys()],
  };
}
