/* Planes — service worker: la app funciona sin conexión.
   La versión debe coincidir con VERSION en js/utils.js y data-build en index.html.
   Cambiar CACHE es lo que obliga al móvil a descargar la versión nueva. */
const PREFIX = 'planes-v';
const CACHE = PREFIX + '0.4.1';
const ASSETS = [
  './', './index.html', './manifest.json', './icon.svg',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './css/styles.css',
  './js/almacen.js', './js/guardado.js', './js/utils.js', './js/iconos.js', './js/store.js', './js/calc.js', './js/ui.js',
  './js/copias.js', './js/enlaces.js', './js/sorpresas.js', './js/planes.js', './js/jugar.js', './js/dias.js', './js/historico.js', './js/ideas.js', './js/notas.js', './js/ajustes.js', './js/app.js'
];

self.addEventListener('install', function (event) {
  // Se descarga todo y se comprueba ANTES de guardar nada: un archivo vacío
  // (publicación a medias) se quedaría en la caché para siempre. Si algo falla,
  // no se instala y el navegador lo reintenta en la próxima visita.
  event.waitUntil(Promise.all(ASSETS.map(function (u) {
    // 'reload' salta la caché HTTP del navegador (GitHub Pages da 10 min).
    return fetch(new Request(u, { cache: 'reload' })).then(function (res) {
      if (!res.ok) throw new Error(u + ': ' + res.status);
      return res.clone().blob().then(function (b) {
        if (!b.size) throw new Error(u + ' está vacío');
        return [u, res];
      });
    });
  }))
    .then(function (pares) {
      return caches.open(CACHE).then(function (c) { return Promise.all(pares.map(function (p) { return c.put(p[0], p[1]); })); });
    })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys()
    // Solo cachés PROPIAS: el almacén es de todo alexlobar.github.io y borrar
    // las demás dejaría sin conexión a las otras apps.
    .then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
    .then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  // Lo de fuera va directo a la red.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req).then(function (hit) {
      // La página con ?algo detrás es la misma página.
      const url = new URL(req.url);
      return hit || (url.search ? c.match(url.origin + url.pathname) : undefined);
    });
  }).then(function (guardado) {
    return guardado || fetch(req).catch(function () {
      if (req.mode === 'navigate') return caches.open(CACHE).then(function (c) { return c.match('./index.html'); });
      throw new Error('Sin conexión');
    });
  }));
});
