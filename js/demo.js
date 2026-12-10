/* =====================================================================
 * HR-Core · Mode demo (dimuat HANYA bila ?demo=1 atau APP_CONFIG.DEMO)
 * Adaptor CC.env di peramban: logika bersama yang sama persis dengan
 * server berjalan di memori + localStorage, dengan latensi buatan.
 * Tidak ada data yang dikirim ke server mana pun.
 * ===================================================================== */
(function () {
  'use strict';
  var KUNCI = 'hrcore_demo_v2', S = null, berkas = {}, hitungan = {};
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36)); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function simpan() { try { localStorage.setItem(KUNCI, JSON.stringify({ t: S.t, props: S.props })); } catch (e) { console.warn('Penyimpanan demo penuh:', e.message); } }
  var simpanNanti = (function () { var t; return function () { clearTimeout(t); t = setTimeout(simpan, 400); }; })();
  function tab(t) { if (!S.t[t]) S.t[t] = []; return S.t[t]; }
  var idx = {};
  function indeks(t) { var rows = tab(t); if (!idx[t] || idx[t].n !== rows.length) { var m = {}; rows.forEach(function (r, i) { if (r.id && !r.__hapus) m[r.id] = i; }); idx[t] = { m: m, n: rows.length }; } return idx[t].m; }
  var db = {
    all: function (t) { return tab(t).filter(function (r) { return !r.__hapus; }); },
    get: function (t, id) { var i = indeks(t)[id]; return i === undefined ? null : tab(t)[i]; },
    insert: function (t, rows) { rows.forEach(function (r) { tab(t).push(r); }); simpanNanti(); },
    update: function (t, id, patch) { var r = db.get(t, id); if (!r) throw CC.u.galat('SERVER', 'Baris ' + id + ' tidak ada di ' + t); Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); simpanNanti(); },
    remove: function (t, id) { var r = db.get(t, id); if (r) { r.__hapus = 1; idx[t] = null; } simpanNanti(); },
    append: function (t, rows) { rows.forEach(function (r) { tab(t).push(r); }); if (tab(t).length > 3000) S.t[t] = tab(t).slice(-2500); simpanNanti(); },
    tail: function (t, n) { var r = tab(t); return n ? r.slice(-n) : r.slice(); },
    updateLog: function () { simpanNanti(); }
  };
  function waktu() { var d = new Date(); return { d: d, tgl: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), jam: pad(d.getHours()) + ':' + pad(d.getMinutes()), ts: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) }; }
  function tokenDari(u) { return btoa(unescape(encodeURIComponent(JSON.stringify({ e: u.email, x: Date.now() + 864e5 * 7 })))) + '.demo'; }
  function pasangEnv() {
    CC.env = {
      db: db, now: function () { return new Date(); }, waktu: waktu, uuid: uuid, kunci: function (fn) { return fn(); },
      seq: function (n) { S.props['SEQ_' + n] = String(Number(S.props['SEQ_' + n] || 100) + 1); return Number(S.props['SEQ_' + n]); },
      prop: function (k) { return S.props[k] || ''; }, setProp: function (k, v) { S.props[k] = String(v); },
      hitung: function (k, d, ttl) { if (!d) return hitungan[k] || 0; if (d < 0) { delete hitungan[k]; return 0; } hitungan[k] = (hitungan[k] || 0) + d; return hitungan[k]; },
      log: function (m) { console.warn('[demo]', m); }, adaAntrean: function () { S.props.ANTRIAN_ADA = '1'; },
      verifikasi: function (token) {
        try { var p = JSON.parse(decodeURIComponent(escape(atob(String(token).split('.')[0])))); if (p.x < Date.now() || (S.props['REV_' + p.e] && Number(S.props['REV_' + p.e]) > p.x - 864e5 * 7)) return null; var a = CC.akunDariEmail(p.e); if (!a || a.status_aktif === 'Tidak') return null; return CC.userDariAkun(a); } catch (e) { return null; }
      },
      buatToken: tokenDari,
      loginDarurat: function () { throw CC.u.galat('AUTH_DENIED', 'Akses darurat tidak tersedia di mode demo.'); },
      verifikasiGoogle: function () { throw CC.u.galat('AUTH_DENIED', 'Login Google tidak tersedia di mode demo.'); },
      hashSandi: function () { return 'demo'; }, cekSandi: function () { return true; },
      sandiAcak: function (n, h) { h = h || 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; var s = ''; for (var i = 0; i < (n || 10); i++) s += h[Math.floor(Math.random() * h.length)]; return s; },
      cabutSesi: function (email) { S.props['REV_' + email] = String(Date.now()); },
      adaRahasia: function (k) { return !!S.props[k]; }, simpanRahasia: function (k, v) { if (v === '__HAPUS__') delete S.props[k]; else S.props[k] = String(v); },
      statusRahasia: function () { var t = S.props.FONNTE_TOKEN || '', c = S.props.GOOGLE_CLIENT_ID || ''; return { FONNTE_TOKEN: { ada: !!t, samar: t ? t.slice(0, 4) + '••••••' + t.slice(-3) : '', label: 'Token Fonnte (WhatsApp)' }, GOOGLE_CLIENT_ID: { ada: !!c, samar: c, label: 'Google OAuth Client ID' } }; },
      simpanBerkas: function (o) { var id = 'demo-' + uuid().slice(0, 8); berkas[id] = { nama: o.nama, mime: o.mime, base64: o.base64 }; return { id: id, url: o.publik && o.mime && /^image/.test(o.mime) ? 'data:' + o.mime + ';base64,' + o.base64 : '#berkas-demo' }; },
      bacaBerkas: function (id) { if (berkas[id]) return Object.assign({}, berkas[id]); return { html: '<html><body style="font-family:sans-serif;padding:40px"><h2>Berkas contoh (mode demo)</h2><p>Di aplikasi sungguhan, berkas asli dari Google Drive diunduh di sini.</p></body></html>' }; },
      buangBerkas: function (id) { delete berkas[id]; }, pdfDariHtml: function () { return {}; },
      buatSlip: function (r) { return { id: 'demo-slip-' + r.id, terkirim: false }; },
      prosesAntrean: function (o) {
        o = o || {}; var n = 0, blast = {};
        db.tail('AntrianNotif').forEach(function (r) { if (r.status !== 'Antri') return; if (o.blastId && r.blast_id !== o.blastId) return; if (r.blast_id) { var b = db.get('BlastWA', r.blast_id); if (!b || b.status !== 'Berjalan') return; blast[r.blast_id] = blast[r.blast_id] || 0; if (blast[r.blast_id] >= Number(b.ukuran_batch)) return; blast[r.blast_id]++; } r.status = 'Terkirim'; r.dikirim = waktu().ts; r.respon = 'OK (demo)'; n++; });
        Object.keys(blast).forEach(function (id) { var b = db.get('BlastWA', id); b.terkirim = Number(b.terkirim || 0) + blast[id]; if (b.terkirim >= Number(b.total)) { b.status = 'Selesai'; b.selesai = waktu().ts; } });
        simpanNanti(); return { terkirim: n, demo: true };
      },
      waDevice: function () { return { nomor: '6281200000000', status: 'connect', paket: 'Demo', kuota: '∞', kedaluwarsa: '-' }; },
      waTes: function () { return { ok: true, respon: 'OK (demo — tidak benar-benar dikirim)' }; }, emailTes: function () { return { ok: true, sisaKuota: 100 }; },
      waValidate: function (nomor) { var o = {}; nomor.forEach(function (n, i) { o[n] = i % 5 !== 4; }); return o; },
      sisaKuotaEmail: function () { return 100; }, statusTrigger: function () { return ['pemicuMenit', 'pemicuHarian']; }, pasangTrigger: function () { }
    };
    var A = CC.aksi;
    A('auth.config', null, function () { return { googleClientId: '', loginEmail: true, nama: CC.set('NAMA_PERUSAHAAN'), logo: '', siap: true, versi: CC.VERSI + ' (demo)' }; }, { publik: true });
    A('rahasia.status', 'SA', function () { return CC.env.statusRahasia(); });
    A('rahasia.simpan', 'SA', function (ctx, p) { if (['FONNTE_TOKEN', 'GOOGLE_CLIENT_ID'].indexOf(p.kunci) < 0) CC.u.tolak('Kunci tidak diizinkan.'); CC.env.simpanRahasia(p.kunci, p.nilai); ctx.pesan = 'Tersimpan.'; return CC.env.statusRahasia(); });
    A('keamanan.darurat', 'SA', function (ctx) { ctx.pesan = 'Mode demo: kredensial darurat tidak diubah.'; return true; });
    A('keamanan.keluarSemua', 'SA HR MGR KRY', function (ctx) { CC.env.cabutSesi(ctx.u.email); ctx.pesan = 'Semua perangkat dikeluarkan.'; return true; });
    A('sistem.info', 'SA', function () { return { versi: CC.VERSI + ' (demo)', zona: 'Peramban', db: {}, folder: '', trigger: ['pemicuMenit', 'pemicuHarian'], kuotaEmail: 100 }; });
    A('sistem.bersihkanCache', 'SA HR', function (ctx) { ctx.pesan = 'Cache dibersihkan.'; return true; });
    A('sistem.cadangan', 'SA', function (ctx) { ctx.pesan = 'Mode demo: cadangan disimulasikan.'; return { folder: '', jumlah: 8 }; });
    A('mig.pindai', 'SA', function () { CC.u.tolak('Migrasi spreadsheet hanya tersedia saat terhubung ke Apps Script.'); });
    A('mig.jalankan', 'SA', function () { CC.u.tolak('Migrasi spreadsheet hanya tersedia saat terhubung ke Apps Script.'); });
    A('demo.reset', 'SA HR MGR KRY', function () { localStorage.removeItem(KUNCI); setTimeout(function () { location.reload(); }, 300); return true; });
  }
  function jalankan(req) {
    if (req.action === 'batch') return { ok: true, data: ((req.payload || {}).calls || []).slice(0, 10).map(function (c) { var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return CC.handle({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
    var sesudah = req.payload && req.payload._sesudah; if (sesudah) delete req.payload._sesudah;
    if (req.payload) delete req.payload._fresh;
    var res = CC.handle(req);
    if (res.ok && sesudah) { var tok = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = sesudah.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } }; return CC.handle({ action: c[0], token: tok, payload: c[1] || {} }); }); }
    return res;
  }
  window.DEMO = {
    siapkan: function () {
      CC.siapkan(); pasangEnv();
      var raw = null; try { raw = JSON.parse(localStorage.getItem(KUNCI) || 'null'); } catch (e) { }
      if (raw && raw.t && raw.t.Data_Karyawan && raw.t.Data_Karyawan.length) { S = raw; }
      else {
        S = { t: {}, props: {} };
        var ctx = { u: { email: 'sistem', role: 'SA', nama: 'Sistem', id_karyawan: '' } };
        CC.seedMaster(ctx, { nama: 'BrightWave Technologies' });
        CC.setSimpan(ctx, 'ALAMAT_PERUSAHAAN', 'Jl. Jend. Sudirman Kav. 52, Jakarta Selatan');
        CC.setSimpan(ctx, 'GPS_WAJIB', 'TIDAK'); CC.setSimpan(ctx, 'SELFIE_AKTIF', 'YA');
        CC.dataContoh(ctx, { domain: 'contoh.co.id', hashDemo: 'demo', saltDemo: 'demo' });
        simpan();
      }
      return Promise.resolve();
    },
    panggil: function (req) {
      var t0 = performance.now();
      return new Promise(function (ok) { setTimeout(function () { var res; try { res = jalankan(req); } catch (e) { res = { ok: false, error: { code: 'SERVER', message: e.message } }; console.error(e); } res = JSON.parse(JSON.stringify(res)); res.ms = Math.round(performance.now() - t0); res.v = CC.VERSI; ok(res); }, 80 + Math.random() * 60); });
    }
  };
})();
