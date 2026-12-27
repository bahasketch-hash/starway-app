const CACHE_NAME = 'starway-mobile-v3';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './three.min.js',
  './css/base.css',
  './css/map.css',
  './css/viewer-360.css',
  './js/main.js',
  './js/ar-onsite.js',
  './js/scenes-config.js',
  './js/i18n.js',
  './js/chroma-key.js',
  './js/jsQR.js',
  './lib/8thwall/xr.js',
  './lib/8thwall/xr-tracking.js',
  './assets/ar-targets/gateways.json',
  './assets/ar-targets/gateways_luminance.webp',
  './assets/ar-targets/arch.json',
  './assets/ar-targets/arch_luminance.webp',
  './assets/ar-targets/vaporator.json',
  './assets/ar-targets/vaporator_luminance.webp',
  './assets/ar-targets/watto.json',
  './assets/ar-targets/watto_luminance.webp',
  './assets/ar-targets/alleys.json',
  './assets/ar-targets/alleys_luminance.webp',
  './assets/ar-targets/chest.json',
  './assets/ar-targets/chest_luminance.webp',
  './assets/ar-targets/alleys.json',
  './assets/ar-targets/alleys_luminance.png',
  './tatooine light.webp',
  './tatooine night.webp',
  './lounis.webp',
  './assets/ui/holo-panel-bg.webp',
  './icons/pwa-192.png',
  './icons/pwa-512.png',
  './SVG ASSETS/SVG/360 icon.svg',
  './Star Wars Theme 🎹 No copyright 🎶.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(encodeURI(url)).catch(() => null))
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

async function handleRangeRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  let cached = await cache.match(request, { ignoreSearch: true });

  if (!cached) {
    try {
      const fullReq = new Request(request.url, { method: 'GET' });
      const netFull = await fetch(fullReq);
      if (netFull && netFull.status === 200) {
        await cache.put(fullReq, netFull.clone());
        cached = netFull;
      } else {
        return fetch(request);
      }
    } catch (_) {
      return fetch(request);
    }
  }

  const buf = await cached.arrayBuffer();
  const rangeHeader = request.headers.get('range') || '';
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: cached.headers
    });
  }

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), buf.byteLength - 1) : buf.byteLength - 1;
  if (start >= buf.byteLength || start > end) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${buf.byteLength}` }
    });
  }

  const sliced = buf.slice(start, end + 1);
  const headers = new Headers(cached.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${buf.byteLength}`);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Length', String(sliced.byteLength));

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.headers.has('range')) {
    event.respondWith(handleRangeRequest(req));
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const isCodeOrHtml =
        req.destination === 'document' ||
        req.destination === 'script' ||
        req.destination === 'style' ||
        /\.(html|js|css)$/i.test(url.pathname);

      if (isCodeOrHtml) {
        try {
          const netRes = await fetch(req, { cache: 'no-cache' });
          if (netRes && netRes.status === 200 && netRes.type === 'basic') {
            cache.put(req, netRes.clone()).catch(() => {});
          }
          return netRes;
        } catch (_) {
          const cached = await cache.match(req, { ignoreSearch: true });
          if (cached) return cached;
          throw _;
        }
      }

      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;

      const netRes = await fetch(req);
      if (netRes && netRes.status === 200 && netRes.type === 'basic') {
        cache.put(req, netRes.clone()).catch(() => {});
      }
      return netRes;
    })
  );
});
