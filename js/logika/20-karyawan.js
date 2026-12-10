/* =====================================================================
 * HR-Core · Logika Data Karyawan: daftar, profil bertab, tambah/ubah,
 * nonaktif, riwayat jabatan (mutasi/promosi/SP), kontak darurat,
 * pengajuan perubahan data, dokumen Drive, impor massal.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['20-karyawan', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  var STATUS_KEP = ['Tetap', 'Kontrak', 'Probation', 'Magang'];
  var PTKP = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3'];
  CC.STATUS_KEP = STATUS_KEP; CC.PTKP = PTKP;
  var FIELD = ['nip', 'nama', 'email', 'no_hp', 'jenis_kelamin', 'tempat_lahir', 'tgl_lahir', 'status_nikah', 'alamat', 'nik', 'npwp', 'status_ptkp', 'divisi', 'departemen', 'jabatan', 'level', 'id_atasan', 'status_kepegawaian', 'tgl_masuk', 'tgl_kontrak_berakhir', 'tgl_akhir_probation', 'bank', 'no_rekening', 'nama_rekening', 'id_lokasi', 'wajib_gps', 'foto_url'];
  var SENSITIF = ['nik', 'npwp', 'no_rekening', 'tgl_lahir', 'alamat', 'status_ptkp'];

  function samar(v) { v = String(v || ''); return v.length > 4 ? '••••' + v.slice(-4) : (v ? '••••' : ''); }
  function untukPeran(ctx, k) {
    var r = {}; Object.keys(k).forEach(function (x) { r[x] = k[x]; });
    var sendiri = ctx.u.id_karyawan === k.id;
    if (!CC.isHR(ctx) && !sendiri) SENSITIF.forEach(function (f) { r[f] = f === 'no_rekening' || f === 'nik' || f === 'npwp' ? samar(k[f]) : ''; });
    return r;
  }

  CC.buatNIP = function (tglMasuk) {
    var fmt = CC.set('FORMAT_NIP'), tahun = String(tglMasuk || CC.env.waktu().tgl).slice(0, 4), ada = {};
    D.all('Data_Karyawan').forEach(function (k) { ada[k.nip] = 1; });
    for (var i = 0; i < 50; i++) {
      var n = CC.env.seq('NIP');
      var nip = fmt.replace('{TAHUN}', tahun).replace('{TAHUN2}', tahun.slice(2)).replace(/\{URUT(\d)\}/, function (m, w) { return U.pad(n, +w); });
      if (!ada[nip]) return nip;
    }
    throw U.galat('SERVER', 'Gagal membuat NIP unik. Periksa format NIP di Pengaturan.');
  };
  CC.saldoAwal = function (ctx, idk, tahun, tglMasuk) {
    var id = idk + '_' + tahun; if (D.get('Saldo_Cuti', id)) return;
    var jatah = U.num(CC.set('CUTI_JATAH_DEFAULT'), 12);
    if (tglMasuk && String(tglMasuk).slice(0, 4) === String(tahun)) jatah = Math.floor(jatah * (12 - Number(String(tglMasuk).slice(5, 7)) + 1) / 12);
    D.insert(ctx, 'Saldo_Cuti', { id: id, id_karyawan: idk, tahun: Number(tahun), jatah: jatah, terpakai: 0, sisa: jatah, carry_over: 0 });
  };

  /* ---------------- DAFTAR ---------------- */
  aksi('kary.list', 'SA HR MGR KRY', function (ctx, p) {
    var l = CC.lingkup(ctx), hr = CC.isHR(ctx);
    return D.all('Data_Karyawan').filter(function (k) { return !l || l[k.id]; }).map(function (k) {
      var r = CC.ringkasKary(k); if (hr) { r.no_hp = k.no_hp; r.tgl_kontrak_berakhir = k.tgl_kontrak_berakhir; r.tgl_akhir_probation = k.tgl_akhir_probation; } return r;
    });
  });

  /* ---------------- PROFIL (bertab) ---------------- */
  aksi('kary.detail', 'SA HR MGR KRY', function (ctx, p) {
    var id = p.id || ctx.u.id_karyawan; CC.wajibBoleh(ctx, id);
    var k = D.get('Data_Karyawan', id); if (!k) U.tolak('Karyawan tidak ditemukan.');
    var pk = CC.petaKary(), hari = CC.env.waktu().tgl;
    var komp = U.peta(D.all('Master_Kompetensi'));
    var target = CC.targetKompetensi(k), aktual = CC.levelAktual(k.id);
    var tahun = Number(hari.slice(0, 4));
    var saldo = D.get('Saldo_Cuti', k.id + '_' + tahun);
    var per = U.peta(D.all('Periode_Penilaian'));
    var atasan = pk[k.id_atasan];
    var akun = D.one('Akun_Pengguna', function (a) { return a.id_karyawan === k.id; });
    return {
      k: untukPeran(ctx, k),
      atasan: atasan ? { id: atasan.id, nama: atasan.nama, jabatan: atasan.jabatan } : null,
      bawahan: D.all('Data_Karyawan').filter(function (x) { return x.id_atasan === k.id && x.status_aktif !== 'Tidak'; }).map(CC.ringkasKary),
      riwayat: U.urut(D.all('Riwayat_Jabatan').filter(function (r) { return r.id_karyawan === k.id; }), function (r) { return r.tgl_efektif; }, true)
        .map(function (r) { var o = U.pilih(r, ['id', 'jenis', 'tgl_efektif', 'keterangan', 'diterapkan', 'lampiran_url']); o.dari = U.json(r.dari, {}); o.ke = U.json(r.ke, {}); return o; }),
      kontak: D.all('Kontak_Darurat').filter(function (r) { return r.id_karyawan === k.id; }),
      dokumen: D.all('Dokumen_Karyawan').filter(function (r) { return r.id_karyawan === k.id; }).map(function (r) { return U.pilih(r, ['id', 'jenis', 'nama_file', 'ukuran', 'tgl_unggah', 'tgl_berlaku', 'file_url']); }),
      kompetensi: Object.keys(Object.assign({}, target, aktual)).map(function (idKomp) {
        var m = komp[idKomp] || {}; return { id: idKomp, kode: m.kode, nama: m.nama, kategori: m.kategori, target: target[idKomp] || 0, aktual: aktual[idKomp] || 0 };
      }),
      sertifikat: D.all('Sertifikat').filter(function (r) { return r.id_karyawan === k.id; }).map(function (r) { var o = U.pilih(r, ['id', 'nama_sertifikat', 'penerbit', 'tgl_terbit', 'tgl_kedaluwarsa', 'status_verifikasi', 'file_url']); o.kedaluwarsa = !!(r.tgl_kedaluwarsa && r.tgl_kedaluwarsa < hari); return o; }),
      kinerja: U.urut(D.all('Penilaian').filter(function (r) { return r.id_karyawan === k.id; }), function (r) { return r.created_at; }, true)
        .map(function (r) { var o = U.pilih(r, ['id', 'skor_kpi', 'skor_perilaku', 'skor_kompetensi', 'skor_akhir', 'predikat', 'rekomendasi', 'status', 'keputusan']); o.periode = (per[r.id_periode] || {}).nama; return o; }),
      saldo: saldo ? U.pilih(saldo, ['tahun', 'jatah', 'terpakai', 'sisa', 'carry_over']) : null,
      perubahan: D.all('Perubahan_Data').filter(function (r) { return r.id_karyawan === k.id && r.status === 'Menunggu'; }).map(function (r) { return { id: r.id, data: U.json(r.data_json, {}), created_at: r.created_at }; }),
      akun: akun ? { email: akun.email, peran: akun.peran, status_aktif: akun.status_aktif, terakhir_login: akun.terakhir_login } : null,
      onboarding: D.all('Checklist_Onboarding').filter(function (r) { return r.id_karyawan === k.id; }),
      bolehUbah: CC.isHR(ctx), sendiri: ctx.u.id_karyawan === k.id
    };
  });

  /* ---------------- TAMBAH / UBAH ---------------- */
  CC.simpanKaryawan = function (ctx, p) {
    var d = U.bersih(p, FIELD.concat(['id']), 500);
    d.email = U.email(d.email); d.no_hp = U.hp08(d.no_hp);
    U.wajib(d, ['nama:Nama', 'email:Email', 'departemen:Departemen', 'jabatan:Jabatan', 'status_kepegawaian:Status kepegawaian', 'tgl_masuk:Tanggal masuk']);
    var f = {};
    if (!U.emailValid(d.email)) f.email = 'Format email tidak valid.';
    if (d.no_hp && !U.hpValid(d.no_hp)) f.no_hp = 'Nomor HP harus diawali 08 (10–14 digit).';
    ['tgl_lahir', 'tgl_masuk', 'tgl_kontrak_berakhir', 'tgl_akhir_probation'].forEach(function (t) { if (d[t] && !U.tglValid(d[t])) f[t] = 'Format tanggal tidak valid.'; });
    if (STATUS_KEP.indexOf(d.status_kepegawaian) < 0) f.status_kepegawaian = 'Pilih: ' + STATUS_KEP.join('/');
    if (d.status_ptkp && PTKP.indexOf(d.status_ptkp) < 0) f.status_ptkp = 'Status PTKP tidak valid.';
    if (d.tgl_kontrak_berakhir && d.tgl_masuk && d.tgl_kontrak_berakhir < d.tgl_masuk) f.tgl_kontrak_berakhir = 'Tanggal berakhir tidak boleh sebelum tanggal masuk.';
    if (d.status_kepegawaian === 'Kontrak' && !d.tgl_kontrak_berakhir) f.tgl_kontrak_berakhir = 'Wajib untuk karyawan kontrak.';
    if (d.nik && !/^\d{16}$/.test(d.nik)) f.nik = 'NIK harus 16 digit.';
    var lama = d.id ? D.get('Data_Karyawan', d.id) : null;
    var semua = D.all('Data_Karyawan');
    if (semua.some(function (k) { return U.email(k.email) === d.email && (!lama || k.id !== lama.id); })) f.email = 'Email sudah dipakai karyawan lain.';
    if (d.nip && semua.some(function (k) { return k.nip === d.nip && (!lama || k.id !== lama.id); })) f.nip = 'NIP sudah dipakai.';
    if (d.id_atasan && (d.id_atasan === d.id || !D.get('Data_Karyawan', d.id_atasan))) f.id_atasan = 'Atasan tidak valid.';
    if (Object.keys(f).length) throw U.galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
    if (!d.status_ptkp) d.status_ptkp = 'TK/0';
    if (d.status_kepegawaian === 'Probation' && !d.tgl_akhir_probation) d.tgl_akhir_probation = U.dariMs(U.ms(U.tambahBulan(U.bulanIni(d.tgl_masuk), 3) + d.tgl_masuk.slice(7)));
    var r;
    if (lama) {
      var ubah = {}; Object.keys(d).forEach(function (x) { if (String(lama[x] == null ? '' : lama[x]) !== String(d[x] == null ? '' : d[x])) ubah[x] = d[x]; });
      r = D.update(ctx, 'Data_Karyawan', lama.id, d);
      if (Object.keys(ubah).length) CC.audit(ctx, 'UBAH_KARYAWAN', 'Karyawan', lama.id, U.pilih(lama, Object.keys(ubah)), ubah);
      if (ubah.email) { var ak = D.one('Akun_Pengguna', function (a) { return a.id_karyawan === lama.id; }); if (ak) D.update(ctx, 'Akun_Pengguna', ak.id, { email: d.email }); }
    } else {
      if (!d.nip) d.nip = CC.buatNIP(d.tgl_masuk);
      d.status_aktif = 'Ya';
      r = D.insert(ctx, 'Data_Karyawan', d);
      CC.buatAkun(ctx, d.email, r.id, d.nama, 'KRY');
      CC.saldoAwal(ctx, r.id, Number(CC.env.waktu().tgl.slice(0, 4)), d.tgl_masuk);
      CC.audit(ctx, 'TAMBAH_KARYAWAN', 'Karyawan', r.id, '', { nip: d.nip, nama: d.nama });
    }
    return r;
  };
  aksi('kary.simpan', 'SA HR', function (ctx, p) {
    var r = CC.simpanKaryawan(ctx, p);
    ctx.pesan = p.id ? 'Data karyawan diperbarui.' : 'Karyawan ditambahkan dengan NIP ' + r.nip + '.';
    return CC.ringkasKary(r);
  }, { tulis: true });

  aksi('kary.nonaktif', 'SA HR', function (ctx, p) {
    var k = D.get('Data_Karyawan', p.id); if (!k) U.tolak('Karyawan tidak ditemukan.');
    var aktif = p.aktifkan ? 'Ya' : 'Tidak';
    if (aktif === 'Tidak') U.wajib(p, ['alasan:Alasan']);
    D.update(ctx, 'Data_Karyawan', k.id, { status_aktif: aktif, tgl_keluar: aktif === 'Tidak' ? (p.tgl_keluar || CC.env.waktu().tgl) : '', alasan_keluar: aktif === 'Tidak' ? U.str(p.alasan, 300) : '' });
    var ak = D.one('Akun_Pengguna', function (a) { return a.id_karyawan === k.id; });
    if (ak) { D.update(ctx, 'Akun_Pengguna', ak.id, { status_aktif: aktif }); if (aktif === 'Tidak' && CC.env.cabutSesi) CC.env.cabutSesi(ak.email); }
    CC.audit(ctx, aktif === 'Tidak' ? 'NONAKTIF_KARYAWAN' : 'AKTIFKAN_KARYAWAN', 'Karyawan', k.id, { status_aktif: k.status_aktif }, { status_aktif: aktif, alasan: p.alasan });
    ctx.pesan = aktif === 'Tidak' ? 'Karyawan dinonaktifkan.' : 'Karyawan diaktifkan kembali.';
    return true;
  }, { tulis: true });

  /* ---------------- RIWAYAT JABATAN (mutasi, promosi, SP, perpanjangan) ---------------- */
  var KOLOM_JABATAN = ['jabatan', 'departemen', 'divisi', 'level', 'id_atasan', 'status_kepegawaian', 'tgl_kontrak_berakhir'];
  CC.terapkanRiwayat = function (ctx, r) {
    var ke = U.json(r.ke, {}), patch = {};
    KOLOM_JABATAN.forEach(function (c) { if (ke[c] !== undefined && ke[c] !== '') patch[c] = ke[c]; });
    if (Object.keys(patch).length) D.update(ctx, 'Data_Karyawan', r.id_karyawan, patch);
    D.update(ctx, 'Riwayat_Jabatan', r.id, { diterapkan: 'Ya' });
  };
  aksi('kary.riwayatSimpan', 'SA HR', function (ctx, p) {
    U.wajib(p, ['id_karyawan:Karyawan', 'jenis:Jenis', 'tgl_efektif:Tanggal efektif']);
    var k = D.get('Data_Karyawan', p.id_karyawan); if (!k) U.tolak('Karyawan tidak ditemukan.');
    if (['Mutasi', 'Promosi', 'Demosi', 'SP1', 'SP2', 'SP3', 'Perpanjangan', 'Pengangkatan'].indexOf(p.jenis) < 0) U.tolak('Jenis tidak dikenal.');
    if (!U.tglValid(p.tgl_efektif)) U.tolak('Tanggal efektif tidak valid.', { tgl_efektif: 'Format tanggal salah.' });
    var ke = {}, dari = {};
    KOLOM_JABATAN.forEach(function (c) { if (p.ke && p.ke[c] !== undefined && String(p.ke[c]).trim() !== '' && String(p.ke[c]) !== String(k[c])) { ke[c] = U.str(p.ke[c], 200); dari[c] = k[c]; } });
    if (/^SP/.test(p.jenis) === false && !Object.keys(ke).length) U.tolak('Tidak ada perubahan jabatan/status yang diisi.');
    var r = D.insert(ctx, 'Riwayat_Jabatan', { id_karyawan: k.id, jenis: p.jenis, dari: JSON.stringify(dari), ke: JSON.stringify(ke), tgl_efektif: p.tgl_efektif, keterangan: U.str(p.keterangan, 500), lampiran_url: U.str(p.lampiran_url, 500), diterapkan: '' });
    if (p.tgl_efektif <= CC.env.waktu().tgl) CC.terapkanRiwayat(ctx, r);
    CC.audit(ctx, 'RIWAYAT_' + p.jenis.toUpperCase(), 'Karyawan', k.id, dari, ke);
    ctx.pesan = p.tgl_efektif <= CC.env.waktu().tgl ? 'Riwayat dicatat dan jabatan aktif diperbarui.' : 'Riwayat dicatat, berlaku otomatis pada ' + U.tglIndo(p.tgl_efektif) + '.';
    return r;
  }, { tulis: true });

  /* ---------------- KONTAK DARURAT ---------------- */
  aksi('kary.kontakSimpan', 'SA HR MGR KRY', function (ctx, p) {
    var idk = p.id_karyawan || ctx.u.id_karyawan;
    if (!CC.isHR(ctx) && idk !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Hanya bisa mengubah kontak darurat sendiri.');
    var d = U.bersih(p, ['id', 'nama', 'hubungan', 'no_hp'], 120); d.no_hp = U.hp08(d.no_hp); d.id_karyawan = idk;
    U.wajib(d, ['nama:Nama', 'hubungan:Hubungan', 'no_hp:Nomor HP']);
    if (!U.hpValid(d.no_hp)) U.tolak('Nomor HP tidak valid.', { no_hp: 'Harus diawali 08.' });
    var lama = d.id ? D.get('Kontak_Darurat', d.id) : null;
    if (lama && lama.id_karyawan !== idk) throw U.galat('FORBIDDEN', 'Akses ditolak.');
    ctx.pesan = 'Kontak darurat tersimpan.';
    return lama ? D.update(ctx, 'Kontak_Darurat', lama.id, d) : D.insert(ctx, 'Kontak_Darurat', d);
  }, { tulis: true });
  aksi('kary.kontakHapus', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Kontak_Darurat', p.id); if (!r) U.tolak('Kontak tidak ditemukan.');
    if (!CC.isHR(ctx) && r.id_karyawan !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Akses ditolak.');
    D.remove('Kontak_Darurat', r.id); ctx.pesan = 'Kontak dihapus.'; return true;
  }, { tulis: true });

  /* ---------------- PENGAJUAN PERUBAHAN DATA (FR-EMP-04) ---------------- */
  var BOLEH_AJU = ['alamat', 'no_hp', 'bank', 'no_rekening', 'nama_rekening', 'status_nikah', 'status_ptkp', 'npwp', 'tempat_lahir', 'tgl_lahir'];
  aksi('kary.ajukanPerubahan', 'SA HR MGR KRY', function (ctx, p) {
    var idk = ctx.u.id_karyawan; if (!idk) U.tolak('Akun ini tidak terhubung ke data karyawan.');
    var k = D.get('Data_Karyawan', idk), data = {};
    BOLEH_AJU.forEach(function (f) { if (p[f] !== undefined && String(p[f]).trim() !== String(k[f] || '')) data[f] = U.str(p[f], 300); });
    if (data.no_hp) { data.no_hp = U.hp08(data.no_hp); if (!U.hpValid(data.no_hp)) U.tolak('Nomor HP tidak valid.', { no_hp: 'Harus diawali 08.' }); }
    if (data.status_ptkp && CC.PTKP.indexOf(data.status_ptkp) < 0) U.tolak('Status PTKP tidak valid.');
    if (!Object.keys(data).length) U.tolak('Tidak ada data yang berubah.');
    if (D.all('Perubahan_Data').some(function (r) { return r.id_karyawan === idk && r.status === 'Menunggu'; })) U.tolak('Masih ada pengajuan perubahan yang menunggu persetujuan HR.');
    var r = D.insert(ctx, 'Perubahan_Data', { id_karyawan: idk, data_json: JSON.stringify(data), status: 'Menunggu', catatan: '', id_pemutus: '', tgl_putus: '' });
    CC.beritahu('HR', 'Pengajuan perubahan data', k.nama + ' mengajukan perubahan: ' + Object.keys(data).join(', '), '#/karyawan?tab=perubahan');
    ctx.pesan = 'Pengajuan terkirim. Data berubah setelah disetujui HR.';
    return { id: r.id };
  }, { tulis: true });
  aksi('kary.perubahanList', 'SA HR', function (ctx, p) {
    var pk = CC.petaKary();
    return U.urut(D.all('Perubahan_Data').filter(function (r) { return !p.status || r.status === p.status; }), function (r) { return r.created_at; }, true).slice(0, 200).map(function (r) {
      var k = pk[r.id_karyawan] || {}, data = U.json(r.data_json, {});
      return { id: r.id, id_karyawan: r.id_karyawan, nama: k.nama, jabatan: k.jabatan, foto_url: k.foto_url, status: r.status, catatan: r.catatan, created_at: r.created_at, data: data, lama: U.pilih(k, Object.keys(data)) };
    });
  });
  aksi('kary.perubahanPutus', 'SA HR', function (ctx, p) {
    var r = D.get('Perubahan_Data', p.id); if (!r || r.status !== 'Menunggu') U.tolak('Pengajuan tidak ditemukan atau sudah diputus.');
    if (!p.setuju) U.wajib(p, ['catatan:Alasan penolakan']);
    var data = U.json(r.data_json, {}), k = D.get('Data_Karyawan', r.id_karyawan);
    if (p.setuju) { D.update(ctx, 'Data_Karyawan', r.id_karyawan, data); CC.audit(ctx, 'SETUJUI_PERUBAHAN_DATA', 'Karyawan', r.id_karyawan, U.pilih(k, Object.keys(data)), data); }
    D.update(ctx, 'Perubahan_Data', r.id, { status: p.setuju ? 'Disetujui' : 'Ditolak', catatan: U.str(p.catatan, 300), id_pemutus: ctx.u.email, tgl_putus: CC.env.waktu().ts });
    CC.beritahu(CC.emailKary(r.id_karyawan), 'Perubahan data ' + (p.setuju ? 'disetujui' : 'ditolak'), p.setuju ? 'Data profil Anda sudah diperbarui.' : 'Alasan: ' + p.catatan, '#/karyawan');
    ctx.pesan = p.setuju ? 'Perubahan diterapkan.' : 'Pengajuan ditolak.';
    return true;
  }, { tulis: true });

  /* ---------------- DOKUMEN & FOTO (Drive) ---------------- */
  var MIME_OK = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
  CC.cekBerkas = function (p, maksMB) {
    if (!p.base64) U.tolak('Berkas belum dipilih.', { berkas: 'Pilih berkas.' });
    if (!MIME_OK[p.mime]) U.tolak('Jenis berkas harus PDF, JPG, atau PNG.', { berkas: 'Hanya PDF/JPG/PNG.' });
    var bytes = Math.floor(String(p.base64).length * 0.75);
    if (bytes > (maksMB || 5) * 1048576) U.tolak('Ukuran berkas maksimal ' + (maksMB || 5) + ' MB.', { berkas: 'Maksimal ' + (maksMB || 5) + ' MB.' });
    return { nama: U.str(p.nama_file || 'berkas', 120).replace(/[^\w.\- ()]/g, '_'), bytes: bytes };
  };
  aksi('dok.unggah', 'SA HR MGR KRY', function (ctx, p) {
    var idk = p.id_karyawan || ctx.u.id_karyawan;
    if (!CC.isHR(ctx) && idk !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Hanya bisa mengunggah dokumen sendiri.');
    var k = D.get('Data_Karyawan', idk); if (!k) U.tolak('Karyawan tidak ditemukan.');
    U.wajib(p, ['jenis:Jenis dokumen']);
    var b = CC.cekBerkas(p, 5);
    var f = CC.env.simpanBerkas({ kategori: 'karyawan', karyawan: k, sub: 'Dokumen Pribadi', nama: b.nama, mime: p.mime, base64: p.base64 });
    if (f.folderKaryawan && f.folderKaryawan !== k.id_folder_drive) D.update(ctx, 'Data_Karyawan', k.id, { id_folder_drive: f.folderKaryawan });
    var r = D.insert(ctx, 'Dokumen_Karyawan', { id_karyawan: k.id, jenis: U.str(p.jenis, 40), nama_file: b.nama, file_id: f.id, file_url: f.url, ukuran: b.bytes, tgl_unggah: CC.env.waktu().tgl, tgl_berlaku: U.tglValid(p.tgl_berlaku) ? p.tgl_berlaku : '' });
    CC.audit(ctx, 'UNGGAH_DOKUMEN', 'Karyawan', k.id, '', { jenis: p.jenis, nama: b.nama });
    ctx.pesan = 'Dokumen diunggah.';
    return U.pilih(r, ['id', 'jenis', 'nama_file', 'ukuran', 'tgl_unggah', 'tgl_berlaku', 'file_url']);
  }, { tulis: true });
  aksi('dok.hapus', 'SA HR', function (ctx, p) {
    var r = D.get('Dokumen_Karyawan', p.id); if (!r) U.tolak('Dokumen tidak ditemukan.');
    if (CC.env.buangBerkas) CC.env.buangBerkas(r.file_id);
    D.remove('Dokumen_Karyawan', r.id); CC.audit(ctx, 'HAPUS_DOKUMEN', 'Karyawan', r.id_karyawan, { jenis: r.jenis, nama: r.nama_file }, '');
    ctx.pesan = 'Dokumen dihapus.'; return true;
  }, { tulis: true });
  aksi('dok.unduh', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Dokumen_Karyawan', p.id); if (!r) U.tolak('Dokumen tidak ditemukan.');
    if (!CC.isHR(ctx) && r.id_karyawan !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Dokumen pribadi hanya dapat diunduh pemiliknya dan HR.');
    var f = CC.env.bacaBerkas(r.file_id); f.nama = r.nama_file; return f;
  });
  aksi('kary.foto', 'SA HR MGR KRY', function (ctx, p) {
    var idk = p.id_karyawan || ctx.u.id_karyawan;
    if (!CC.isHR(ctx) && idk !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Hanya bisa mengganti foto sendiri.');
    var k = D.get('Data_Karyawan', idk); if (!k) U.tolak('Karyawan tidak ditemukan.');
    if (['image/jpeg', 'image/png'].indexOf(p.mime) < 0) U.tolak('Foto harus JPG atau PNG.');
    CC.cekBerkas(p, 2);
    var f = CC.env.simpanBerkas({ kategori: 'foto', karyawan: k, nama: k.nip + '.jpg', mime: p.mime, base64: p.base64, publik: true });
    D.update(ctx, 'Data_Karyawan', k.id, { foto_url: f.url });
    ctx.pesan = 'Foto profil diperbarui.'; return { foto_url: f.url };
  }, { tulis: true });

  /* ---------------- IMPOR MASSAL (FR-EMP-07) ---------------- */
  aksi('kary.import', 'SA HR', function (ctx, p) {
    var rows = (p.rows || []).slice(0, 2000), hasil = { valid: [], galat: [] }, emailSeen = {}, nipSeen = {};
    var semua = D.all('Data_Karyawan'), adaEmail = U.peta(semua, function (k) { return U.email(k.email); }), adaNip = U.peta(semua, 'nip');
    var atasanDari = U.peta(semua, function (k) { return U.email(k.email); });
    rows.forEach(function (r, i) {
      var d = {}; FIELD.forEach(function (f) { if (r[f] !== undefined && r[f] !== null) d[f] = String(r[f]).trim(); });
      if (r.email_atasan) { var at = atasanDari[U.email(r.email_atasan)]; if (at) d.id_atasan = at.id; }
      d.email = U.email(d.email); d.no_hp = U.hp08(d.no_hp);
      var e = [];
      if (!d.nama) e.push('nama kosong');
      if (!U.emailValid(d.email)) e.push('email tidak valid'); else if (adaEmail[d.email] || emailSeen[d.email]) e.push('email sudah ada');
      if (d.nip && (adaNip[d.nip] || nipSeen[d.nip])) e.push('NIP sudah ada');
      if (!U.tglValid(d.tgl_masuk)) e.push('tgl_masuk harus yyyy-mm-dd');
      if (STATUS_KEP.indexOf(d.status_kepegawaian) < 0) e.push('status_kepegawaian tidak dikenal');
      if (!d.departemen) e.push('departemen kosong');
      if (!d.jabatan) e.push('jabatan kosong');
      if (d.no_hp && !U.hpValid(d.no_hp)) e.push('no_hp tidak valid');
      if (d.status_kepegawaian === 'Kontrak' && !U.tglValid(d.tgl_kontrak_berakhir)) e.push('kontrak wajib tgl_kontrak_berakhir');
      if (e.length) hasil.galat.push({ baris: i + 2, nama: d.nama || '-', pesan: e.join(', ') });
      else { emailSeen[d.email] = 1; if (d.nip) nipSeen[d.nip] = 1; hasil.valid.push(d); }
    });
    if (!p.dryRun && hasil.valid.length) {
      hasil.valid.forEach(function (d) { CC.simpanKaryawan(ctx, d); });
      CC.audit(ctx, 'IMPOR_KARYAWAN', 'Karyawan', '', '', hasil.valid.length + ' baris');
      ctx.pesan = hasil.valid.length + ' karyawan diimpor.';
    }
    return { valid: hasil.valid.length, galat: hasil.galat, contoh: hasil.valid.slice(0, 20), disimpan: !p.dryRun };
  }, { tulis: true });
}]);
