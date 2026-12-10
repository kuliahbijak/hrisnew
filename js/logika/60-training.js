/* =====================================================================
 * HR-Core · Logika Training & Kompetensi: kamus kompetensi (level 1–5),
 * matriks target per jabatan, penilaian aktual (manager/self), analisis
 * gap + rekomendasi training, katalog & sesi, pendaftaran dengan kuota
 * terkunci, evaluasi pasca-training, pembaruan level, sertifikat, anggaran.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['60-training', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  var AKTIF_PESERTA = { Diajukan: 1, Disetujui: 1, Hadir: 1, Selesai: 1 };

  CC.targetKompetensi = function (k) {
    var m = {}, rows = D.all('Matriks_Target').filter(function (r) { return r.jabatan === k.jabatan; });
    rows.filter(function (r) { return !r.level; }).forEach(function (r) { m[r.id_kompetensi] = U.num(r.level_target); });
    rows.filter(function (r) { return r.level && r.level === k.level; }).forEach(function (r) { m[r.id_kompetensi] = U.num(r.level_target); });
    return m;
  };
  CC.levelAktual = function (idk) {
    var m = {}, self = {};
    U.urut(D.all('Penilaian_Kompetensi').filter(function (r) { return r.id_karyawan === idk; }), function (r) { return (r.tgl_penilaian || '') + (r.created_at || ''); })
      .forEach(function (r) { if (r.sumber === 'Self') self[r.id_kompetensi] = U.num(r.level_aktual); else m[r.id_kompetensi] = U.num(r.level_aktual); });
    Object.keys(self).forEach(function (x) { if (m[x] === undefined) m[x] = self[x]; });
    return m;
  };
  CC.skorKompetensi = function (idk) {        // skala 0–5 untuk komponen penilaian kinerja
    var k = D.get('Data_Karyawan', idk); if (!k) return 0;
    var t = CC.targetKompetensi(k), a = CC.levelAktual(idk), ids = Object.keys(t);
    if (!ids.length) { var v = Object.keys(a).map(function (x) { return a[x]; }); return v.length ? Math.round(v.reduce(function (s, x) { return s + x; }, 0) / v.length * 10) / 10 : 0; }
    var s = ids.reduce(function (acc, x) { return acc + Math.min(a[x] || 0, t[x]) / (t[x] || 1); }, 0);
    return Math.round(s / ids.length * 5 * 10) / 10;
  };
  function terisi(idSesi) { return D.all('Peserta_Training').filter(function (p) { return p.id_sesi === idSesi && AKTIF_PESERTA[p.status]; }).length; }
  function kuotaSesi(s) { var t = D.get('Katalog_Training', s.id_training) || {}; return U.num(s.kuota) || U.num(t.kuota) || 9999; }

  /* ---------------- KAMUS KOMPETENSI ---------------- */
  aksi('trn.kamus', 'SA HR MGR KRY', function () { return D.all('Master_Kompetensi'); });
  aksi('trn.kamusSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'kode', 'nama', 'kategori', 'deskripsi', 'level_1', 'level_2', 'level_3', 'level_4', 'level_5', 'aktif'], 1000);
    U.wajib(d, ['kode:Kode', 'nama:Nama', 'kategori:Kategori']);
    if (['Inti', 'Teknis', 'Perilaku'].indexOf(d.kategori) < 0) U.tolak('Kategori: Inti/Teknis/Perilaku.');
    d.kode = d.kode.toUpperCase();
    if (D.all('Master_Kompetensi').some(function (x) { return x.kode === d.kode && x.id !== d.id; })) U.tolak('Kode sudah dipakai.', { kode: 'Sudah dipakai.' });
    d.aktif = d.aktif || 'Ya'; ctx.pesan = 'Kompetensi tersimpan.';
    return d.id && D.get('Master_Kompetensi', d.id) ? D.update(ctx, 'Master_Kompetensi', d.id, d) : D.insert(ctx, 'Master_Kompetensi', d);
  }, { tulis: true });

  /* ---------------- MATRIKS TARGET ---------------- */
  aksi('trn.matriks', 'SA HR MGR', function () {
    var jab = {}; CC.karyAktif().forEach(function (k) { if (k.jabatan) jab[k.jabatan] = (jab[k.jabatan] || 0) + 1; });
    D.all('Master_Struktur').forEach(function (s) { if (s.tipe === 'jabatan' && s.aktif !== 'Tidak' && !jab[s.nama]) jab[s.nama] = 0; });
    return { target: D.all('Matriks_Target'), jabatan: Object.keys(jab).sort().map(function (j) { return { nama: j, karyawan: jab[j] }; }), kompetensi: D.all('Master_Kompetensi').filter(function (x) { return x.aktif !== 'Tidak'; }) };
  });
  aksi('trn.matriksSimpan', 'SA HR', function (ctx, p) {
    U.wajib(p, ['jabatan:Jabatan']); var lv = U.str(p.level);
    D.all('Matriks_Target').filter(function (r) { return r.jabatan === p.jabatan && String(r.level || '') === lv; }).forEach(function (r) { D.remove('Matriks_Target', r.id); });
    var rows = (p.items || []).filter(function (it) { return U.num(it.level_target) >= 1; }).map(function (it) { return { jabatan: U.str(p.jabatan, 120), level: lv, id_kompetensi: it.id_kompetensi, level_target: Math.min(5, U.num(it.level_target)) }; });
    D.insertBanyak(ctx, 'Matriks_Target', rows);
    CC.audit(ctx, 'UBAH_MATRIKS', 'Training', p.jabatan, '', rows.length + ' kompetensi');
    ctx.pesan = 'Matriks ' + p.jabatan + ' tersimpan.'; return rows.length;
  }, { tulis: true });

  /* ---------------- PENILAIAN KOMPETENSI ---------------- */
  aksi('trn.nilai', 'SA HR MGR KRY', function (ctx, p) {
    var idk = p.id_karyawan || ctx.u.id_karyawan, self = idk === ctx.u.id_karyawan;
    if (!self && !CC.isHR(ctx) && !CC.adalahAtasan(ctx, idk)) throw U.galat('FORBIDDEN', 'Anda hanya dapat menilai anggota tim langsung.');
    var items = (p.items || []).filter(function (it) { var v = U.num(it.level); return v >= 1 && v <= 5 && D.get('Master_Kompetensi', it.id_kompetensi); });
    if (!items.length) U.tolak('Isi minimal satu level kompetensi (1–5).');
    var tgl = CC.env.waktu().tgl, sumber = self && !CC.isHR(ctx) ? 'Self' : 'Manager';
    D.insertBanyak(ctx, 'Penilaian_Kompetensi', items.map(function (it) { return { id_karyawan: idk, id_kompetensi: it.id_kompetensi, level_aktual: U.num(it.level), penilai: ctx.u.email, tgl_penilaian: tgl, sumber: sumber, catatan: U.str(p.catatan, 500) }; }));
    ctx.pesan = items.length + ' penilaian kompetensi tersimpan' + (sumber === 'Self' ? ' (self-assessment).' : '.');
    return items.length;
  }, { tulis: true });

  /* ---------------- ANALISIS GAP + REKOMENDASI ---------------- */
  aksi('trn.gap', 'SA HR MGR KRY', function (ctx, p) {
    var l = CC.lingkup(ctx), komp = U.peta(D.all('Master_Kompetensi').filter(function (x) { return x.aktif !== 'Tidak'; }));
    var kary = CC.karyAktif().filter(function (k) { return (!l || l[k.id]) && (!p.departemen || k.departemen === p.departemen) && (!p.jabatan || k.jabatan === p.jabatan); });
    var dipakai = {}, baris = kary.map(function (k) {
      var t = CC.targetKompetensi(k), a = CC.levelAktual(k.id), nilai = {}, totalGap = 0;
      Object.keys(t).forEach(function (x) { if (!komp[x]) return; dipakai[x] = 1; var g = (a[x] || 0) - t[x]; nilai[x] = { target: t[x], aktual: a[x] || 0, gap: g }; if (g < 0) totalGap += g; });
      return { id_karyawan: k.id, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, nilai: nilai, totalGap: totalGap };
    });
    var kolom = Object.keys(dipakai).map(function (x) { return U.pilih(komp[x], ['id', 'kode', 'nama', 'kategori']); });
    var pilih = baris.filter(function (b) { return b.id_karyawan === (p.id_karyawan || (kary.length === 1 ? kary[0].id : '')); })[0] || null;
    if (!pilih && baris.length) pilih = U.urut(baris, function (b) { return b.totalGap; })[0];
    /* rekomendasi: training di katalog yang terkait kompetensi ber-gap */
    var gapKomp = {};
    (pilih ? [pilih] : baris).forEach(function (b) { Object.keys(b.nilai).forEach(function (x) { if (b.nilai[x].gap < 0) gapKomp[x] = (gapKomp[x] || 0) + (-b.nilai[x].gap); }); });
    var hari = CC.env.waktu().tgl, sesi = D.all('Sesi_Training').filter(function (s) { return s.tgl_mulai >= hari && s.status !== 'Batal'; });
    var rekom = D.all('Katalog_Training').filter(function (t) { return t.aktif !== 'Tidak' && gapKomp[t.id_kompetensi]; }).map(function (t) {
      var ss = U.urut(sesi.filter(function (s) { return s.id_training === t.id; }), function (s) { return s.tgl_mulai; })[0];
      return { id: t.id, judul: t.judul, jenis: t.jenis, durasi_jam: t.durasi_jam, lokasi: t.lokasi, kompetensi: (komp[t.id_kompetensi] || {}).nama, bobotGap: gapKomp[t.id_kompetensi], sesi: ss ? { id: ss.id, tgl_mulai: ss.tgl_mulai, kuota: kuotaSesi(ss), terisi: terisi(ss.id) } : null };
    });
    var perJab = {}; baris.forEach(function (b) { Object.keys(b.nilai).forEach(function (x) { var j = perJab[b.jabatan] = perJab[b.jabatan] || { jabatan: b.jabatan, karyawan: {}, gap: 0, item: 0 }; j.karyawan[b.id_karyawan] = 1; if (b.nilai[x].gap < 0) j.gap++; j.item++; }); });
    return {
      kolom: kolom, baris: baris, pilih: pilih,
      radar: pilih ? Object.keys(pilih.nilai).map(function (x) { return { kode: (komp[x] || {}).kode, nama: (komp[x] || {}).nama, target: pilih.nilai[x].target, aktual: pilih.nilai[x].aktual }; }) : [],
      rekomendasi: U.urut(rekom, function (r) { return r.bobotGap; }, true).slice(0, 6),
      perJabatan: Object.keys(perJab).map(function (j) { var o = perJab[j]; return { jabatan: j, karyawan: Object.keys(o.karyawan).length, persenTercapai: U.persen(o.item - o.gap, o.item) }; })
    };
  });

  /* ---------------- KATALOG & SESI ---------------- */
  aksi('trn.katalog', 'SA HR MGR KRY', function (ctx) {
    var komp = U.peta(D.all('Master_Kompetensi')), hari = CC.env.waktu().tgl, ps = D.all('Peserta_Training');
    var sesi = D.all('Sesi_Training').map(function (s) { var o = U.pilih(s, ['id', 'id_training', 'tgl_mulai', 'tgl_selesai', 'jam', 'lokasi', 'status']); o.kuota = kuotaSesi(s); o.terisi = terisi(s.id); var saya = ps.filter(function (x) { return x.id_sesi === s.id && x.id_karyawan === ctx.u.id_karyawan; })[0]; o.statusSaya = saya ? saya.status : ''; return o; });
    var g = U.kelompok(sesi, 'id_training');
    return {
      katalog: D.all('Katalog_Training').filter(function (t) { return CC.isHR(ctx) || t.aktif !== 'Tidak'; }).map(function (t) { var o = {}; Object.keys(t).forEach(function (k) { o[k] = t[k]; }); o.kompetensi = (komp[t.id_kompetensi] || {}).nama || ''; o.sesi = U.urut(g[t.id] || [], function (s) { return s.tgl_mulai; }); return o; }),
      sesiMendatang: U.urut(sesi.filter(function (s) { return s.tgl_selesai >= hari && s.status !== 'Batal'; }), function (s) { return s.tgl_mulai; })
    };
  });
  aksi('trn.katalogSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'judul', 'id_kompetensi', 'jenis', 'pemateri', 'lokasi', 'biaya', 'kuota', 'durasi_jam', 'deskripsi', 'aktif'], 2000);
    U.wajib(d, ['judul:Judul', 'jenis:Jenis']);
    if (['Internal', 'Eksternal'].indexOf(d.jenis) < 0) U.tolak('Jenis: Internal/Eksternal.');
    d.biaya = U.num(d.biaya); d.kuota = U.num(d.kuota); d.durasi_jam = U.num(d.durasi_jam); d.aktif = d.aktif || 'Ya';
    ctx.pesan = 'Program training tersimpan.';
    return d.id && D.get('Katalog_Training', d.id) ? D.update(ctx, 'Katalog_Training', d.id, d) : D.insert(ctx, 'Katalog_Training', d);
  }, { tulis: true });
  aksi('trn.sesiSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'id_training', 'tgl_mulai', 'tgl_selesai', 'jam', 'lokasi', 'kuota', 'status'], 300);
    U.wajib(d, ['id_training:Program', 'tgl_mulai:Tanggal mulai']);
    if (!D.get('Katalog_Training', d.id_training)) U.tolak('Program tidak ditemukan.');
    d.tgl_selesai = d.tgl_selesai || d.tgl_mulai; if (d.tgl_selesai < d.tgl_mulai) U.tolak('Tanggal selesai sebelum tanggal mulai.');
    d.kuota = U.num(d.kuota); d.status = d.status || 'Dibuka';
    if (d.id && d.kuota && d.kuota < terisi(d.id)) U.tolak('Kuota lebih kecil dari peserta terdaftar (' + terisi(d.id) + ').');
    d.kuota_terisi = d.id ? terisi(d.id) : 0;
    ctx.pesan = 'Sesi tersimpan.';
    return d.id && D.get('Sesi_Training', d.id) ? D.update(ctx, 'Sesi_Training', d.id, d) : D.insert(ctx, 'Sesi_Training', d);
  }, { tulis: true });
  aksi('trn.peserta', 'SA HR MGR', function (ctx, p) {
    var l = CC.lingkup(ctx), pk = CC.petaKary(), ses = U.peta(D.all('Sesi_Training')), kat = U.peta(D.all('Katalog_Training'));
    return D.all('Peserta_Training').filter(function (x) { return (!p.id_sesi || x.id_sesi === p.id_sesi) && (!l || l[x.id_karyawan]) && (!p.status || x.status === p.status); }).map(function (x) {
      var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); var k = pk[x.id_karyawan] || {}, s = ses[x.id_sesi] || {};
      o.nama = k.nama; o.jabatan = k.jabatan; o.foto_url = k.foto_url; o.judul = (kat[s.id_training] || {}).judul; o.tgl_mulai = s.tgl_mulai;
      o.bisaPutus = x.status === 'Diajukan' && (CC.isHR(ctx) || CC.adalahAtasan(ctx, x.id_karyawan));
      o.bisaLevel = x.status_level === 'Menunggu' && (CC.isHR(ctx) || CC.adalahAtasan(ctx, x.id_karyawan));
      return o;
    });
  });

  /* pendaftaran dengan kuota terkunci (FR-TRN-12): seluruh aksi berjalan di dalam LockService */
  function daftarkan(ctx, s, idk, status, sumber) {
    if (D.all('Peserta_Training').some(function (x) { return x.id_sesi === s.id && x.id_karyawan === idk && AKTIF_PESERTA[x.status]; })) return null;
    if (terisi(s.id) >= kuotaSesi(s)) throw U.galat('VALIDATION', 'Kuota sesi sudah penuh.');
    var r = D.insert(ctx, 'Peserta_Training', { id_sesi: s.id, id_karyawan: idk, status: status, sumber: sumber, pre_test: '', post_test: '', lulus: '', evaluasi_penerapan: '', skor_penerapan: '', tgl_evaluasi: '', id_penyetuju: status === 'Disetujui' ? ctx.u.email : '', level_diusulkan: '', status_level: '' });
    D.update(ctx, 'Sesi_Training', s.id, { kuota_terisi: terisi(s.id) });
    return r;
  }
  aksi('trn.daftar', 'SA HR MGR KRY', function (ctx, p) {
    var s = D.get('Sesi_Training', p.id_sesi); if (!s || s.status === 'Batal' || s.status === 'Selesai') U.tolak('Sesi tidak tersedia.');
    var idk = ctx.u.id_karyawan, k = D.get('Data_Karyawan', idk); if (!k) U.tolak('Akun tidak terhubung ke data karyawan.');
    var t = D.get('Katalog_Training', s.id_training) || {}, at = k.id_atasan ? D.get('Data_Karyawan', k.id_atasan) : null;
    var r = daftarkan(ctx, s, idk, at ? 'Diajukan' : 'Disetujui', 'Mandiri'); if (!r) U.tolak('Anda sudah terdaftar di sesi ini.');
    if (at) CC.beritahu(at.email, 'Persetujuan training', k.nama + ' mendaftar ' + t.judul + ' (' + U.tglIndo(s.tgl_mulai) + ').', '#/training?tab=peserta');
    ctx.pesan = at ? 'Pendaftaran terkirim, menunggu persetujuan atasan.' : 'Anda terdaftar.'; return r;
  }, { tulis: true });
  aksi('trn.tugaskan', 'SA HR MGR', function (ctx, p) {
    var s = D.get('Sesi_Training', p.id_sesi); if (!s) U.tolak('Sesi tidak ditemukan.');
    var ids = [].concat(p.id_karyawan || []); if (!ids.length) U.tolak('Pilih karyawan.');
    var t = D.get('Katalog_Training', s.id_training) || {}, n = 0;
    ids.forEach(function (idk) {
      if (!CC.isHR(ctx) && !CC.adalahAtasan(ctx, idk)) throw U.galat('FORBIDDEN', 'Hanya anggota tim langsung yang bisa ditugaskan.');
      var r = daftarkan(ctx, s, idk, 'Disetujui', 'Ditugaskan');
      if (r) { n++; var k = D.get('Data_Karyawan', idk); CC.beritahu(k.email, 'Anda ditugaskan training', t.judul + ' — ' + U.tglIndo(s.tgl_mulai), '#/training'); CC.notif('TRAINING_DITUGASKAN', { nama: k.nama, hp: k.no_hp, email: k.email }, { judul: t.judul, tanggal: U.tglIndo(s.tgl_mulai), lokasi: s.lokasi || t.lokasi }, r.id); }
    });
    ctx.pesan = n + ' karyawan ditugaskan.'; return n;
  }, { tulis: true });
  aksi('trn.pesertaPutus', 'SA HR MGR', function (ctx, p) {
    var x = D.get('Peserta_Training', p.id); if (!x || x.status !== 'Diajukan') U.tolak('Pendaftaran tidak ditemukan atau sudah diputus.');
    if (!CC.isHR(ctx) && !CC.adalahAtasan(ctx, x.id_karyawan)) throw U.galat('FORBIDDEN', 'Hanya atasan langsung atau HR.');
    D.update(ctx, 'Peserta_Training', x.id, { status: p.setuju ? 'Disetujui' : 'Batal', id_penyetuju: ctx.u.email });
    D.update(ctx, 'Sesi_Training', x.id_sesi, { kuota_terisi: terisi(x.id_sesi) });
    CC.beritahu(CC.emailKary(x.id_karyawan), 'Pendaftaran training ' + (p.setuju ? 'disetujui' : 'ditolak'), '', '#/training');
    ctx.pesan = p.setuju ? 'Disetujui.' : 'Ditolak.'; return true;
  }, { tulis: true });
  aksi('trn.pesertaUbah', 'SA HR', function (ctx, p) {
    var x = D.get('Peserta_Training', p.id); if (!x) U.tolak('Peserta tidak ditemukan.');
    var patch = {};
    if (p.status) { if (['Disetujui', 'Hadir', 'Selesai', 'Batal'].indexOf(p.status) < 0) U.tolak('Status tidak valid.'); patch.status = p.status; }
    ['pre_test', 'post_test'].forEach(function (f) { if (p[f] !== undefined && p[f] !== '') { var v = U.num(p[f], -1); if (v < 0 || v > 100) U.tolak('Nilai tes 0–100.'); patch[f] = v; } });
    if (p.lulus !== undefined) patch.lulus = U.ya(p.lulus) ? 'Ya' : 'Tidak';
    D.update(ctx, 'Peserta_Training', x.id, patch); x = D.get('Peserta_Training', x.id);
    var s = D.get('Sesi_Training', x.id_sesi) || {}, t = D.get('Katalog_Training', s.id_training) || {};
    if (x.status === 'Selesai' && x.lulus === 'Ya' && t.id_kompetensi && !x.status_level) {        // FR-TRN-09: usulkan naik level, menunggu persetujuan penilai
      var now = CC.levelAktual(x.id_karyawan)[t.id_kompetensi] || 0;
      if (now < 5) { D.update(ctx, 'Peserta_Training', x.id, { level_diusulkan: now + 1, status_level: 'Menunggu' }); var at = (D.get('Data_Karyawan', x.id_karyawan) || {}).id_atasan; if (at) CC.beritahu(CC.emailKary(at), 'Usulan kenaikan level kompetensi', 'Hasil training ' + t.judul + ' menunggu persetujuan Anda.', '#/training?tab=peserta'); }
    }
    D.update(ctx, 'Sesi_Training', x.id_sesi, { kuota_terisi: terisi(x.id_sesi) });
    ctx.pesan = 'Data peserta diperbarui.'; return x;
  }, { tulis: true });
  aksi('trn.evaluasi', 'SA HR MGR', function (ctx, p) {
    var x = D.get('Peserta_Training', p.id); if (!x) U.tolak('Peserta tidak ditemukan.');
    if (!CC.isHR(ctx) && !CC.adalahAtasan(ctx, x.id_karyawan)) throw U.galat('FORBIDDEN', 'Evaluasi penerapan diisi atasan langsung.');
    var sk = U.num(p.skor_penerapan, 0); if (sk < 1 || sk > 5) U.tolak('Skor penerapan 1–5.');
    U.wajib(p, ['evaluasi_penerapan:Catatan evaluasi']);
    D.update(ctx, 'Peserta_Training', x.id, { evaluasi_penerapan: U.str(p.evaluasi_penerapan, 1000), skor_penerapan: sk, tgl_evaluasi: CC.env.waktu().tgl });
    ctx.pesan = 'Evaluasi penerapan tersimpan.'; return true;
  }, { tulis: true });
  aksi('trn.levelPutus', 'SA HR MGR', function (ctx, p) {
    var x = D.get('Peserta_Training', p.id); if (!x || x.status_level !== 'Menunggu') U.tolak('Tidak ada usulan level.');
    if (!CC.isHR(ctx) && !CC.adalahAtasan(ctx, x.id_karyawan)) throw U.galat('FORBIDDEN', 'Hanya penilai (atasan) atau HR.');
    var s = D.get('Sesi_Training', x.id_sesi) || {}, t = D.get('Katalog_Training', s.id_training) || {};
    if (p.setuju) D.insert(ctx, 'Penilaian_Kompetensi', { id_karyawan: x.id_karyawan, id_kompetensi: t.id_kompetensi, level_aktual: U.num(x.level_diusulkan), penilai: ctx.u.email, tgl_penilaian: CC.env.waktu().tgl, sumber: 'Hasil Training', catatan: t.judul });
    D.update(ctx, 'Peserta_Training', x.id, { status_level: p.setuju ? 'Disetujui' : 'Ditolak' });
    ctx.pesan = p.setuju ? 'Level kompetensi diperbarui.' : 'Usulan ditolak.'; return true;
  }, { tulis: true });

  /* ---------------- TRAINING SAYA ---------------- */
  aksi('trn.saya', 'SA HR MGR KRY', function (ctx) {
    var idk = ctx.u.id_karyawan, ses = U.peta(D.all('Sesi_Training')), kat = U.peta(D.all('Katalog_Training'));
    return {
      ikut: D.all('Peserta_Training').filter(function (x) { return x.id_karyawan === idk; }).map(function (x) { var s = ses[x.id_sesi] || {}, t = kat[s.id_training] || {}; return { id: x.id, judul: t.judul, jenis: t.jenis, tgl_mulai: s.tgl_mulai, tgl_selesai: s.tgl_selesai, lokasi: s.lokasi || t.lokasi, status: x.status, pre_test: x.pre_test, post_test: x.post_test, lulus: x.lulus }; }),
      skor: idk ? CC.skorKompetensi(idk) : 0
    };
  });

  /* ---------------- SERTIFIKAT ---------------- */
  aksi('trn.sertifikat', 'SA HR MGR KRY', function (ctx, p) {
    var pk = CC.petaKary(), hari = CC.env.waktu().tgl;
    return CC.saring(ctx, D.all('Sertifikat')).filter(function (s) { return !p.status || s.status_verifikasi === p.status; }).map(function (s) {
      var o = {}; Object.keys(s).forEach(function (k) { o[k] = s[k]; }); delete o.file_id; var k = pk[s.id_karyawan] || {}; o.nama = k.nama; o.jabatan = k.jabatan;
      o.sisaHari = s.tgl_kedaluwarsa ? U.selisihHari(hari, s.tgl_kedaluwarsa) : null; return o;
    });
  });
  aksi('trn.sertifikatUnggah', 'SA HR MGR KRY', function (ctx, p) {
    var idk = p.id_karyawan || ctx.u.id_karyawan;
    if (!CC.isHR(ctx) && idk !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Hanya bisa mengunggah sertifikat sendiri.');
    var k = D.get('Data_Karyawan', idk); if (!k) U.tolak('Karyawan tidak ditemukan.');
    U.wajib(p, ['nama_sertifikat:Nama sertifikat', 'tgl_terbit:Tanggal terbit']);
    if (p.tgl_kedaluwarsa && p.tgl_kedaluwarsa < p.tgl_terbit) U.tolak('Tanggal kedaluwarsa sebelum tanggal terbit.');
    var b = CC.cekBerkas(p, 5);
    var f = CC.env.simpanBerkas({ kategori: 'karyawan', karyawan: k, sub: 'Sertifikat', nama: b.nama, mime: p.mime, base64: p.base64 });
    return CC.env.kunci(function () {
      var r = D.insert(ctx, 'Sertifikat', { id_karyawan: idk, id_training: p.id_training || '', nama_sertifikat: U.str(p.nama_sertifikat, 200), penerbit: U.str(p.penerbit, 120), file_id: f.id, file_url: f.url, tgl_terbit: p.tgl_terbit, tgl_kedaluwarsa: p.tgl_kedaluwarsa || '', status_verifikasi: CC.isHR(ctx) ? 'Terverifikasi' : 'Menunggu', id_verifikator: CC.isHR(ctx) ? ctx.u.email : '' });
      if (!CC.isHR(ctx)) CC.beritahu('HR', 'Sertifikat perlu verifikasi', k.nama + ': ' + p.nama_sertifikat, '#/training?tab=sertifikat');
      ctx.pesan = 'Sertifikat diunggah.'; return r;
    });
  });
  aksi('trn.sertifikatVerifikasi', 'SA HR', function (ctx, p) {
    var s = D.get('Sertifikat', p.id); if (!s) U.tolak('Sertifikat tidak ditemukan.');
    D.update(ctx, 'Sertifikat', s.id, { status_verifikasi: p.setuju ? 'Terverifikasi' : 'Ditolak', id_verifikator: ctx.u.email });
    CC.beritahu(CC.emailKary(s.id_karyawan), 'Sertifikat ' + (p.setuju ? 'terverifikasi' : 'ditolak'), s.nama_sertifikat, '#/training?tab=sertifikat');
    ctx.pesan = 'Status sertifikat diperbarui.'; return true;
  }, { tulis: true });
  CC.pengingatSertifikat = function (ctx) {
    var hari = CC.env.waktu().tgl, batas = U.num(CC.set('PENGINGAT_SERTIFIKAT_HARI'), 30), n = 0, pk = CC.petaKary();
    D.all('Sertifikat').forEach(function (s) {
      if (!s.tgl_kedaluwarsa) return; var sisa = U.selisihHari(hari, s.tgl_kedaluwarsa);
      if (sisa !== batas && sisa !== 7 && sisa !== 0) return;
      var k = pk[s.id_karyawan]; if (!k || k.status_aktif === 'Tidak') return;
      var pesan = s.nama_sertifikat + ' milik ' + k.nama + (sisa ? ' kedaluwarsa dalam ' + sisa + ' hari.' : ' kedaluwarsa hari ini.');
      CC.beritahu([k.email].concat(CC.emailHR()), 'Sertifikat akan kedaluwarsa', pesan, '#/training?tab=sertifikat');
      CC.notif('SERTIFIKAT_KEDALUWARSA', { nama: k.nama, hp: k.no_hp, email: k.email }, { sertifikat: s.nama_sertifikat, tanggal: U.tglIndo(s.tgl_kedaluwarsa), sisa: sisa }, s.id); n++;
    });
    return n;
  };

  /* ---------------- ANGGARAN TRAINING (FR-TRN-11) ---------------- */
  aksi('trn.anggaran', 'SA HR', function (ctx, p) {
    var tahun = String(p.tahun || CC.env.waktu().tgl.slice(0, 4)), kat = U.peta(D.all('Katalog_Training')), ses = U.peta(D.all('Sesi_Training'));
    var ang = D.all('Anggaran_Training').filter(function (a) { return String(a.tahun) === tahun; })[0];
    var per = {}, total = 0, bulan = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    D.all('Peserta_Training').forEach(function (x) {
      if (!({ Disetujui: 1, Hadir: 1, Selesai: 1 })[x.status]) return;
      var s = ses[x.id_sesi]; if (!s || String(s.tgl_mulai).slice(0, 4) !== tahun) return;
      var t = kat[s.id_training] || {}, b = U.num(t.biaya);
      total += b; bulan[Number(s.tgl_mulai.slice(5, 7)) - 1] += b;
      var o = per[t.id] = per[t.id] || { id: t.id, judul: t.judul, jenis: t.jenis, peserta: 0, biaya: 0 }; o.peserta++; o.biaya += b;
    });
    return { tahun: tahun, anggaran: ang ? U.num(ang.anggaran) : 0, realisasi: total, persen: ang ? U.persen(total, U.num(ang.anggaran)) : 0, perProgram: U.urut(Object.keys(per).map(function (k) { return per[k]; }), function (x) { return x.biaya; }, true), perBulan: bulan };
  });
  aksi('trn.anggaranSimpan', 'SA HR', function (ctx, p) {
    var tahun = String(p.tahun), a = U.num(p.anggaran); if (!/^\d{4}$/.test(tahun)) U.tolak('Tahun tidak valid.');
    var ada = D.all('Anggaran_Training').filter(function (x) { return String(x.tahun) === tahun; })[0];
    if (ada) D.update(ctx, 'Anggaran_Training', ada.id, { anggaran: a, keterangan: U.str(p.keterangan, 300) }); else D.insert(ctx, 'Anggaran_Training', { tahun: tahun, anggaran: a, keterangan: U.str(p.keterangan, 300) });
    ctx.pesan = 'Anggaran ' + tahun + ' tersimpan.'; return true;
  }, { tulis: true });
}]);
