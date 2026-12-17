/* AMA Uganda service worker: app shell works offline, live data always comes from the network. */
const VER = 'ama-v1';
const SHELL = ['./', 'index.html', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];
/* Live data and maps: never cache. */
const NETWORK_ONLY = ['firestore.googleapis.com', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com',
  'firebasestorage.googleapis.com', 'firebaseinstallations.googleapis.com', 'places.googleapis.com',
  'overpass-api.de', 'overpass.kumi.systems', 'overpass.private.coffee', 'maps.mail.ru',
  'nominatim.openstreetmap.org', 'tile.openstreetmap.org', 'api.aladhan.com',
  'routing.openstreetmap.de', 'router.project-osrm.org', 'google-analytics.com', 'analytics.google.com'];
/* Libraries and fonts: fast from cache, refreshed in the background. */
const LIBS = ['cdnjs.cloudflare.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

async function swr(req) {
  const c = await caches.open(VER), hit = await c.match(req);
  const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r }).catch(() => null);
  return hit || (await net) || Response.error();
}
async function page(req) {
  const c = await caches.open(VER);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(req, { signal: ctl.signal }); clearTimeout(t);
    if (r.ok) c.put('index.html', r.clone());
    return r;
  } catch (e) {
    return (await c.match('index.html')) || (await c.match('./')) || Response.error();
  }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (!/^https?:$/.test(u.protocol)) return;
  if (NETWORK_ONLY.some(h => u.hostname === h || u.hostname.endsWith('.' + h))) return;
  if (req.mode === 'navigate') return e.respondWith(page(req));
  if (u.origin === location.origin || LIBS.includes(u.hostname)) return e.respondWith(swr(req));
});
