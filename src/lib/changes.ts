import * as db from './db';

/**
 * A durable list of local changes that still have to reach the sync service.
 * Only kept when sync is configured for this build; sample cards never sync.
 */

export type Kind = 'cards' | 'spaces';
export interface Change {
  kind: Kind;
  id: string;
  deleted: boolean;
  seq: number;
}
type Pending = Record<string, Change>;

export const syncConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

export const isSample = (id: string) => id.startsWith('seed-');

/** Every `local:` file reference inside a record. */
export function refsIn(record: unknown): string[] {
  if (!record || typeof record !== 'object') return [];
  return Object.values(record).filter((v): v is string => typeof v === 'string' && v.startsWith('local:'));
}

const listeners = new Set<() => void>();
export const onTracked = (fn: () => void) => listeners.add(fn);

// All reads and writes of the pending list go through one queue, so they never interleave.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task);
  queue = next.catch(() => undefined);
  return next;
}

let seq = Date.now();

export function track(kind: Kind, id: string, deleted = false): void {
  trackMany(kind, [id], deleted);
}

export function trackMany(kind: Kind, ids: Iterable<string>, deleted = false): void {
  if (!syncConfigured) return;
  const list = [...ids].filter((id) => !isSample(id));
  if (!list.length) return;
  void serial(async () => {
    const pending = (await db.get<Pending>('meta', 'pending')) ?? {};
    for (const id of list) pending[`${kind}:${id}`] = { kind, id, deleted, seq: ++seq };
    await db.put('meta', 'pending', pending);
  }).then(() => listeners.forEach((fn) => fn()));
}

export const readPending = () => serial(async () => Object.values((await db.get<Pending>('meta', 'pending')) ?? {}));

/** Forgets changes that were pushed, unless they changed again meanwhile. */
export const settle = (done: Change[]) =>
  serial(async () => {
    const pending = (await db.get<Pending>('meta', 'pending')) ?? {};
    for (const c of done) {
      const key = `${c.kind}:${c.id}`;
      if (pending[key]?.seq === c.seq) delete pending[key];
    }
    await db.put('meta', 'pending', pending);
  });

/** Files whose cards are gone for good: removed from the sync service on the next run. */
export function trashFiles(refs: string[]): void {
  if (!syncConfigured || !refs.length) return;
  void serial(async () => {
    const trash = (await db.get<string[]>('meta', 'trash')) ?? [];
    await db.put('meta', 'trash', [...new Set([...trash, ...refs])]);
  }).then(() => listeners.forEach((fn) => fn()));
}

export const readTrash = () => serial(async () => (await db.get<string[]>('meta', 'trash')) ?? []);

export const settleTrash = (done: string[]) =>
  serial(async () => {
    const trash = (await db.get<string[]>('meta', 'trash')) ?? [];
    await db.put('meta', 'trash', trash.filter((r) => !done.includes(r)));
  });
