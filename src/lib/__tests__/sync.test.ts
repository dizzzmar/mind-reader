import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Two "devices" (two fresh copies of the app's modules, each with its own
 * in-memory IndexedDB) syncing through a fake Supabase project.
 */

interface Row {
  user_id: string;
  id: string;
  data: unknown;
  deleted: boolean;
  updated_at: string;
}

const server = {
  tables: { cards: new Map<string, Row>(), spaces: new Map<string, Row>() } as Record<string, Map<string, Row>>,
  files: new Map<string, Blob>(),
  clock: 0,
};

/** A fresh in-memory stand-in for IndexedDB: one per device. */
function memoryDb() {
  const stores = new Map<string, Map<string, unknown>>();
  const of = (s: string) => stores.get(s) ?? stores.set(s, new Map()).get(s)!;
  return {
    getAll: async (s: string) => [...of(s).values()],
    get: async (s: string, k: string) => of(s).get(k),
    put: async (s: string, k: string, v: unknown) => void of(s).set(k, v),
    del: async (s: string, k: string) => void of(s).delete(k),
    clear: async (s: string) => of(s).clear(),
    putMany: async (s: string, entries: [string, unknown][]) => entries.forEach(([k, v]) => of(s).set(k, v)),
  };
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
    const user = { id: 'user-1', email: 'me@example.com' };
    return {
      auth: {
        onAuthStateChange: () => {},
        getSession: async () => ({ data: { session: null } }),
        signInWithPassword: async ({ password }: { password: string }) =>
          password === 'right' ? { data: { user }, error: null } : { data: { user: null }, error: { message: 'Invalid login credentials' } },
        signOut: async () => ({ error: null }),
      },
      from: (name: string) => ({
        select: () => {
          let since = '';
          const q = {
            gt: (_c: string, v: string) => ((since = v), q),
            order: () => q,
            range: async (a: number, b: number) => ({
              data: [...server.tables[name].values()]
                .filter((r) => r.updated_at > since)
                .sort((x, y) => x.updated_at.localeCompare(y.updated_at) || x.id.localeCompare(y.id))
                .slice(a, b + 1),
              error: null,
            }),
          };
          return q;
        },
        upsert: async (rows: Row[]) => {
          for (const r of rows) {
            server.tables[name].set(r.id, { ...structuredClone(r), updated_at: new Date(Date.now() + ++server.clock).toISOString() });
          }
          return { error: null };
        },
      }),
      storage: {
        from: () => ({
          upload: async (path: string, blob: Blob) => (server.files.set(path, blob), { error: null }),
          download: async (path: string) => (server.files.has(path) ? { data: server.files.get(path), error: null } : { data: null, error: { message: 'Not found' } }),
          remove: async (paths: string[]) => (paths.forEach((p) => server.files.delete(p)), { error: null }),
        }),
      },
    };
  },
}));

/** Waits for the simulated tagging to finish on a device. */
async function idle(store: typeof import('../store')) {
  while (store.cards.value.some((c) => c.status === 'processing')) await new Promise((r) => setTimeout(r, 50));
}

async function device() {
  vi.resetModules();
  vi.doMock('../db', memoryDb);
  const store = await import('../store');
  const sync = await import('../sync');
  const assets = await import('../assets');
  await store.init();
  await sync.startSync();
  return { store, sync, assets };
}

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  server.tables.cards.clear();
  server.tables.spaces.clear();
  server.files.clear();
});
afterEach(() => vi.unstubAllEnvs());

describe('sync between two devices', () => {
  it('rejects a wrong password with a plain message', async () => {
    const a = await device();
    await expect(a.sync.signIn('me@example.com', 'wrong')).rejects.toThrow('don’t match');
    expect(a.sync.sync.value.status).toBe('signed-out');
  });

  it('carries cards, files, spaces, edits and deletions across', async () => {
    const a = await device();
    await a.sync.signIn('me@example.com', 'right');
    const id = a.store.saveNote('# Lisbon\nTrams and tiles.')!;
    const ref = await a.assets.storeBlob(new Blob(['png bytes'], { type: 'image/png' }));
    a.store.updateCard(id, { src: ref } as never);
    a.store.createSpace({ name: 'Trips', kind: 'manual' });
    await idle(a.store);
    await a.sync.syncNow();

    expect(a.sync.sync.value.status).toBe('synced');
    expect(server.tables.cards.get(id)?.deleted).toBe(false);
    expect(server.tables.spaces.size).toBe(1);
    expect(server.files.size).toBe(1);

    // A second device, empty, signs in and receives everything.
    const b = await device();
    expect(b.store.cards.value).toEqual([]);
    await b.sync.signIn('me@example.com', 'right');
    const onB = b.store.cards.value.find((c) => c.id === id);
    expect(onB?.title).toBe('Lisbon');
    expect(b.store.spaces.value.map((s) => s.name)).toEqual(['Trips']);
    const file = await b.assets.loadBlob(ref);
    expect(await file?.text()).toBe('png bytes');

    // An edit on B reaches A.
    b.store.updateCard(id, { title: 'Lisbon in May' });
    await b.sync.syncNow();
    await a.sync.syncNow();
    expect(a.store.cards.value.find((c) => c.id === id)?.title).toBe('Lisbon in May');

    // A deletion on A reaches B.
    a.store.deleteCards([id]);
    await a.sync.syncNow();
    expect(server.tables.cards.get(id)?.deleted).toBe(true);
    await b.sync.syncNow();
    expect(b.store.cards.value.some((c) => c.id === id)).toBe(false);
  });

  it('keeps the newer side when a device with its own cards signs in', async () => {
    const a = await device();
    await a.sync.signIn('me@example.com', 'right');
    const shared = a.store.saveNote('Shared note')!;
    await idle(a.store);
    await a.sync.syncNow();

    // B already had cards before ever signing in, including a newer edit of the shared one.
    const b = await device();
    const mine = b.store.saveNote('Only on B')!;
    await new Promise((r) => setTimeout(r, 5));
    const fromA = a.store.cards.value.find((c) => c.id === shared)!;
    await b.store.applyRemote('cards', [{ ...fromA, body: 'Edited offline on B', updatedAt: Date.now() } as never], []);
    await idle(b.store);
    await b.sync.signIn('me@example.com', 'right');

    expect((server.tables.cards.get(mine)?.data as { body: string }).body).toBe('Only on B');
    expect((server.tables.cards.get(shared)?.data as { body: string }).body).toBe('Edited offline on B');
    await a.sync.syncNow();
    expect(a.store.cards.value.map((c) => c.id).sort()).toEqual([mine, shared].sort());
  });

  it('never syncs the sample cards', async () => {
    vi.resetModules();
    vi.doMock('../db', memoryDb);
    const changes = await import('../changes');
    changes.trackMany('cards', ['seed-1', 'seed-2']);
    expect((await changes.readPending()).filter((c) => c.id.startsWith('seed-'))).toEqual([]);
  });
});
