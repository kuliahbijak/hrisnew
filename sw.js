/* HR-Core · Service worker: aset statis cache-dulu + segarkan di latar; navigasi jaringan-dulu dengan cadangan offline.
   Permintaan ke Google Apps Script TIDAK PERNAH di-cache. Naikkan VERSI setiap rilis. */
var VERSI = 'hrcore-1.0.0';
var ASET = ['./', './index.html', './css/app.css?v=1.0.0', './js/config.js?v=1.0.0', './js/ikon.js?v=1.0.0', './js/inti.js?v=1.0.0', './js/komponen.js?v=1.0.0', './js/app.js?v=1.0.0',
  './js/hal/dashboard.js?v=1.0.0', './js/hal/karyawan.js?v=1.0.0', './js/hal/rekrutmen.js?v=1.0.0', './js/hal/absensi.js?v=1.0.0', './js/hal/cuti.js?v=1.0.0', './js/hal/training.js?v=1.0.0', './js/hal/kinerja.js?v=1.0.0', './js/hal/payroll.js?v=1.0.0', './js/hal/laporan.js?v=1.0.0', './js/hal/info.js?v=1.0.0', './js/hal/notifikasi.js?v=1.0.0', './js/hal/pengaturan.js?v=1.0.0',
  './manifest.json', './img/icon-192.png', './img/icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).catch(function () { })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); })); self.clients.claim(); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.indexOf('script.google') > -1 || u.hostname.indexOf('googleusercontent') > -1 || u.hostname.indexOf('accounts.google') > -1) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(function () { return caches.match('./index.html'); })); return; }
  if (u.origin !== location.origin && u.hostname.indexOf('fonts.g') < 0) return;
  e.respondWith(caches.open(VERSI).then(function (c) { return c.match(e.request).then(function (hit) { var jar = fetch(e.request).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(e.request, r.clone()); return r; }).catch(function () { return hit; }); return hit || jar; }); }));
});
