import { notify, saveFiles, saveText } from './store';

/** Registers the service worker (production builds only) and saves anything shared to the app. */
export function startPwa(): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is a bonus; the app works without it */
    });
  }
  if (location.hash.includes('shared=1')) {
    history.replaceState(null, '', location.pathname + '#/');
    void receiveShared();
  }
}

async function receiveShared(): Promise<void> {
  if (!('caches' in window)) return;
  const cache = await caches.open('mr-share');
  const keys = await cache.keys();
  const files: File[] = [];
  let text: string | null = null;
  for (const req of keys) {
    const res = await cache.match(req);
    if (!res) continue;
    if (req.url.endsWith('/text')) text = await res.text();
    else {
      const name = decodeURIComponent(res.headers.get('x-name') ?? 'shared');
      files.push(new File([await res.blob()], name, { type: res.headers.get('content-type') ?? '' }));
    }
  }
  await caches.delete('mr-share');
  if (files.length) await saveFiles(files);
  // A shared page often arrives as "Title https://…": keep the URL if there is one.
  if (text) await saveText(text.match(/https?:\/\/\S+/)?.[0] ?? text);
  if (files.length || text) notify('Saved from share');
}
