// CubeWar service worker (v2 / özellik 26): kabuk önbelleği + çevrimdışı açılış.
// Oyun sunucusu WebSocket ile çalışır; çevrimdışıyken kabuk açılır ve bağlantı
// kurulamadığında kullanıcıya "çevrimdışısın" ekranı gösterilir.
const CACHE = 'cubewar-shell-v4-74';
const SHELL = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/main.js',
  '/js/net.js',
  '/js/aim.js',
  '/js/ads.js',
  '/js/world.js',
  '/js/character.js',
  '/js/motion.js',
  '/js/daily.js',
  '/js/recipes.js',
  '/js/models.js',
  '/js/procmodel.js',
  '/js/textures.js',
  '/js/structures.js',
  '/privacy.html',
  '/icon.svg',
  '/img/splash.jpg',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // WebSocket el sıkışması ve API çağrıları önbelleğe girmez.
  if (url.pathname.startsWith('/ws') || url.pathname.startsWith('/healthz')) return;

  // Sayfa açılışı: önce ağ (güncel sürüm), olmazsa önbellek.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          caches.open(CACHE).then((cache) => cache.put('/index.html', res.clone())).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html').then((hit) => hit || caches.match('/')))
    );
    return;
  }

  // Kod dosyaları (JS/CSS/HTML): önce ağ. Eski sürümün önbellekte kalıp yeni
  // düzeltmelerin hiç yüklenmemesi sorununu bu önler; ağ yoksa önbellek.
  const isCode = /\/(js|css)\//.test(url.pathname) || /\.(m?js|css|html)$/.test(url.pathname);
  if (isCode) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone())).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Görsel/ses gibi varlıklar: önbellekten ver, arka planda tazele.
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone())).catch(() => {});
          return res;
        })
        .catch(() => hit);
    })
  );
});

// Uygulama yeni sürümü bulduğunda istemciye haber ver.
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// Bildirime dokununca açık sekmeye dön (yoksa yenisini aç).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => 'focus' in c);
      return open ? open.focus() : self.clients.openWindow('/');
    })
  );
});
