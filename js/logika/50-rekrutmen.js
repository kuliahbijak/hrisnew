/* =====================================================================
 * HR-Core · Logika Rekrutmen & Onboarding: lowongan, papan pelamar
 * (kanban), penilaian wawancara, email/WA tahap, "Jadikan Karyawan",
 * checklist onboarding, portal karier publik (lamar & cek status)
 * dengan perlindungan spam, retensi data pelamar (UU PDP).
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['50-rekrutmen', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  var TAHAP = CC.TAHAP_REK = ['Administrasi', 'Tes', 'Wawancara', 'Offering', 'Diterima'];
  CC.ITEM_ONBOARDING = [['Akun email & akses sistem', 'IT'], ['Perangkat kerja & fasilitas', 'GA'], ['Penandatanganan kontrak kerja', 'HR'], ['Pendaftaran BPJS', 'HR'], ['Orientasi perusahaan', 'HR'], ['Pengenalan tim & mentor', 'Atasan']];

  function lowonganBoleh(ctx, l) { if (CC.isHR(ctx)) return true; var me = D.get('Data_Karyawan', ctx.u.id_karyawan) || {}; return !l.departemen || l.departemen === me.departemen; }
  function ringkasPelamar(x) { return U.pilih(x, ['id', 'id_lowongan', 'nama', 'email', 'no_hp', 'pendidikan', 'domisili', 'status_tahap', 'tahap_maks', 'skor', 'tgl_lamar', 'kode_pelacakan', 'id_karyawan', 'updated_at']); }

  /* ---------------- LOWONGAN ---------------- */
  aksi('rek.lowongan', 'SA HR MGR', function (ctx) {
    var pel = U.kelompok(D.all('Pelamar'), 'id_lowongan');
    return U.urut(D.all('Lowongan').filter(function (l) { return lowonganBoleh(ctx, l); }), function (l) { return l.tgl_buka || ''; }, true).map(function (l) {
      var o = {}; Object.keys(l).forEach(function (k) { o[k] = l[k]; });
      var pp = pel[l.id] || []; o.pelamar = pp.length; o.perTahap = U.hitung(pp, 'status_tahap'); return o;
    });
  });
  aksi('rek.lowonganSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'judul', 'divisi', 'departemen', 'jabatan', 'lokasi', 'tipe', 'jumlah_kebutuhan', 'deskripsi', 'kualifikasi', 'tgl_buka', 'tgl_tutup', 'status'], 5000);
    U.wajib(d, ['judul:Judul', 'departemen:Departemen', 'tgl_buka:Tanggal buka', 'tgl_tutup:Tanggal tutup']);
    if (!U.tglValid(d.tgl_buka) || !U.tglValid(d.tgl_tutup)) U.tolak('Format tanggal tidak valid.');
    if (d.tgl_tutup < d.tgl_buka) U.tolak('Tanggal tutup tidak boleh sebelum tanggal buka.', { tgl_tutup: 'Sebelum tanggal buka.' });
    d.jumlah_kebutuhan = U.num(d.jumlah_kebutuhan, 1) || 1; d.status = d.status || 'Buka'; d.tipe = d.tipe || 'Full-time';
    if (['Draft', 'Buka', 'Tutup'].indexOf(d.status) < 0) U.tolak('Status lowongan tidak valid.');
    var r = d.id && D.get('Lowongan', d.id) ? D.update(ctx, 'Lowongan', d.id, d) : D.insert(ctx, 'Lowongan', d);
    CC.audit(ctx, d.id ? 'UBAH_LOWONGAN' : 'BUAT_LOWONGAN', 'Rekrutmen', r.id, '', { judul: r.judul, status: r.status });
    ctx.pesan = 'Lowongan tersimpan.'; return r;
  }, { tulis: true });

  /* ---------------- PELAMAR (kanban/tabel) ---------------- */
  aksi('rek.pelamar', 'SA HR MGR', function (ctx, p) {
    var low = U.peta(D.all('Lowongan').filter(function (l) { return lowonganBoleh(ctx, l); }));
    return D.all('Pelamar').filter(function (x) { return low[x.id_lowongan] && (!p.id_lowongan || x.id_lowongan === p.id_lowongan); })
      .map(function (x) { var o = ringkasPelamar(x); o.lowongan = low[x.id_lowongan].judul; o.departemen = low[x.id_lowongan].departemen; return o; });
  });
  aksi('rek.pelamarDetail', 'SA HR MGR', function (ctx, p) {
    var x = D.get('Pelamar', p.id); if (!x) U.tolak('Pelamar tidak ditemukan.');
    var l = D.get('Lowongan', x.id_lowongan) || {}; if (!lowonganBoleh(ctx, l)) throw U.galat('FORBIDDEN', 'Di luar wewenang Anda.');
    var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); delete o.cv_id;
    o.lowongan = U.pilih(l, ['id', 'judul', 'departemen', 'divisi', 'jabatan', 'lokasi']);
    o.tahap = U.urut(D.all('Tahap_Seleksi').filter(function (t) { return t.id_pelamar === x.id; }), function (t) { return t.tanggal || t.created_at; }, true);
    return o;
  });
  aksi('rek.cvUnduh', 'SA HR MGR', function (ctx, p) {
    var x = D.get('Pelamar', p.id); if (!x || !x.cv_id) U.tolak('CV tidak tersedia.');
    var f = CC.env.bacaBerkas(x.cv_id); f.nama = 'CV_' + String(x.nama).replace(/\s+/g, '_') + '.pdf'; return f;
  });
  aksi('rek.pindah', 'SA HR', function (ctx, p) {
    var x = D.get('Pelamar', p.id); if (!x) U.tolak('Pelamar tidak ditemukan.');
    var ke = p.tahap; if (TAHAP.indexOf(ke) < 0 && ke !== 'Ditolak') U.tolak('Tahap tidak dikenal.');
    if (x.status_tahap === 'Diterima' && x.id_karyawan) U.tolak('Pelamar sudah menjadi karyawan.');
    if (ke === x.status_tahap) return ringkasPelamar(x);
    var idx = TAHAP.indexOf(ke), patch = { status_tahap: ke };
    if (idx > -1) patch.tahap_maks = Math.max(U.num(x.tahap_maks), idx);
    D.update(ctx, 'Pelamar', x.id, patch);
    D.insert(ctx, 'Tahap_Seleksi', { id_pelamar: x.id, tahap: ke === 'Ditolak' ? x.status_tahap : ke, skor: '', catatan: U.str(p.catatan, 1000), id_penilai: ctx.u.email, tanggal: CC.env.waktu().tgl, hasil: ke === 'Ditolak' ? 'Tidak Lolos' : 'Lanjut ke ' + ke });
    var l = D.get('Lowongan', x.id_lowongan) || {};
    if (p.kirimNotif !== false) CC.notif(ke === 'Ditolak' ? 'LAMARAN_DITOLAK' : 'LAMARAN_TAHAP', { nama: x.nama, hp: x.no_hp, email: x.email }, { posisi: l.judul, tahap: ke, kode: x.kode_pelacakan }, x.id);
    CC.audit(ctx, 'PINDAH_TAHAP', 'Rekrutmen', x.id, { tahap: x.status_tahap }, { tahap: ke });
    ctx.pesan = x.nama + ' → ' + ke + '.';
    return ringkasPelamar(D.get('Pelamar', x.id));
  }, { tulis: true });
  aksi('rek.nilai', 'SA HR MGR', function (ctx, p) {
    var x = D.get('Pelamar', p.id_pelamar); if (!x) U.tolak('Pelamar tidak ditemukan.');
    var l = D.get('Lowongan', x.id_lowongan) || {}; if (!lowonganBoleh(ctx, l)) throw U.galat('FORBIDDEN', 'Di luar wewenang Anda.');
    var skor = U.num(p.skor, -1); if (skor < 0 || skor > 100) U.tolak('Skor 0–100.', { skor: 'Isi 0–100.' });
    U.wajib(p, ['catatan:Catatan penilaian']);
    D.insert(ctx, 'Tahap_Seleksi', { id_pelamar: x.id, tahap: p.tahap || x.status_tahap, skor: skor, catatan: U.str(p.catatan, 2000), id_penilai: ctx.u.email, tanggal: CC.env.waktu().tgl, hasil: U.str(p.hasil, 40) || 'Dinilai' });
    var sk = D.all('Tahap_Seleksi').filter(function (t) { return t.id_pelamar === x.id && t.skor !== ''; }).map(function (t) { return U.num(t.skor); });
    D.update(ctx, 'Pelamar', x.id, { skor: Math.round(sk.reduce(function (a, b) { return a + b; }, 0) / sk.length) });
    ctx.pesan = 'Penilaian tersimpan.'; return true;
  }, { tulis: true });

  /* ---------------- JADIKAN KARYAWAN + ONBOARDING (FR-REC-07/08) ---------------- */
  CC.buatChecklist = function (ctx, idk) {
    var ada = D.all('Checklist_Onboarding').some(function (c) { return c.id_karyawan === idk; }); if (ada) return;
    D.insertBanyak(ctx, 'Checklist_Onboarding', CC.ITEM_ONBOARDING.map(function (it) { return { id_karyawan: idk, item: it[0], pic: it[1], status: 'Belum', tgl_selesai: '' }; }));
  };
  aksi('rek.jadikanKaryawan', 'SA HR', function (ctx, p) {
    var x = D.get('Pelamar', p.id_pelamar); if (!x) U.tolak('Pelamar tidak ditemukan.');
    if (x.id_karyawan) U.tolak('Pelamar ini sudah dikonversi menjadi karyawan.');
    if (['Offering', 'Diterima'].indexOf(x.status_tahap) < 0) U.tolak('Hanya pelamar di tahap Offering/Diterima yang dapat dijadikan karyawan.');
    var l = D.get('Lowongan', x.id_lowongan) || {};
    var data = { nama: x.nama, email: x.email, no_hp: x.no_hp, alamat: x.domisili, departemen: p.departemen || l.departemen, divisi: p.divisi || l.divisi, jabatan: p.jabatan || l.jabatan || l.judul, level: p.level || '', id_atasan: p.id_atasan || '', status_kepegawaian: p.status_kepegawaian || 'Probation', tgl_masuk: p.tgl_masuk, tgl_kontrak_berakhir: p.tgl_kontrak_berakhir || '', jenis_kelamin: p.jenis_kelamin || '' };
    var k = CC.simpanKaryawan(ctx, data);
    D.update(ctx, 'Pelamar', x.id, { status_tahap: 'Diterima', tahap_maks: 4, id_karyawan: k.id });
    D.insert(ctx, 'Tahap_Seleksi', { id_pelamar: x.id, tahap: 'Diterima', skor: '', catatan: 'Dikonversi menjadi karyawan ' + k.nip, id_penilai: ctx.u.email, tanggal: CC.env.waktu().tgl, hasil: 'Diterima' });
    CC.buatChecklist(ctx, k.id);
    var terima = D.all('Pelamar').filter(function (y) { return y.id_lowongan === l.id && y.status_tahap === 'Diterima'; }).length;
    if (l.id && terima >= U.num(l.jumlah_kebutuhan, 1) && l.status === 'Buka') D.update(ctx, 'Lowongan', l.id, { status: 'Tutup' });
    CC.notif('LAMARAN_DITERIMA', { nama: x.nama, hp: x.no_hp, email: x.email }, { posisi: l.judul, tgl_masuk: U.tglIndo(data.tgl_masuk) }, x.id);
    CC.audit(ctx, 'JADIKAN_KARYAWAN', 'Rekrutmen', x.id, '', { id_karyawan: k.id, nip: k.nip });
    ctx.pesan = x.nama + ' kini karyawan (NIP ' + k.nip + '). Checklist onboarding dibuat.';
    return { id_karyawan: k.id, nip: k.nip };
  }, { tulis: true });
  aksi('rek.onboarding', 'SA HR MGR', function (ctx) {
    var l = CC.lingkup(ctx), pk = CC.petaKary();
    var g = U.kelompok(D.all('Checklist_Onboarding').filter(function (c) { return !l || l[c.id_karyawan]; }), 'id_karyawan');
    return Object.keys(g).map(function (idk) { var k = pk[idk] || {}, it = g[idk]; return { id_karyawan: idk, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, tgl_masuk: k.tgl_masuk, selesai: it.filter(function (c) { return c.status === 'Selesai'; }).length, total: it.length, item: it }; })
      .sort(function (a, b) { return (a.selesai === a.total) - (b.selesai === b.total) || String(b.tgl_masuk).localeCompare(String(a.tgl_masuk)); });
  });
  aksi('rek.onboardingUbah', 'SA HR MGR', function (ctx, p) {
    var c = D.get('Checklist_Onboarding', p.id); if (!c) U.tolak('Item tidak ditemukan.');
    if (!CC.isHR(ctx) && !CC.adalahAtasan(ctx, c.id_karyawan)) throw U.galat('FORBIDDEN', 'Hanya HR atau atasan langsung.');
    var st = p.status === 'Selesai' ? 'Selesai' : 'Belum';
    D.update(ctx, 'Checklist_Onboarding', c.id, { status: st, tgl_selesai: st === 'Selesai' ? CC.env.waktu().tgl : '' });
    return true;
  }, { tulis: true });
  aksi('rek.onboardingTambah', 'SA HR', function (ctx, p) {
    U.wajib(p, ['id_karyawan:Karyawan', 'item:Item']);
    ctx.pesan = 'Item ditambahkan.';
    return D.insert(ctx, 'Checklist_Onboarding', { id_karyawan: p.id_karyawan, item: U.str(p.item, 200), pic: U.str(p.pic, 60) || 'HR', status: 'Belum', tgl_selesai: '' });
  }, { tulis: true });

  /* ---------------- PORTAL KARIER PUBLIK ---------------- */
  function lowonganAktif() { var h = CC.env.waktu().tgl; return D.all('Lowongan').filter(function (l) { return l.status === 'Buka' && (!l.tgl_tutup || l.tgl_tutup >= h) && (!l.tgl_buka || l.tgl_buka <= h); }); }
  aksi('karir.info', null, function () {
    if (!U.ya(CC.set('PORTAL_KARIER_AKTIF'))) return { aktif: false, nama: CC.set('NAMA_PERUSAHAAN'), logo: CC.set('LOGO_URL') };
    return { aktif: true, nama: CC.set('NAMA_PERUSAHAAN'), logo: CC.set('LOGO_URL'), lowongan: lowonganAktif().map(function (l) { return U.pilih(l, ['id', 'judul', 'divisi', 'departemen', 'jabatan', 'lokasi', 'tipe', 'deskripsi', 'kualifikasi', 'tgl_tutup', 'jumlah_kebutuhan']); }) };
  }, { publik: true });
  aksi('karir.lamar', null, function (ctx, p) {
    if (!U.ya(CC.set('PORTAL_KARIER_AKTIF'))) U.tolak('Portal karier sedang ditutup.');
    if (p.website) throw U.galat('VALIDATION', 'Lamaran ditolak.');                       // honeypot anti-bot
    var d = U.bersih(p, ['id_lowongan', 'nama', 'email', 'no_hp', 'pendidikan', 'pengalaman', 'domisili'], 2000);
    d.email = U.email(d.email); d.no_hp = U.hp08(d.no_hp);
    U.wajib(d, ['id_lowongan:Lowongan', 'nama:Nama lengkap', 'email:Email', 'no_hp:Nomor HP', 'pendidikan:Pendidikan terakhir']);
    var f = {};
    if (!U.emailValid(d.email)) f.email = 'Format email tidak valid.';
    if (!U.hpValid(d.no_hp)) f.no_hp = 'Nomor HP diawali 08 (10–14 digit).';
    if (!U.ya(p.setuju_data)) f.setuju_data = 'Persetujuan pemrosesan data wajib dicentang.';
    if (Object.keys(f).length) throw U.galat('VALIDATION', 'Periksa kembali isian Anda.', f);
    var l = lowonganAktif().filter(function (x) { return x.id === d.id_lowongan; })[0]; if (!l) U.tolak('Lowongan sudah ditutup.');
    if (CC.env.hitung('lamar_' + d.email, 0) >= 3) U.tolak('Terlalu banyak kiriman dari email ini. Coba lagi besok.');
    var maks = U.num(CC.set('LAMARAN_MAKS_PER_EMAIL'), 3), batas = U.tambahHari(CC.env.waktu().tgl, -30);
    var milik = D.all('Pelamar').filter(function (x) { return U.email(x.email) === d.email; });
    if (milik.some(function (x) { return x.id_lowongan === d.id_lowongan; })) U.tolak('Anda sudah melamar posisi ini. Cek status dengan kode pelacakan Anda.');
    if (milik.filter(function (x) { return x.tgl_lamar >= batas; }).length >= maks) U.tolak('Batas ' + maks + ' lamaran per 30 hari tercapai untuk email ini.');
    if (!p.cv) U.tolak('CV wajib diunggah (PDF).', { cv: 'Unggah CV PDF.' });
    if (p.mime !== 'application/pdf') U.tolak('CV harus berformat PDF.', { cv: 'Hanya PDF.' });
    CC.cekBerkas({ base64: p.cv, mime: p.mime, nama_file: 'cv.pdf' }, 5);
    CC.env.hitung('lamar_' + d.email, 1, 86400);
    var kode = 'HR-' + CC.env.waktu().tgl.slice(2, 4) + CC.env.sandiAcak(6, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789');
    var fcv = CC.env.simpanBerkas({ kategori: 'rekrutmen', lowongan: l, pelamar: d.nama + ' - ' + kode, nama: 'CV_' + d.nama.replace(/[^\w ]/g, '') + '.pdf', mime: p.mime, base64: p.cv });
    return CC.env.kunci(function () {
      var r = D.insert(ctx, 'Pelamar', { id_lowongan: l.id, nama: d.nama, email: d.email, no_hp: d.no_hp, pendidikan: d.pendidikan, pengalaman: d.pengalaman || '', domisili: d.domisili || '', cv_id: fcv.id, cv_url: fcv.url, status_tahap: 'Administrasi', tahap_maks: 0, skor: '', tgl_lamar: CC.env.waktu().tgl, kode_pelacakan: kode, setuju_data: CC.env.waktu().ts, id_karyawan: '' });
      CC.beritahu('HR', 'Lamaran baru', d.nama + ' melamar ' + l.judul + '.', '#/rekrutmen');
      CC.notif('LAMARAN_MASUK', { nama: d.nama, hp: d.no_hp, email: d.email }, { posisi: l.judul, kode: kode }, r.id);
      return { kode: kode, posisi: l.judul };
    });
  }, { publik: true });
  aksi('karir.status', null, function (ctx, p) {
    var email = U.email(p.email), kode = U.str(p.kode).toUpperCase();
    if (!email || !kode) U.tolak('Isi email dan kode pelacakan.');
    if (CC.env.hitung('cek_' + email, 0) >= 10) U.tolak('Terlalu banyak percobaan. Coba lagi nanti.');
    var x = D.one('Pelamar', function (y) { return U.email(y.email) === email && String(y.kode_pelacakan).toUpperCase() === kode; });
    if (!x) { CC.env.hitung('cek_' + email, 1, 3600); U.tolak('Data lamaran tidak ditemukan. Periksa email dan kode pelacakan.'); }
    var l = D.get('Lowongan', x.id_lowongan) || {};
    return { nama: x.nama, posisi: l.judul, tgl_lamar: x.tgl_lamar, status: x.status_tahap === 'Ditolak' ? 'Tidak Lolos' : x.status_tahap, tahap: TAHAP.map(function (t, i) { return { nama: t, capai: U.num(x.tahap_maks) >= i, aktif: x.status_tahap === t }; }) };
  }, { publik: true });

  /* retensi data pelamar yang ditolak (UU PDP) — dipanggil trigger bulanan */
  CC.retensiPelamar = function (ctx) {
    var bln = U.num(CC.set('RETENSI_PELAMAR_BULAN'), 12), batas = U.tambahBulan(U.bulanIni(CC.env.waktu().tgl), -bln) + '-01', n = 0;
    D.all('Pelamar').forEach(function (x) {
      if (x.status_tahap !== 'Ditolak' || !x.tgl_lamar || x.tgl_lamar >= batas || x.nama === '(dianonimkan)') return;
      if (x.cv_id && CC.env.buangBerkas) CC.env.buangBerkas(x.cv_id);
      D.update(ctx, 'Pelamar', x.id, { nama: '(dianonimkan)', email: 'anon-' + x.id.slice(0, 8) + '@hapus.local', no_hp: '', pengalaman: '', domisili: '', cv_id: '', cv_url: '' }); n++;
    });
    return n;
  };
}]);
