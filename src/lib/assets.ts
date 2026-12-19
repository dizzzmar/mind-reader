import { useEffect, useState } from 'preact/hooks';
import * as db from './db';
import type { AssetRef } from './types';
import { uid } from './util';

/**
 * Binary content is referenced, never inlined in cards:
 *   - `samples/…`  files shipped with the app (resolved against the site base)
 *   - `local:<id>` blobs stored in IndexedDB on this device (and, with sync on,
 *     in the sync service: fetched from there when this device lacks them)
 */

const objectUrls = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

export const isLocal = (ref: AssetRef) => ref.startsWith('local:');

type RemoteSource = (ref: AssetRef) => Promise<Blob | null>;
let remoteSource: RemoteSource | null = null;
/** Set by the sync module once signed in. */
export const setRemoteSource = (source: RemoteSource | null) => (remoteSource = source);

async function localOrRemote(ref: AssetRef): Promise<Blob | null> {
  const blob = await db.get<Blob>('blobs', ref);
  if (blob || !remoteSource) return blob ?? null;
  return remoteSource(ref).catch(() => null);
}

export async function storeBlob(blob: Blob): Promise<AssetRef> {
  const ref = `local:${uid()}`;
  await db.put('blobs', ref, blob);
  return ref;
}

export async function loadBlob(ref: AssetRef): Promise<Blob | null> {
  if (isLocal(ref)) return localOrRemote(ref);
  const res = await fetch(publicUrl(ref));
  return res.ok ? res.blob() : null;
}

export async function deleteBlob(ref: AssetRef | undefined): Promise<void> {
  if (!ref || !isLocal(ref)) return;
  const url = objectUrls.get(ref);
  if (url) URL.revokeObjectURL(url);
  objectUrls.delete(ref);
  await db.del('blobs', ref);
}

export function publicUrl(path: string): string {
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return import.meta.env.BASE_URL + path.replace(/^\//, '');
}

/** Synchronous best effort: a URL now if one is known, otherwise null. */
export function peekUrl(ref: AssetRef | undefined): string | null {
  if (!ref) return null;
  return isLocal(ref) ? (objectUrls.get(ref) ?? null) : publicUrl(ref);
}

export function resolveUrl(ref: AssetRef): Promise<string | null> {
  const known = peekUrl(ref);
  if (known) return Promise.resolve(known);
  let p = pending.get(ref);
  if (!p) {
    p = localOrRemote(ref).then((blob) => {
      pending.delete(ref);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      objectUrls.set(ref, url);
      return url;
    });
    pending.set(ref, p);
  }
  return p;
}

export function useAssetUrl(ref: AssetRef | undefined): string | null {
  const [url, setUrl] = useState(() => peekUrl(ref));
  useEffect(() => {
    if (!ref) return setUrl(null);
    const now = peekUrl(ref);
    if (now) return setUrl(now);
    let live = true;
    resolveUrl(ref).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [ref]);
  return url;
}

/** For shipped sample photos: `samples/photos/p123-640.webp` → srcset with the 1280 version. */
export function srcSetFor(ref: AssetRef): string | undefined {
  const m = ref.match(/^(samples\/photos\/p\d+)-640\.webp$/);
  if (!m) return undefined;
  return `${publicUrl(ref)} 640w, ${publicUrl(`${m[1]}-1280.webp`)} 1280w`;
}
