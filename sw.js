// Vďaka tomuto súboru appka funguje aj bez internetu.
// Najprv skúša sieť, aby sa po nasadení hneď ukázala nová verzia. Uložená kópia je záloha.
const CACHE = 'treti-hrac-v1';
const FILES = [
  './', 'css/style.css', 'manifest.webmanifest',
  'js/app.js', 'js/scoring.js', 'js/guide.js', 'js/stats.js', 'js/store.js', 'js/photos.js', 'js/icons.js', 'js/progress.js',
  'assets/icon.svg', 'assets/icon-180.png', 'assets/icon-512.png',
];
const FONTS = 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700;800&family=Grenze+Gotisch:wght@500;700&display=swap';
const WAIT = 3000;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    await saveFonts(c).catch(() => {}); // bez písma sa použije náhradné
  }));
});

async function saveFonts(cache) {
  const res = await fetch(FONTS);
  if (!res.ok) return;
  await cache.put(FONTS, res.clone());
  const blocks = (await res.text()).split('/*').filter((b) => /^ latin(-ext)? /.test(b));
  const files = new Set(blocks.flatMap((b) => [...b.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1])));
  await cache.addAll([...files]);
}

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('treti-hrac-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const { origin, hostname } = new URL(e.request.url);
  if (origin === self.location.origin) e.respondWith(networkFirst(e));
  else if (hostname === 'fonts.googleapis.com' || hostname === 'fonts.gstatic.com') {
    e.respondWith(fromCache(e.request).then((hit) => hit ?? fetch(e.request)));
  }
});

const fromCache = async (req) => (await caches.open(CACHE)).match(req, { ignoreVary: true });

async function networkFirst(e) {
  const net = fetch(e.request).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(e.request, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  const slow = new Promise((r) => setTimeout(r, WAIT)).then(() => fromCache(e.request));
  try {
    return (await Promise.race([net, slow])) ?? (await net);
  } catch (err) {
    const hit = await fromCache(e.request);
    if (hit) return hit;
    throw err;
  }
}
