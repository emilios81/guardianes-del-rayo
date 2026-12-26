// Copia de la app para que funcione sin conexión.
// El código se guarda al instalarla; las imágenes y la música (unos 18 MB) se
// guardan a medida que el juego las baja, así no se bajan dos veces.
// Estrategia "primero la red": con conexión siempre se usa la versión actual
// (y se actualiza la copia); la copia solo se usa sin conexión.
// CACHE_NAME lo pone tools/sincronizar-movil.js con la huella de los archivos:
// cuando algo cambia, se descarta la copia vieja.
const CACHE_NAME = 'guardianes-movil-2bf400f6d7';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/movil.css',
  './iconos/icono-180.png',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
  './iconos/icono-mascara-512.png',
  './assets-opt/manifest.js',
  './js/util.js',
  './js/difficulty.js',
  './js/assets.js',
  './js/render.js',
  './js/input.js',
  './js/audio.js',
  './js/fx.js',
  './js/player.js',
  './js/enemies.js',
  './js/bosses.js',
  './js/stages.js',
  './js/puna.js',
  './js/peligros.js',
  './js/variantes.js',
  './js/jefes.js',
  './js/niveles.js',
  './js/gl3d.js',
  './js/cuerpos.js',
  './js/cilindro.js',
  './js/mundos.js',
  './js/hud.js',
  './js/game.js',
  './js/movil/pantallas.js',
  './js/movil/tactil.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('guardianes-movil-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // la música se pide por partes (Range): esas respuestas no se guardan
  const parcial = e.request.headers.has('range');
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((response) => {
      if (!parcial && response && response.status === 200 && response.type === 'basic') {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
      }
      return response;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
