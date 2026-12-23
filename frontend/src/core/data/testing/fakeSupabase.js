/**
 * Client Supabase finto (in memoria) per i test del nucleo dati.
 * Copre solo quello che usano repository, sync, numbering e attachments.
 */

const ms = (value) => Date.parse(value);

export function createFakeSupabase({ userId = 'user-1', signedIn = true } = {}) {
  const tables = new Map(); // nome -> Map(id -> riga)
  const counters = new Map(); // "series|year" -> ultimo valore
  const files = new Map(); // "bucket/path" -> Blob
  const uniqueFields = {}; // nome tabella -> colonna con indice unico
  const calls = { upserts: [], selects: [], rpc: [] };
  const state = { signedIn, onUpsert: null, failUpsert: null, failSelect: null, failUpload: null, offline: false };

  const rows = (name) => {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name);
  };

  function selectQuery(name) {
    const orders = [];
    const filters = [];
    let window = [0, Infinity];
    const api = {
      select() {
        return api;
      },
      order(column, { ascending = true } = {}) {
        orders.push([column, ascending]);
        return api;
      },
      gte(column, value) {
        filters.push((row) => ms(row[column]) >= ms(value));
        return api;
      },
      range(from, to) {
        window = [from, to];
        return api;
      },
      then(resolve, reject) {
        calls.selects.push(name);
        if (state.failSelect) return Promise.resolve({ data: null, error: state.failSelect }).then(resolve, reject);
        let list = [...rows(name).values()].filter((row) => filters.every((f) => f(row)));
        list.sort((a, b) => {
          for (const [column, ascending] of orders) {
            const av = column === 'updated_at' ? ms(a[column]) : a[column];
            const bv = column === 'updated_at' ? ms(b[column]) : b[column];
            if (av < bv) return ascending ? -1 : 1;
            if (av > bv) return ascending ? 1 : -1;
          }
          return 0;
        });
        list = list.slice(window[0], window[1] + 1).map((row) => structuredClone(row));
        return Promise.resolve({ data: list, error: null }).then(resolve, reject);
      },
    };
    return api;
  }

  function upsert(name, payload) {
    const batch = Array.isArray(payload) ? payload : [payload];
    calls.upserts.push({ table: name, rows: structuredClone(batch) });
    const result = (async () => {
      if (state.onUpsert) await state.onUpsert(name, batch);
      if (state.failUpsert) {
        const error = state.failUpsert(name, batch);
        if (error) return { data: null, error };
      }
      const field = uniqueFields[name];
      if (field) {
        for (const row of batch) {
          if (row.deleted_at || !row[field]) continue;
          const clash = [...rows(name).values()].find(
            (other) => other.id !== row.id && !other.deleted_at && other[field] === row[field],
          );
          if (clash) {
            return { data: null, error: { code: '23505', message: `duplicate key on ${field}` } };
          }
        }
      }
      batch.forEach((row) => rows(name).set(row.id, { ...rows(name).get(row.id), ...structuredClone(row) }));
      return { data: null, error: null };
    })();
    return result;
  }

  const client = {
    __state: state,
    __calls: calls,
    __tables: tables,
    __files: files,
    __uniqueFields: uniqueFields,
    /** Inserisce una riga come se fosse già sul server. */
    seed(name, row) {
      rows(name).set(row.id, structuredClone(row));
    },
    serverRows: (name) => [...rows(name).values()],

    auth: {
      getSession: async () => ({
        data: { session: state.signedIn ? { user: { id: userId } } : null },
      }),
    },

    from(name) {
      return { ...selectQuery(name), upsert: (payload) => upsert(name, payload) };
    },

    async rpc(fn, args) {
      calls.rpc.push({ fn, args });
      if (state.offline) return { data: null, error: { message: 'Failed to fetch' } };
      if (fn !== 'next_doc_number') return { data: null, error: { message: 'rpc sconosciuta' } };
      const key = `${args.p_series}|${args.p_year}`;
      const next = Math.max(counters.get(key) || 0, args.p_floor || 0) + 1;
      counters.set(key, next);
      return { data: next, error: null };
    },

    storage: {
      from(bucket) {
        return {
          async upload(path, blob) {
            if (state.failUpload) return { data: null, error: { message: state.failUpload } };
            files.set(`${bucket}/${path}`, blob);
            return { data: { path }, error: null };
          },
          async download(path) {
            const blob = files.get(`${bucket}/${path}`);
            return blob ? { data: blob, error: null } : { data: null, error: { message: 'not found' } };
          },
          async list(folder, { search = '' } = {}) {
            if (state.offline) return { data: null, error: { message: 'offline' } };
            const prefix = `${bucket}/${folder}/`;
            const names = [...files.keys()].filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
            return { data: names.filter((name) => name.includes(search)).map((name) => ({ name })), error: null };
          },
          async remove(paths) {
            paths.forEach((path) => files.delete(`${bucket}/${path}`));
            return { data: null, error: null };
          },
        };
      },
    },
  };

  return client;
}
