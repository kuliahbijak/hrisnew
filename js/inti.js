/* =====================================================================
 * HR-Core · Inti frontend (standar gas-scale-turbo2)
 * API (POST text/plain, ulang otomatis untuk baca), Data (SWR 30 dtk,
 * dedupe, epoch tulis, batcher per tik, prefetch, sessionStorage),
 * Sesi (token, boot tersimpan → F5 tanpa menunggu), Router instan.
 * ===================================================================== */
var CFG = window.APP_CONFIG || {};
var DEMO = /[?&]demo(=1)?\b/.test(location.search) || CFG.DEMO === true;
function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }

/* ---------------- Format ---------------- */
var F = {
  BLN: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  BULAN: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  HARI: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  angka: function (n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); },
  rp: function (n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-Rp ' : 'Rp ') + F.angka(Math.abs(n)); },
  rpS: function (n) { n = Number(n) || 0; var a = Math.abs(n); return (n < 0 ? '-' : '') + 'Rp ' + (a >= 1e9 ? (a / 1e9).toFixed(2).replace('.', ',') + ' M' : a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' jt' : F.angka(a)); },
  tgl: function (t) { if (!t) return '-'; var p = String(t).slice(0, 10).split('-'); if (p.length < 3) return t; return +p[2] + ' ' + F.BLN[+p[1] - 1] + ' ' + p[0]; },
  tglP: function (t) { if (!t) return '-'; var p = String(t).slice(0, 10).split('-'); return +p[2] + ' ' + F.BLN[+p[1] - 1]; },
  bulan: function (ym) { if (!ym) return '-'; var p = String(ym).split('-'); return F.BULAN[+p[1] - 1] + ' ' + p[0]; },
  waktu: function (ts) { if (!ts) return '-'; return F.tgl(ts) + (String(ts).length > 10 ? ' ' + String(ts).slice(11, 16) : ''); },
  relatif: function (ts) { if (!ts) return ''; var d = (Date.now() - new Date(String(ts).replace(' ', 'T')).getTime()) / 1000; if (isNaN(d)) return F.waktu(ts); if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' menit lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu'; if (d < 604800) return Math.floor(d / 86400) + ' hari lalu'; return F.tgl(ts); },
  hariIni: function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  ym: function (t) { return String(t || F.hariIni()).slice(0, 7); },
  tambahBulan: function (ym, n) { var p = ym.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); },
  inisial: function (n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (s) { return s[0]; }).join('').toUpperCase(); },
  persen: function (n) { return (Math.round((Number(n) || 0) * 10) / 10).toString().replace('.', ',') + '%'; }
};

/* ---------------- Bilah muat ---------------- */
var Muat = { n: 0, el: null,
  mulai: function () { this.n++; if (!this.el) this.el = $('#bilahMuat'); if (this.el && this.n === 1) { this.el.className = 'bilah-muat'; void this.el.offsetWidth; this.el.className = 'bilah-muat jalan'; } },
  selesai: function () { var s = this; s.n = Math.max(0, s.n - 1); if (s.el && !s.n) { s.el.className = 'bilah-muat selesai'; } } };

/* ---------------- Klien API ---------------- */
var BACA = {};
function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.config auth.boot dash.data cari.global notif.inapp kary.list kary.detail kary.perubahanList dok.unduh abs.status abs.riwayat abs.harian abs.rekap abs.setelan cuti.ringkas cuti.list cuti.kalender cuti.saldo rek.lowongan rek.pelamar rek.pelamarDetail rek.cvUnduh rek.onboarding karir.info karir.status trn.kamus trn.matriks trn.gap trn.katalog trn.peserta trn.saya trn.sertifikat trn.anggaran prf.periode prf.list prf.detail prf.feedback pay.komponen pay.parameter pay.kasbon pay.periode pay.rekap pay.slipSaya pay.slipDetail pay.slipUnduh pay.ekspor lap.data lap.pdf info.data info.kebijakanUnduh info.konfirmasiDaftar set.umum set.struktur set.akun set.audit rahasia.status sistem.info notif.config notif.queue wa.audience wa.blastList crm.stats crm.list crm.detail crm.export mig.pindai');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);
var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah && o.sesudah.length) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms; if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
      if (res.message && !o.diam && !o.senyap) UI.toast(res.message, 'sukses');
      return o.lengkap ? res : res.data;
    }, function (err) { if (!o.diam) Muat.selesai(); throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.'); });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
    if (DEMO) return window.DEMO.panggil(JSON.parse(JSON.stringify(req)));
    var ctrl = window.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } })
      .then(function (res) {
        self.setPutus(false);
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.setPutus(true);
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : (err && /tidak valid/.test(err.message) ? err.message : 'Tidak dapat terhubung ke server. Periksa koneksi internet.'));
      });
  },
  setPutus: function (v) { if (this.putus === v) return; this.putus = v; var b = $('#bannerOffline'); if (b) b.hidden = !v; },
  hangatkan: function (lingkup) {
    if (DEMO || !CFG.GAS_URL) return;
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { if (Sesi.token()) API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

/* ---------------- Lapisan data (SWR + batch + prefetch) ---------------- */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  ada: function (a, p) { var e = this.c[this.kunci(a, p)]; return !!(e && !e.tulis); },
  _jaringan: function (a, p, k, latar, segar) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pp = segar ? Object.assign({ _fresh: true }, p || {}) : p;
    var pr = this._antre(a, pp, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h }; self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) }).then(function (hasil) {
          paket.forEach(function (j, i) {
            var r = hasil[i] || {};
            if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
            if (r.ok) j.ok(r.data); else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
          });
        }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid()); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { if (!Data.c[k].tulis) o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid(), JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid()) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
/* Tulis: otomatis menyertakan data halaman aktif sebagai _sesudah (1 panggilan) lalu muat ulang tanpa layar putih */
function T(a, p, o) {
  o = o || {};
  if (o.sesudah === undefined && o.segarkan !== false) { var cur = Router.saatIni(); o.sesudah = cur && cur.def.muat ? cur.def.muat(cur.q, cur.prm).slice(0, 6) : []; }
  return API.panggil(a, p, o).then(function (d) { if (o.segarkan !== false) Router.muatUlang(); return d; });
}

/* ---------------- Sesi ---------------- */
var Sesi = {
  me: null, boot: null,
  token: function () { return API.token; },
  uid: function () { return (this.me && this.me.email) || 'anon'; },
  simpanToken: function (t) { API.token = t; try { localStorage.setItem('hrc_token', t); } catch (e) { } },
  muat: function () { try { API.token = localStorage.getItem('hrc_token') || ''; this.me = JSON.parse(localStorage.getItem('hrc_me') || 'null'); } catch (e) { } return !!API.token; },
  simpan: function (token, me) { this.simpanToken(token); this.me = me; try { localStorage.setItem('hrc_me', JSON.stringify(me)); } catch (e) { } },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid()) || 'null'); } catch (e) { return null; } },
  terapkanBoot: function (b) { this.boot = b; this.me = b.me; try { sessionStorage.setItem('boot_' + this.uid(), JSON.stringify(b)); localStorage.setItem('hrc_me', JSON.stringify(b.me)); } catch (e) { } },
  peran: function () { return this.me ? this.me.role : ''; },
  isHR: function () { var r = this.peran(); return r === 'SA' || r === 'HR'; },
  hapus: function () { try { sessionStorage.removeItem('boot_' + this.uid()); localStorage.removeItem('hrc_token'); localStorage.removeItem('hrc_me'); } catch (e) { } Data.hapusSemua(); API.token = ''; this.me = null; this.boot = null; HST = {}; },
  berakhir: function (pesan) { if (!this.me && !API.token) return; this.hapus(); UI.toast(pesan || 'Sesi berakhir. Silakan masuk lagi.', 'galat'); App.layarLogin(); },
  keluar: function () { this.hapus(); App.layarLogin(); }
};

/* ---------------- Router instan ---------------- */
var Halaman = {}, HST = {};
var Router = {
  seq: 0, cur: null,
  daftar: function (id, def) { Halaman[id] = def; },
  parse: function () {
    var h = location.hash.replace(/^#\/?/, '') || '', bag = h.split('?'), path = bag[0].split('/').filter(Boolean), q = {};
    (bag[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    return { id: path[0] || '', prm: path.slice(1), q: q };
  },
  saatIni: function () { return this.cur; },
  ke: function (hash) { if (location.hash === hash) this.tampilkan(); else location.hash = hash; },
  setQ: function (patch) { var p = this.parse(), q = Object.assign({}, p.q, patch); Object.keys(q).forEach(function (k) { if (q[k] === '' || q[k] == null) delete q[k]; }); var s = Object.keys(q).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&'); history.replaceState(null, '', '#/' + [p.id].concat(p.prm).join('/') + (s ? '?' + s : '')); this.cur.q = q; },
  tampilkan: function (opsi) {
    opsi = opsi || {};
    var p = this.parse();
    if (p.id === 'karier') return App.portalKarier(p);
    if (!Sesi.me) return App.layarLogin();
    var menu = (Sesi.boot && Sesi.boot.menu) || [];
    if (!p.id || !Halaman[p.id] || (!menu.some(function (m) { return m.id === p.id; }) && !(Halaman[p.id] || {}).bebas)) { location.replace('#/dashboard'); if (p.id === 'dashboard') return; return; }
    var def = Halaman[p.id], seq = ++this.seq, self = this, isi = $('#isi');
    var ctx = { id: p.id, def: def, q: p.q, prm: p.prm, el: document.createElement('div'), st: HST[p.id] = HST[p.id] || {},
      basi: function () { return seq !== self.seq; }, nanti: [], on: function (sel, ev, fn) { ctx.el.addEventListener(ev, function (e2) { var t = e2.target.closest(sel); if (t && ctx.el.contains(t)) fn(e2, t); }); } };
    ctx.el.className = 'isi-hal';
    this.cur = ctx;
    Shell.tandaiMenu(p.id); Shell.judul(def, p);
    if (!opsi.diam) document.body.classList.remove('laci-buka');
    var tunda = opsi.diam ? null : setTimeout(function () { if (!ctx.basi() && !opsi.redup) { isi.classList.remove('memuat-ulang'); isi.innerHTML = UI.rangka(def.kerangka); } }, 90);
    var gulir = window.scrollY;
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(tunda); if (ctx.basi()) return;
      isi.classList.remove('memuat-ulang'); isi.innerHTML = ''; isi.appendChild(ctx.el);
      if (opsi.diam || opsi.redup) window.scrollTo(0, gulir); else window.scrollTo(0, 0);
      ctx.nanti.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
      if (!opsi.diam && !opsi.redup) Prefetch.idle();
    }, function (er) {
      clearTimeout(tunda); if (ctx.basi()) return; isi.classList.remove('memuat-ulang');
      isi.innerHTML = '<div class="isi-hal"><div class="kartu kosong">' + ikon('alert') + '<b>Gagal memuat halaman</b><p>' + e(er && er.message) + '</p><button class="btn" onclick="Router.tampilkan()">' + ikon('refresh', 's') + ' Coba lagi</button></div></div>';
      console.error(er);
    });
  },
  segarkanDiam: debounce(function () { if (Router.cur) Router.tampilkan({ diam: true }); }, 120),
  muatUlang: function () { var isi = $('#isi'); if (isi) isi.classList.add('memuat-ulang'); this.tampilkan({ redup: true }); }
};
var Prefetch = {
  idle: function () {
    if (!Sesi.boot) return; var daftar = [];
    Sesi.boot.menu.slice(0, 6).forEach(function (m) { var d = Halaman[m.id]; if (d && d.muat) daftar = daftar.concat(d.muat({}, [])); });
    Data.prefetch(daftar.slice(0, 10));
  },
  pasang: function () {
    var terakhir = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (x) {
        var a = x.target.closest && x.target.closest('a[href^="#/"]'); if (!a || !Sesi.me) return;
        var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
        if (!d || !d.muat || Date.now() - (terakhir[id] || 0) < 30000) return;
        terakhir[id] = Date.now(); Data.prefetch(d.muat({}, a.getAttribute('href').slice(2).split('?')[0].split('/').slice(1)), true);
      }, { passive: true });
    });
  }
};
