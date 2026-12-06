/* Service worker Arena TKA: aplikasi tetap jalan tanpa internet.
   Ganti nomor VERSI setiap kali kamu mengubah index.html agar pengguna mendapat pembaruan. */
const VERSI = 'arena-tka-v1';
const INTI = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(INTI)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Halaman: coba jaringan dulu, jika offline pakai salinan tersimpan.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const salinan = res.clone();
          caches.open(VERSI).then((c) => c.put('./index.html', salinan));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Font Google: tampilkan yang tersimpan, perbarui di belakang layar.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(VERSI).then((c) =>
        c.match(req).then((hit) => {
          const baru = fetch(req).then((res) => { c.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || baru;
        })
      )
    );
    return;
  }

  // Berkas milik aplikasi: pakai yang tersimpan dulu.
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const salinan = res.clone();
        caches.open(VERSI).then((c) => c.put(req, salinan));
        return res;
      }))
    );
  }
});
