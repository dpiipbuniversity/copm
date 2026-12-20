// Service worker COPM v2: hanya menyimpan "cangkang" (HTML/CSS/JS/gambar) agar buka cepat & tetap tampil saat sinyal lemah.
// Data API TIDAK pernah disimpan di sini (data ada di IndexedDB milik aplikasi, terhapus saat Keluar).
// Naikkan VERSI setiap kali file web diperbarui supaya pengguna langsung mendapat versi baru.
const VERSI = 'dpihub-web-2.0.0-1';
const CANGKANG = ['./', 'index.html', 'css/copm.css', 'js/tema.js', 'js/app.js', 'js/api.js', 'js/cache.js', 'js/ui.js', 'js/config.js', 'js/demo.js',
  'js/hal/masuk.js', 'js/hal/beranda.js', 'js/hal/ajukan.js', 'js/hal/tiket.js', 'js/hal/arsip.js', 'js/hal/nomor.js', 'js/hal/direktori.js', 'js/hal/lainnya.js', 'js/hal/pengguna.js', 'js/hal/admin.js', 'js/kalender.js', 'js/logo.js', 'js/pilih-tujuan.js', 'js/kalender.js', 'js/cari.js', 'js/hal/tim.js', 'js/hal/dana.js', 'js/hal/kegiatan.js', 'js/hal/hibah.js', 'js/hal/usulan.js',
  'img/emblem.webp', 'img/logo-ipb.svg', 'img/ikon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(CANGKANG)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // API, jembatan, font: langsung ke jaringan
  // Jaringan dulu untuk HTML & JS (agar perbaikan cepat sampai), cadangan dari cache saat offline. Gambar & vendor: cache dulu.
  const cacheDulu = /\/(img|vendor)\//.test(u.pathname);
  e.respondWith(cacheDulu
    ? caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(VERSI).then(x => x.put(e.request, c)); return res; }))
    : fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(VERSI).then(x => x.put(e.request, c)); } return res; })
        .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
