/* =====================================================================
 * HR-Core · Kerangka aplikasi: shell (sidebar, header, notifikasi,
 * pencarian ⌘K, tambah cepat), login, portal karier publik, boot
 * (login 1 panggilan, F5 tanpa menunggu), PWA, polling adaptif.
 * ===================================================================== */
var Shell = {
  terpasang: false,
  pasang: function () {
    var b = Sesi.boot || {}, me = Sesi.me || {}, br = b.branding || {}, menu = b.menu || [];
    var bisaCuti = menu.some(function (m) { return m.id === 'cuti'; }) && me.id_karyawan;
    $('#app').innerHTML =
      '<div id="bilahMuat" class="bilah-muat"></div>' +
      '<aside id="sidebar" aria-label="Navigasi utama"><a class="logo" href="#/dashboard"><span class="tanda">' + (br.logo ? '<img src="' + e(br.logo) + '" alt="">' : ikon('hub', 'l').replace('class="ik', 'style="color:#fff" class="ik')) + '</span><span><b>HR-Core</b><small>' + e(br.nama || 'HR Suite') + '</small></span></a>' +
      '<nav class="menu" id="menuUtama">' + menu.map(function (m) { return '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikon(m.ikon) + '<span>' + e(m.label) + '</span>' + (m.id === 'cuti' ? '<span class="lencana" id="lencanaCuti" hidden></span>' : '') + '</a>'; }).join('') + '</nav>' +
      (bisaCuti ? '<div class="pintasan"><div class="baris"><span class="ikon-k">' + ikon('calendar-check', 's') + '</span><div><b>Pintasan Cepat</b><small>Kelola izin &amp; cuti</small></div></div><a class="btn kecil" href="#/cuti?ajukan=1">' + ikon('plus', 's') + ' Ajukan Cuti</a></div>' : '<div style="height:12px"></div>') +
      '<button class="profil-sb" id="profilSb">' + UI.avatar(me.nama, me.foto_url, 's') + '<span class="isi-penuh potong"><b class="potong" style="display:block">' + e(me.nama) + '</b><small>' + e(me.peranLabel || '') + '</small></span>' + ikon('chevron-down', 's') + '</button></aside>' +
      '<div id="utama"><div id="bannerOffline" class="offline" hidden>' + 'Koneksi terputus — data yang tampil mungkin belum terbaru.</div>' +
      '<header id="kepala"><button class="ikon-btn" id="tombolMenu" aria-label="Buka menu">' + ikon('menu') + '</button><div class="sapa" id="sapa"></div>' +
      '<div class="cari-global" id="cariGlobal" role="button" tabindex="0" aria-label="Pencarian global">' + ikon('search') + '<span>Cari karyawan, departemen, menu…</span><kbd>' + (/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl') + ' K</kbd></div>' +
      '<div class="aksi-kepala"><button class="tambah-cepat" id="tambahCepat" aria-label="Tambah cepat">' + ikon('plus') + '</button>' +
      '<button class="ikon-btn" id="tombolNotif" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik" id="titikNotif" hidden></span></button>' +
      '<a class="ikon-btn sembunyi-hp" href="#/cuti?tab=kalender" aria-label="Kalender cuti">' + ikon('calendar') + '</a>' +
      '<button class="ikon-btn sembunyi-hp" id="tombolUnduh" aria-label="Unduhan & pasang aplikasi">' + ikon('download') + '</button>' +
      (DEMO ? '<span class="lencana w-ungu sembunyi-hp" title="Data contoh tersimpan di browser ini">Mode demo</span>' : '') + '<div class="perusahaan"><span class="lg">' + (br.logo ? '<img src="' + e(br.logo) + '" alt="">' : ikon('building', 's')) + '</span><span class="potong">' + e(br.nama || 'Perusahaan') + '</span></div></div></header>' +
      '<main id="isi" tabindex="-1"></main></div><div id="toast" aria-live="polite"></div>';
    this.terpasang = true; Muat.el = $('#bilahMuat');
    $('#tombolMenu').onclick = function () { document.body.classList.toggle('laci-buka'); Shell.tirai(); };
    $('#cariGlobal').onclick = Palet.buka; $('#cariGlobal').onkeydown = function (x) { if (x.key === 'Enter') Palet.buka(); };
    $('#tombolNotif').onclick = Notif.panel; $('#tambahCepat').onclick = Shell.tambahCepat; $('#profilSb').onclick = Shell.menuPengguna; $('#tombolUnduh').onclick = Shell.menuUnduh;
    this.badge(b.badge || {});
  },
  tirai: function () { var t = $('#tiraiMenu'); if (document.body.classList.contains('laci-buka')) { if (!t) { t = document.createElement('div'); t.id = 'tiraiMenu'; t.className = 'tirai'; t.onclick = function () { document.body.classList.remove('laci-buka'); t.remove(); }; document.body.appendChild(t); } } else if (t) t.remove(); },
  tandaiMenu: function (id) { $$('#menuUtama a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.menu === id); }); var t = $('#tiraiMenu'); if (t) t.remove(); },
  judul: function (def, p) {
    var s = $('#sapa'); if (!s) return;
    if (p.id === 'dashboard') { var j = new Date().getHours(), w = j < 11 ? 'pagi' : j < 15 ? 'siang' : j < 18 ? 'sore' : 'malam'; s.innerHTML = '<h1>👋 Selamat ' + w + ', ' + e(String((Sesi.me || {}).nama || '').split(' ')[0]) + '!</h1><p>Berikut ringkasan aktivitas ' + (Sesi.peran() === 'KRY' ? 'Anda' : Sesi.peran() === 'MGR' ? 'tim Anda' : 'organisasi Anda') + ' hari ini.</p>'; }
    else s.innerHTML = '<h1 style="font-size:18px">' + e(def.judul || '') + '</h1>';
    document.title = (def.judul || 'Dashboard') + ' · HR-Core';
  },
  badge: function (b) {
    var t = $('#titikNotif'); if (t) { t.hidden = !b.notif; t.textContent = b.notif > 9 ? '9+' : b.notif; }
    var c = $('#lencanaCuti'); if (c) { c.hidden = !b.persetujuan; c.textContent = b.persetujuan; }
  },
  tambahCepat: function () {
    var r = Sesi.peran(), it = [];
    if (r === 'SA' || r === 'HR') it = [['#/karyawan?baru=1', 'user-plus', 'Tambah Karyawan'], ['#/rekrutmen?baru=lowongan', 'briefcase', 'Buat Lowongan'], ['#/cuti?ajukan=1', 'calendar-check', 'Ajukan Cuti/Izin/Lembur'], ['#/info?baru=pengumuman', 'megaphone', 'Buat Pengumuman'], ['#/payroll', 'wallet', 'Proses Payroll']];
    else if (r === 'MGR') it = [['#/absensi', 'fingerprint', 'Absen Sekarang'], ['#/cuti?ajukan=1', 'calendar-check', 'Ajukan Cuti/Izin/Lembur'], ['#/cuti?tab=persetujuan', 'check-circle', 'Persetujuan Tim'], ['#/kinerja?tab=feedback&baru=1', 'clipboard', 'Catatan 1-on-1']];
    else it = [['#/absensi', 'fingerprint', 'Absen Sekarang'], ['#/cuti?ajukan=1', 'calendar-check', 'Ajukan Cuti/Izin/Lembur'], ['#/training?tab=sertifikat&unggah=1', 'award', 'Unggah Sertifikat'], ['#/karyawan?ubah=1', 'edit', 'Ajukan Perubahan Data']];
    UI.menuTarik($('#tambahCepat'), it.map(function (x) { return '<a href="' + x[0] + '">' + ikon(x[1]) + e(x[2]) + '</a>'; }).join(''));
  },
  menuPengguna: function () {
    var me = Sesi.me || {}, m = UI.menuTarik($('#profilSb'), '<div style="padding:10px 12px"><b>' + e(me.nama) + '</b><div class="redup kecil">' + e(me.email) + '</div></div><hr class="pemisah" style="margin:4px 0">' + (me.id_karyawan ? '<a href="#/karyawan/' + e(me.id_karyawan) + '">' + ikon('user') + 'Profil Saya</a>' : '') + (!me.darurat ? '<button data-a="sandi">' + ikon('key') + 'Ganti Kata Sandi</button>' : '') + '<button data-a="semua">' + ikon('smartphone') + 'Keluar dari Semua Perangkat</button><button data-a="keluar" style="color:var(--merah)">' + ikon('log-out') + 'Keluar</button>');
    var r = $('#profilSb').getBoundingClientRect(); m.style.top = (r.top + window.scrollY - m.offsetHeight - 8) + 'px'; m.style.left = (r.left + 8) + 'px';
    m.addEventListener('click', function (x) {
      var a = x.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'keluar') Sesi.keluar();
      if (a.dataset.a === 'semua') UI.konfirmasi('Keluar dari semua perangkat?', 'Semua sesi aktif Anda (termasuk di HP) akan berakhir.').then(function (ok) { if (ok) API.panggil('keamanan.keluarSemua', {}).then(function () { Sesi.keluar(); }, UI.galat); });
      if (a.dataset.a === 'sandi') UI.modalForm({ judul: 'Ganti Kata Sandi', ukuran: 'sempit', bidang: [{ k: 'lama', label: 'Kata sandi saat ini', tipe: 'password', penuh: true, ac: 'current-password' }, { k: 'baru', label: 'Kata sandi baru', tipe: 'password', penuh: true, wajib: true, bantu: 'Minimal 8 karakter, berisi huruf dan angka.', ac: 'new-password' }], kirim: function (d) { return API.panggil('auth.gantiSandi', d); } });
    });
  },
  menuUnduh: function () {
    var it = (Install.siap ? '<button data-a="pasang">' + ikon('install') + 'Pasang Aplikasi di Perangkat Ini</button>' : '<button data-a="ios">' + ikon('smartphone') + 'Cara Pasang di HP</button>') +
      (Sesi.boot.menu.some(function (m) { return m.id === 'laporan'; }) ? '<a href="#/laporan">' + ikon('chart') + 'Unduh Laporan (Excel/PDF)</a>' : '') +
      (Sesi.me.id_karyawan ? '<a href="#/slip">' + ikon('wallet') + 'Slip Gaji Saya</a>' : '');
    var m = UI.menuTarik($('#tombolUnduh'), it);
    m.addEventListener('click', function (x) { var a = x.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'pasang') Install.pasang(); else Install.panduan(); });
  }
};

/* ---------------- Notifikasi dalam aplikasi + polling adaptif ---------------- */
var Notif = {
  terakhirAktif: Date.now(), timer: null,
  panel: function () {
    var m = UI.menuTarik($('#tombolNotif'), '<div style="padding:14px 16px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--garis)"><b>Notifikasi</b><button class="tautan" data-semua>Tandai semua dibaca</button></div><div id="daftarNotif"><div style="padding:16px">' + '<div class="rangka" style="height:44px"></div></div></div>', { kelas: 'panel-notif' });
    API.panggil('notif.inapp', {}, { diam: true }).then(function (d) {
      Shell.badge({ notif: d.belum, persetujuan: d.persetujuan });
      $('#daftarNotif', m).innerHTML = d.daftar.length ? d.daftar.map(function (n) { return '<a class="item ' + (n.dibaca ? '' : 'baru') + '" href="' + e(n.tautan || '#/dashboard') + '" data-id="' + e(n.id) + '"><b>' + e(n.judul) + '</b><span class="kecil">' + e(n.pesan) + '</span><br><small>' + F.relatif(n.waktu) + '</small></a>'; }).join('') : UI.kosong('Belum ada notifikasi', '', 'bell');
    }, UI.galat);
    m.addEventListener('click', function (x) {
      if (x.target.closest('[data-semua]')) { API.panggil('notif.baca', { semua: true }, { diam: true }).then(function () { Shell.badge({ notif: 0, persetujuan: (Sesi.boot.badge || {}).persetujuan }); }); return; }
      var it = x.target.closest('[data-id]'); if (it && it.classList.contains('baru')) API.panggil('notif.baca', { id: it.dataset.id }, { diam: true }).catch(function () { });
    });
  },
  cek: function () {
    if (!Sesi.token() || document.hidden) return;
    API.panggil('notif.inapp', {}, { diam: true }).then(function (d) { Sesi.boot.badge = { notif: d.belum, persetujuan: d.persetujuan }; Shell.badge(Sesi.boot.badge); }).catch(function () { });
  },
  mulai: function () {
    var self = this; clearTimeout(this.timer);
    ['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { self.terakhirAktif = Date.now(); }, { passive: true }); });
    var putar = function () { var idle = Date.now() - self.terakhirAktif > 120000; self.timer = setTimeout(function () { self.cek(); putar(); }, idle ? 180000 : 60000); };
    putar();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) self.cek(); });
  }
};

/* ---------------- Palet pencarian ⌘K ---------------- */
var Palet = {
  buka: function () {
    var m = UI.modal({ judul: 'Pencarian', ukuran: 'palet', kaki: false, isi: '<div class="cari"><span>' + ikon('search') + '</span><input class="isian" id="qPalet" placeholder="Cari karyawan, departemen, atau menu…" autocomplete="off"></div><div class="hasil" id="hasilPalet" style="margin-top:10px;max-height:56vh;overflow:auto"></div>' });
    var inp = $('#qPalet', m.el), hasil = $('#hasilPalet', m.el), sorot = 0;
    var gambar = function (q, srv) {
      var menu = (Sesi.boot.menu || []).filter(function (x) { return !q || x.label.toLowerCase().indexOf(q.toLowerCase()) > -1; }).map(function (x) { return ['#/' + x.id, x.ikon, x.label, 'Menu']; });
      var kar = ((srv || {}).karyawan || []).map(function (k) { return ['#/karyawan/' + k.id, 'user', k.nama, k.jabatan + ' · ' + k.departemen]; });
      var dep = ((srv || {}).departemen || []).map(function (d) { return ['#/karyawan?dept=' + encodeURIComponent(d.nama), 'building', d.nama, d.jumlah + ' karyawan']; });
      var semua = kar.concat(dep, menu);
      hasil.innerHTML = semua.length ? semua.map(function (x, i) { return '<a href="' + e(x[0]) + '" class="' + (i === sorot ? 'sorot' : '') + '" data-tutup>' + ikon(x[1]) + '<span class="isi-penuh"><b>' + e(x[2]) + '</b><small class="redup" style="display:block">' + e(x[3]) + '</small></span>' + ikon('arrow-right', 's') + '</a>'; }).join('') : UI.kosong('Tidak ditemukan', 'Coba kata kunci lain.', 'search');
    };
    var cariSrv = debounce(function (q) { if (q.length < 2) return; Q('cari.global', { q: q }).then(function (d) { if (inp.value.trim() === q) gambar(q, d); }).catch(function () { }); }, 250);
    inp.oninput = function () { sorot = 0; gambar(inp.value.trim()); cariSrv(inp.value.trim()); };
    inp.onkeydown = function (x) { var a = $$('a', hasil); if (x.key === 'ArrowDown') { sorot = Math.min(a.length - 1, sorot + 1); } else if (x.key === 'ArrowUp') { sorot = Math.max(0, sorot - 1); } else if (x.key === 'Enter' && a[sorot]) { location.hash = a[sorot].getAttribute('href'); m.tutup(); return; } else return; x.preventDefault(); a.forEach(function (y, i) { y.classList.toggle('sorot', i === sorot); }); };
    gambar(''); setTimeout(function () { inp.focus(); }, 30);
  }
};

/* ---------------- PWA: instal ---------------- */
var Install = {
  siap: false, ev: null,
  pasangDengar: function () {
    window.addEventListener('beforeinstallprompt', function (x) { x.preventDefault(); Install.ev = x; Install.siap = true; });
    window.addEventListener('appinstalled', function () { Install.siap = false; UI.toast('HR-Core terpasang di perangkat ini.', 'sukses'); });
  },
  pasang: function () { if (!this.ev) return this.panduan(); this.ev.prompt(); this.ev.userChoice.then(function () { Install.ev = null; Install.siap = false; }); },
  panduan: function () { UI.modal({ judul: 'Pasang HR-Core di HP', ukuran: 'sempit', isi: '<div class="tumpuk"><div><b>Android (Chrome)</b><p class="redup" style="margin:4px 0 0">Menu ⋮ → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</p></div><div><b>iPhone (Safari)</b><p class="redup" style="margin:4px 0 0">Tombol Bagikan ⬆ → <b>Tambahkan ke Layar Utama</b> → Tambah.</p></div><div class="catatan info">' + ikon('info', 's') + '<span>Setelah terpasang, HR-Core terbuka layar penuh seperti aplikasi biasa dan tetap masuk otomatis.</span></div></div>' }); }
};

/* ---------------- Aplikasi ---------------- */
var App = {
  mulai: function () {
    Install.pasangDengar(); Prefetch.pasang();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(function () { });
    document.addEventListener('keydown', function (x) { if ((x.ctrlKey || x.metaKey) && x.key.toLowerCase() === 'k' && Sesi.me) { x.preventDefault(); Palet.buka(); } });
    window.addEventListener('hashchange', function () { Router.tampilkan(); });
    window.addEventListener('online', function () { API.setPutus(false); }); window.addEventListener('offline', function () { API.setPutus(true); });
    var lanjut = function () {
      if (!DEMO && (!CFG.GAS_URL || /GANTI|XXXX/.test(CFG.GAS_URL))) return App.belumKonfigurasi();
      var p = Router.parse();
      if (p.id === 'karier') return App.portalKarier(p);
      if (Sesi.muat()) {
        var lama = Sesi.bootTersimpan();
        if (lama) {                                                 // F5 tanpa menunggu: gambar dari boot tersimpan, segarkan diam-diam
          Sesi.terapkanBoot(lama); Data.pulihkanSesi(); Shell.pasang(); Router.tampilkan(); Notif.mulai();
          API.panggil('auth.boot', {}, { diam: true }).then(function (b) { var ubahMenu = hashData(b.menu) !== hashData(lama.menu) || hashData(b.branding) !== hashData(lama.branding); Sesi.terapkanBoot(b); if (ubahMenu) { Shell.pasang(); Router.tampilkan({ diam: true }); } else Shell.badge(b.badge); }).catch(function () { });
        } else {
          $('#app').innerHTML = '<div style="display:grid;place-items:center;min-height:100vh"><div class="baris" style="color:var(--teks-2)">' + ikon('hub', 'l') + ' Memuat HR-Core…</div></div>';
          API.panggil('auth.boot', {}, { diam: true }).then(function (b) { Sesi.terapkanBoot(b); Shell.pasang(); Router.tampilkan(); Notif.mulai(); }, function (er) { if (er.code !== 'AUTH_REQUIRED') { UI.galat(er); } App.layarLogin(); });
        }
      } else App.layarLogin();
    };
    if (DEMO) App.muatDemo().then(lanjut); else lanjut();
  },
  muatDemo: function () {
    var daftar = ['00-umum', '10-sistem', '20-karyawan', '30-absensi', '40-cuti', '50-rekrutmen', '60-training', '70-kinerja', '80-payroll', '90-info', '95-laporan', '97-notif', '98-contoh', '99-tugas'].map(function (n) { return 'js/logika/' + n + '.js'; }).concat(['js/demo.js']);
    return daftar.reduce(function (p, src) { return p.then(function () { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src + '?v=' + (window.VERSI || '1'); s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); }); }, Promise.resolve()).then(function () { return window.DEMO.siapkan(); });
  },
  belumKonfigurasi: function () {
    $('#app').innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;padding:24px"><div class="kartu" style="max-width:520px"><div class="baris" style="margin-bottom:12px">' + ikon('settings', 'l') + '<h2>Konfigurasi belum lengkap</h2></div><p class="redup">Isi alamat server Apps Script (URL berakhiran <code>/exec</code>) di berkas <code>js/config.js</code>, lalu unggah ulang ke GitHub.</p><pre style="background:var(--isian);padding:12px;border-radius:8px;overflow:auto">window.APP_CONFIG = {\n  GAS_URL: \'https://script.google.com/macros/s/AKfycb…/exec\'\n};</pre><a class="btn dua" href="?demo=1">' + ikon('play', 's') + ' Coba mode demo dulu</a></div></div>';
  },
  layarLogin: function () {
    if (Router.parse().id === 'karier') return App.portalKarier(Router.parse());
    Shell.terpasang = false; document.title = 'Masuk · HR-Core';
    var darurat = location.hash === '#/darurat';
    $('#app').innerHTML = '<div class="login"><section class="kiri"><div class="logo" style="padding:0"><span class="tanda" style="width:48px;height:48px;border-radius:12px">' + ikon('building', 'l') + '</span><b style="font-size:24px">HR-Core</b></div><div><span class="pil"><span style="width:8px;height:8px;border-radius:50%;background:#7CD4DF"></span>Platform HRIS Enterprise</span><h1 id="namaPerusahaanLogin">Sistem Informasi SDM Terpadu untuk Mengelola Siklus Hidup Karyawan</h1><p>Kelola absensi, cuti, penggajian, rekrutmen, hingga evaluasi kinerja dalam satu ruang kerja yang terstruktur.</p></div>' +
      '<div class="baris antara" style="align-items:flex-end;position:relative"><small style="color:#8fa6b5">© ' + new Date().getFullYear() + ' HR-Core &nbsp;•&nbsp; Keamanan SSO Terenkripsi</small><div class="mozaik"><i></i><i class="b"></i><i></i><i class="b"></i><i class="t">' + ikon('hub', 'xl').replace('class="ik', 'style="color:#fff" class="ik') + '</i><i></i><i></i><i></i><i class="b"></i></div></div></section>' +
      '<section class="kanan"><form class="kotak" id="formLogin" novalidate><div><h2>' + (darurat ? 'Akses Darurat' : 'Masuk ke HR-Core') + '</h2><p class="redup" style="margin:6px 0 0">' + (darurat ? 'Hanya untuk pemulihan oleh pemilik aplikasi.' : 'Gunakan akun perusahaan Anda yang terdaftar') + '</p></div>' +
      (darurat ? UI.bidang({ k: 'username', label: 'Nama pengguna', ac: 'username' }) + UI.bidang({ k: 'sandi', label: 'Kata sandi', tipe: 'password', ac: 'current-password' }) + '<button class="btn penuh" type="submit">Masuk</button><a class="tautan c" href="#/">Kembali ke login biasa</a>'
        : '<div class="medan"><label for="f_email">Email Perusahaan</label><input class="isian" id="f_email" name="email" type="email" placeholder="nama@perusahaan.co.id" autocomplete="username" required style="height:48px"></div><div class="medan" id="medanSandi" hidden><label for="f_sandi">Kata Sandi</label><input class="isian" id="f_sandi" name="sandi" type="password" autocomplete="current-password" style="height:48px"></div>' +
        '<button class="btn penuh" type="submit" style="height:50px" id="btnEmail">Lanjutkan dengan Email ' + ikon('arrow-right', 's') + '</button><div class="atau">atau</div><button class="btn btn-google penuh" type="button" id="btnGoogle" style="height:50px">' + ikonGoogle + ' Masuk dengan Google</button><div id="gsiWadah" hidden style="display:flex;justify-content:center"></div>' +
        (DEMO ? '<div class="catatan info" style="display:block">' + '<b>Mode demo</b> — masuk cepat sebagai:<div class="baris wrap" style="margin-top:8px"><button type="button" class="chip" data-demo="olivia.rahmawati">HR Admin (Superadmin)</button><button type="button" class="chip" data-demo="budi.santoso">Manager</button><button type="button" class="chip" data-demo="andi.wijaya">Karyawan</button></div></div>' : '') +
        '<p class="redup c kecil" style="margin:0">Hubungi HR Admin jika akun Anda belum terdaftar · <a href="#/karier">Lihat lowongan karier</a></p>') + '</form></section></div><div id="toast" aria-live="polite"></div>';
    API.hangatkan('login');
    var form = $('#formLogin');
    form.onsubmit = function (x) {
      x.preventDefault();
      if (darurat) return App.masuk({ metode: 'darurat', username: form.username.value.trim(), sandi: form.sandi.value });
      var ms = $('#medanSandi');
      if (ms.hidden) { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.value.trim())) { UI.tandaiSalah(form, { fields: { email: 'Masukkan email yang valid.' } }); return; } ms.hidden = false; $('#btnEmail').innerHTML = 'Masuk ' + ikon('arrow-right', 's'); form.sandi.focus(); return; }
      App.masuk({ metode: 'email', email: form.email.value.trim(), sandi: form.sandi.value });
    };
    $$('[data-demo]', form).forEach(function (b) { b.onclick = function () { App.masuk({ metode: 'email', email: b.dataset.demo + '@contoh.co.id', sandi: 'demo' }); }; });
    var gb = $('#btnGoogle');
    if (gb) gb.onclick = function () {
      if (DEMO) return UI.toast('Login Google tidak tersedia di mode demo. Gunakan pilihan masuk cepat.', 'galat');
      gb.classList.add('sibuk');
      API.panggil('auth.config', {}, { diam: true }).then(function (cfg) {
        gb.classList.remove('sibuk');
        if (!cfg.googleClientId) return UI.toast('Login Google belum diaktifkan admin. Gunakan email & kata sandi.', 'galat');
        App.muatGIS().then(function () {
          google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: function (r) { App.masuk({ metode: 'google', idToken: r.credential }); }, ux_mode: 'popup' });
          gb.hidden = true; var w = $('#gsiWadah'); w.hidden = false; google.accounts.id.renderButton(w, { theme: 'outline', size: 'large', width: Math.min(440, w.offsetWidth || 320), text: 'signin_with', locale: 'id' }); google.accounts.id.prompt();
        }, UI.galat);
      }, function (er) { gb.classList.remove('sibuk'); UI.galat(er); });
    };
  },
  muatGIS: function () { return new Promise(function (ok, gagal) { if (window.google && google.accounts) return ok(); var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat layanan Google.')); }; document.head.appendChild(s); }); },
  masuk: function (data) {
    var btn = $('#formLogin button[type=submit]'); if (btn) { btn.classList.add('sibuk'); btn.dataset.l = btn.innerHTML; btn.innerHTML = 'Memeriksa…'; }
    Data.hapusSemua();
    var muat = Halaman.dashboard.muat({}, []);
    API.panggil('auth.login', data, { lengkap: true, senyap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      var lanjut = function (b) { Sesi.terapkanBoot(b); Shell.pasang(); if (location.hash === '#/darurat' || !location.hash || location.hash === '#/') location.hash = '#/dashboard'; Router.tampilkan(); Notif.mulai(); };
      if (boot && boot.ok) lanjut(boot.data); else API.panggil('auth.boot', {}).then(lanjut);
    }, function (er) { if (btn) { btn.classList.remove('sibuk'); btn.innerHTML = btn.dataset.l; } UI.tandaiSalah($('#formLogin'), er); UI.galat(er); });
  },

  /* ---------------- Portal karier publik ---------------- */
  portalKarier: function (p) {
    Shell.terpasang = false; document.title = 'Karier · HR-Core';
    var app = $('#app'), status = p.prm[0] === 'status';
    app.innerHTML = '<div class="karier"><header class="karier-kepala"><div class="dalam"><nav><a href="#/karier" class="logo" style="padding:0;margin:0"><span class="tanda">' + ikon('hub').replace('class="ik', 'style="color:#fff" class="ik') + '</span><span><b>HR-Core</b><small id="kNama"></small></span></a><div><a href="#/karier" class="sembunyi-hp">Lowongan Kerja</a><a href="#/karier/status" style="color:#7CD4DF">' + ikon('file-text', 's') + ' Cek Status Lamaran</a></div></nav></div></header>' +
      '<section class="karier-hero"><div class="dalam"><span class="pil" style="display:inline-flex;gap:8px;align-items:center;background:rgba(255,255,255,.08);border-radius:99px;padding:6px 14px;font-size:13px;font-weight:600"><span style="width:8px;height:8px;border-radius:50%;background:#8CC63F"></span><span id="kPil">Karier</span></span><h1>Bergabunglah Bersama Tim Kami</h1><p id="kSub">Temukan posisi yang sesuai dengan keahlian dan minat Anda.</p>' +
      '<div class="karier-cari"><div class="cari"><span>' + ikon('search') + '</span><input class="isian" id="kCari" placeholder="Cari posisi atau kata kunci…" style="border:0;background:var(--isian)"></div><select class="isian" id="kDept" style="border:0;background:var(--isian)"><option value="">Semua Departemen</option></select><button class="btn" id="kTombol" style="flex:0 0 auto">Cari Lowongan</button></div></div></section>' +
      '<main class="dalam" style="padding-top:40px;padding-bottom:40px"><div id="kIsi">' + UI.rangka('tabel').replace('isi-hal', '') + '</div>' +
      '<div class="kartu" id="kStatus" style="margin-top:32px"><div class="g2" style="align-items:center"><div><div class="baris" style="color:var(--teal);font-weight:700;font-size:13px">' + ikon('fingerprint', 's') + ' Pelacakan Lamaran</div><h3 style="font-size:22px;margin:8px 0 4px">Sudah Melamar?</h3><p class="redup" style="margin:0">Masukkan email dan kode pelacakan untuk melihat status proses rekrutmen terkini.</p></div><form id="formStatus" class="baris wrap" style="align-items:flex-end"><div class="medan isi-penuh" style="min-width:180px"><label>Email</label><input class="isian" name="email" type="email" placeholder="nama@email.com" required></div><div class="medan isi-penuh" style="min-width:160px"><label>Kode Pelacakan</label><input class="isian" name="kode" placeholder="Contoh: HR-26ABC123" required></div><button class="btn dua" style="border-color:var(--teal);color:var(--teal)">Cek Status</button></form></div><div id="hasilStatus"></div></div></main>' +
      '<footer style="background:#fff;border-top:1px solid var(--garis)"><div class="dalam baris antara wrap" style="padding:20px 24px;color:var(--teks-2);font-size:13px"><span>© ' + new Date().getFullYear() + ' <span id="kNama2"></span>. Didukung oleh <b>HR-Core</b>.</span><span class="baris"><a href="#/karier">Lowongan Kerja</a><a href="#/karier/status">Cek Status Lamaran</a><a href="#/">Masuk Karyawan</a></span></div></footer></div><div id="toast"></div>';
    if (status) setTimeout(function () { $('#kStatus').scrollIntoView({ behavior: 'smooth' }); }, 50);
    $('#formStatus').onsubmit = function (x) {
      x.preventDefault(); var f = x.target, d = { email: f.email.value.trim(), kode: f.kode.value.trim() };
      API.panggil('karir.status', d).then(function (r) {
        $('#hasilStatus').innerHTML = '<hr class="pemisah"><div class="baris antara wrap"><div><b style="font-size:16px">' + e(r.nama) + '</b><div class="redup">' + e(r.posisi) + ' · melamar ' + F.tgl(r.tgl_lamar) + '</div></div>' + UI.status(r.status) + '</div><div class="langkah" style="margin-top:16px">' + r.tahap.map(function (t, i) { return (i ? '<div class="garis ' + (t.capai ? 'selesai' : '') + '"></div>' : '') + '<div class="l ' + (t.aktif ? 'aktif' : t.capai ? 'selesai' : '') + '"><span class="no">' + (t.capai && !t.aktif ? ikon('check', 's') : i + 1) + '</span><b>' + e(t.nama) + '</b></div>'; }).join('') + '</div>';
      }, UI.galat);
    };
    var data;
    API.panggil('karir.info', {}, { diam: true }).then(function (d) {
      data = d; $('#kNama').textContent = d.nama; $('#kNama2').textContent = d.nama; $('#kPil').textContent = 'Karier di ' + d.nama; $('#kSub').textContent = 'Temukan posisi yang sesuai dengan keahlian dan minat Anda di ' + d.nama + '.';
      if (!d.aktif) { $('#kIsi').innerHTML = '<div class="kartu">' + UI.kosong('Portal karier sedang ditutup', 'Silakan kunjungi kembali nanti.', 'briefcase') + '</div>'; return; }
      var dep = {}; d.lowongan.forEach(function (l) { dep[l.departemen] = 1; });
      $('#kDept').innerHTML += Object.keys(dep).sort().map(function (x) { return '<option>' + e(x) + '</option>'; }).join('');
      gambar();
    }, function (er) { $('#kIsi').innerHTML = '<div class="kartu">' + UI.kosong('Tidak dapat memuat lowongan', er.message, 'alert') + '</div>'; });
    var warna = ['teal', 'ungu', 'hijau', 'biru', 'oranye', 'kuning'];
    var gambar = function () {
      var q = $('#kCari').value.trim().toLowerCase(), dp = $('#kDept').value;
      var ls = data.lowongan.filter(function (l) { return (!dp || l.departemen === dp) && (!q || (l.judul + ' ' + l.departemen + ' ' + l.lokasi).toLowerCase().indexOf(q) > -1); });
      $('#kIsi').innerHTML = '<div class="baris antara" style="margin-bottom:20px"><div><h2 style="font-size:26px">Posisi Terbuka</h2><p class="redup" style="margin:4px 0 0">Jelajahi peluang karier terbaru dan jadilah bagian dari inovasi kami.</p></div><span class="lencana w-teal">' + ikon('briefcase', 's') + ' ' + ls.length + ' Lowongan Aktif</span></div>' +
        (ls.length ? '<div class="g3">' + ls.map(function (l, i) { return '<div class="kartu lowongan-k"><div class="baris antara"><span class="lencana w-' + warna[i % warna.length] + '">' + e(l.departemen) + '</span><small class="redup">' + e(l.tipe || 'Full-time') + '</small></div><h3 style="font-size:18px">' + e(l.judul) + '</h3><div class="redup kecil tumpuk" style="gap:6px"><span class="baris">' + ikon('map-pin', 's') + e(l.lokasi || '-') + '</span><span class="baris">' + ikon('calendar', 's') + 'Batas Lamaran: ' + F.tgl(l.tgl_tutup) + '</span></div><hr class="pemisah" style="margin:4px 0"><button class="btn penuh" data-lamar="' + e(l.id) + '">Lamar Sekarang ' + ikon('arrow-right', 's') + '</button></div>'; }).join('') + '</div>' : '<div class="kartu">' + UI.kosong('Belum ada lowongan yang cocok', 'Coba kata kunci lain.', 'search') + '</div>');
    };
    $('#kTombol').onclick = function () { gambar(); }; $('#kCari').oninput = debounce(function () { if (data) gambar(); }, 200); $('#kDept').onchange = function () { if (data) gambar(); };
    app.addEventListener('click', function (x) { var b = x.target.closest('[data-lamar]'); if (b) App.formLamar(data.lowongan.filter(function (l) { return l.id === b.dataset.lamar; })[0]); });
  },
  formLamar: function (l) {
    UI.modalForm({ judul: 'Lamar: ' + l.judul, sub: l.departemen + ' · ' + (l.lokasi || ''), ukuran: 'lebar', tombol: 'Kirim Lamaran',
      atas: '<details style="margin-bottom:14px"><summary class="tautan">Lihat deskripsi & kualifikasi</summary><p style="white-space:pre-wrap">' + e(l.deskripsi || '') + '</p><p style="white-space:pre-wrap">' + e(l.kualifikasi || '') + '</p></details>',
      bidang: [{ k: 'nama', label: 'Nama lengkap', wajib: true }, { k: 'email', label: 'Email', tipe: 'email', wajib: true }, { k: 'no_hp', label: 'Nomor HP/WhatsApp', tipe: 'tel', wajib: true, ph: '08…' }, { k: 'pendidikan', label: 'Pendidikan terakhir', wajib: true, ph: 'S1 Teknik Informatika' }, { k: 'pengalaman', label: 'Pengalaman kerja', tipe: 'textarea', penuh: true, ph: 'Ringkas posisi & lama bekerja' }, { k: 'domisili', label: 'Domisili' }, { k: 'cv', label: 'CV (PDF, maks 5 MB)', tipe: 'file', accept: '.pdf', bantu: 'Wajib PDF', wajib: true }, { k: 'website', label: '', tipe: 'hidden' }, { k: 'setuju_data', tipe: 'switch', penuh: true, teks: 'Saya menyetujui data saya diproses untuk rekrutmen sesuai UU Pelindungan Data Pribadi (disimpan maks. 12 bulan bila tidak lolos).' }],
      kirim: function (d) {
        var cv = d._berkas.cv; if (!cv) return Promise.reject(new ApiError('VALIDATION', 'Unggah CV terlebih dahulu.', { cv: 'Wajib.' }));
        var p = Object.assign({}, d, { id_lowongan: l.id, cv: cv.base64, mime: cv.mime }); delete p._berkas;
        return API.panggil('karir.lamar', p).then(function (r) { UI.modal({ judul: 'Lamaran terkirim 🎉', ukuran: 'sempit', isi: '<p>Terima kasih telah melamar <b>' + e(r.posisi) + '</b>.</p><div class="catatan sukses" style="display:block">Kode pelacakan Anda:<div style="font-size:22px;font-weight:800;letter-spacing:.04em;margin-top:6px">' + e(r.kode) + '</div></div><p class="redup kecil">Simpan kode ini untuk mengecek status lamaran di halaman Cek Status.</p>' }); });
      } });
  }
};
document.addEventListener('DOMContentLoaded', App.mulai);
