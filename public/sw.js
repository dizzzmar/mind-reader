/* Mind Reader service worker: works offline and receives things shared from other apps.
   The app shell is fetched network-first (so updates arrive on the next visit) and
   falls back to the cached copy offline. Hashed build assets and samples are cached on use. */
const SHELL = 'mr-shell-v1';
const ASSETS = 'mr-assets-v1';
const SHARE = 'mr-share';
const KEEP = [SHELL, ASSETS, SHARE];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.add('./')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.method === 'POST' && url.pathname.endsWith('/share')) {
    event.respondWith(receiveShare(req));
    return;
  }
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put('./', copy));
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(ASSETS).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

/** Stash what was shared, then open the app, which picks it up from the cache. */
async function receiveShare(req) {
  const form = await req.formData();
  const cache = await caches.open(SHARE);
  const text = [form.get('url'), form.get('text'), form.get('title')].find((v) => typeof v === 'string' && v.trim());
  if (text) await cache.put('text', new Response(text));
  let i = 0;
  for (const file of form.getAll('files')) {
    if (!(file instanceof File)) continue;
    await cache.put(`file-${i++}`, new Response(file, { headers: { 'content-type': file.type, 'x-name': encodeURIComponent(file.name) } }));
  }
  return Response.redirect('./#/?shared=1', 303);
}
