import { signal } from '@preact/signals';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { setRemoteSource } from './assets';
import { isSample, onTracked, readPending, readTrash, refsIn, settle, settleTrash, syncConfigured, trackMany, type Change, type Kind } from './changes';
import * as db from './db';
import { applyRemote, cards, spaces } from './store';
import type { Card, Space } from './types';

/**
 * Optional sync through the owner's own Supabase project (see docs/SINCRONIZACION.md).
 * Local-first: the archive always lives in IndexedDB and works offline; this
 * module copies changes both ways when there is a session and a connection.
 * Conflicts: a change still waiting on this device wins, otherwise the latest
 * version in the service does. Built without the two VITE_SUPABASE_* values,
 * none of this runs and the client library is never downloaded.
 */

export type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error';
export const sync = signal<{ status: SyncStatus; email?: string; at?: number; message?: string }>({
  status: syncConfigured ? 'signed-out' : 'off',
});
export { syncConfigured };

const BUCKET = 'files';
const KINDS: Kind[] = ['cards', 'spaces'];

let client: SupabaseClient | null = null;
let user: User | null = null;

async function getClient(): Promise<SupabaseClient> {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'mr-auth' },
    });
  }
  return client;
}

function set(patch: Partial<typeof sync.value>): void {
  sync.value = { ...sync.value, ...patch };
}
const filePath = (ref: string) => `${user!.id}/${ref.slice('local:'.length).replace(/[^\w-]/g, '_')}`;

export async function startSync(): Promise<void> {
  if (!syncConfigured) return;
  const sb = await getClient();
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session) {
      user = null;
      setRemoteSource(null);
      sync.value = { status: 'signed-out' };
    }
  });
  const { data } = await sb.auth.getSession();
  if (data.session) await begin(data.session.user);

  let timer: ReturnType<typeof setTimeout> | undefined;
  onTracked(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 1500);
  });
  addEventListener('online', () => void syncNow());
  addEventListener('offline', () => user && set({ status: 'offline' }));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void syncNow());
  setInterval(() => document.visibilityState === 'visible' && void syncNow(), 5 * 60_000);
}

async function begin(u: User): Promise<void> {
  user = u;
  setRemoteSource(download);
  set({ status: 'syncing', email: u.email, message: undefined });
  await syncNow();
}

export async function signIn(email: string, password: string): Promise<void> {
  const sb = await getClient();
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) {
    throw new Error(
      error?.message === 'Invalid login credentials' ? 'That email and password don’t match.' : 'Couldn’t sign in. Check your connection and try again.',
    );
  }
  await begin(data.user);
}

/** Signing out keeps this device's copy; signing in again merges it back. */
export async function signOut(): Promise<void> {
  const sb = await getClient();
  await sb.auth.signOut();
  await db.del('meta', 'syncUser');
  for (const kind of KINDS) await db.del('meta', `cursor:${kind}`);
}

/* ───────────────────────── the sync run ───────────────────────── */

let running: Promise<void> | null = null;
let queued: Promise<void> | null = null;

/**
 * One run at a time. A request during a run gets exactly one follow-up run
 * (shared by every request made meanwhile), and resolves when that is done.
 */
export function syncNow(): Promise<void> {
  if (!user) return Promise.resolve();
  if (running) {
    queued ??= running.then(() => {
      queued = null;
      return syncNow();
    });
    return queued;
  }
  running = run().finally(() => (running = null));
  return running;
}

async function run(): Promise<void> {
  if (!navigator.onLine) return set({ status: 'offline' });
  set({ status: 'syncing' });
  try {
    const sb = await getClient();
    // First run for this account on this device: merge both sides, then offer
    // the service whatever it lacks or holds in an older version.
    const first = (await db.get<string>('meta', 'syncUser')) !== user!.id;
    if (first) for (const kind of KINDS) await db.del('meta', `cursor:${kind}`);
    for (const kind of KINDS) {
      const keepLocal = await pull(sb, kind, first);
      if (first) {
        const list: (Card | Space)[] = kind === 'cards' ? cards.value : spaces.value;
        trackMany(kind, list.map((r) => r.id).filter((id) => keepLocal.has(id)));
      }
    }
    await push(sb);
    await emptyTrash(sb);
    await db.put('meta', 'syncUser', user!.id);
    set({ status: 'synced', at: Date.now(), message: undefined });
  } catch (err) {
    if (!navigator.onLine) return set({ status: 'offline' });
    set({ status: 'error', message: err instanceof Error ? err.message : String(err) });
  }
}

interface Row {
  id: string;
  data: Card | Space | null;
  deleted: boolean;
  updated_at: string;
}

/**
 * Applies what changed in the service since the last pull. Returns, on a first
 * run, the local records the service lacks or has an older version of.
 */
async function pull(sb: SupabaseClient, kind: Kind, first: boolean): Promise<Set<string>> {
  const cursor = (await db.get<string>('meta', `cursor:${kind}`)) ?? '1970-01-01T00:00:00Z';
  // A minute of overlap covers writes that committed out of order; applying one twice is harmless.
  const since = new Date(Date.parse(cursor) - 60_000).toISOString();
  const waiting = new Set((await readPending()).filter((c) => c.kind === kind).map((c) => c.id));
  const local = new Map<string, Card | Space>((kind === 'cards' ? cards.value : spaces.value).map((r) => [r.id, r]));
  const keepLocal = new Set(first ? local.keys() : []);
  let latest = cursor;
  const PAGE = 500;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from(kind)
      .select('id, data, deleted, updated_at')
      .gt('updated_at', since)
      .order('updated_at')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Row[];
    const fresh = rows.filter((r) => {
      if (!first) return !waiting.has(r.id);
      const mine = local.get(r.id);
      const newer = mine && 'updatedAt' in mine && r.data && 'updatedAt' in r.data && mine.updatedAt > r.data.updatedAt;
      if (newer) return false;
      keepLocal.delete(r.id);
      return true;
    });
    await applyRemote(
      kind,
      fresh.filter((r) => !r.deleted && r.data).map((r) => r.data!),
      fresh.filter((r) => r.deleted).map((r) => r.id),
    );
    for (const r of rows) if (r.updated_at > latest) latest = r.updated_at;
    if (rows.length < PAGE) break;
  }
  await db.put('meta', `cursor:${kind}`, latest);
  return keepLocal;
}

async function push(sb: SupabaseClient): Promise<void> {
  const pending = (await readPending()).filter((c) => !isSample(c.id));
  if (!pending.length) return;
  for (const kind of KINDS) {
    const changes = pending.filter((c) => c.kind === kind);
    for (let i = 0; i < changes.length; i += 200) {
      const chunk = changes.slice(i, i + 200);
      const rows = [];
      for (const change of chunk) {
        const list: (Card | Space)[] = kind === 'cards' ? cards.value : spaces.value;
        const record = change.deleted ? undefined : list.find((r) => r.id === change.id);
        // Files go up before the card that points at them.
        if (record) for (const ref of refsIn(record)) await upload(sb, ref);
        rows.push({ user_id: user!.id, id: change.id, data: record ?? null, deleted: !record });
      }
      const { error } = await sb.from(kind).upsert(rows, { onConflict: 'user_id,id' });
      if (error) throw new Error(error.message);
      await settle(chunk as Change[]);
    }
  }
}

async function upload(sb: SupabaseClient, ref: string): Promise<void> {
  if (await db.get<boolean>('meta', `up:${ref}`)) return;
  const blob = await db.get<Blob>('blobs', ref);
  if (!blob) return; // not on this device: it came from the service, so it is already there
  const { error } = await sb.storage.from(BUCKET).upload(filePath(ref), blob, { upsert: true, contentType: blob.type || undefined });
  if (error) throw new Error(error.message);
  await db.put('meta', `up:${ref}`, true);
}

async function emptyTrash(sb: SupabaseClient): Promise<void> {
  const refs = await readTrash();
  if (!refs.length) return;
  const { error } = await sb.storage.from(BUCKET).remove(refs.map(filePath));
  if (error) throw new Error(error.message);
  for (const ref of refs) await db.del('meta', `up:${ref}`);
  await settleTrash(refs);
}

/** Fetches a file this device doesn't have yet, and keeps it for next time. */
async function download(ref: string): Promise<Blob | null> {
  if (!user) return null;
  const sb = await getClient();
  const { data, error } = await sb.storage.from(BUCKET).download(filePath(ref));
  if (error || !data) return null;
  await db.put('blobs', ref, data);
  await db.put('meta', `up:${ref}`, true);
  return data;
}
