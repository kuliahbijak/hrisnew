/* =====================================================================
 * HR-Core · Logika Umum (dipakai bersama)
 * Berkas ini identik di server (Apps Script: L_00_Umum.gs) dan di mode
 * demo peramban (js/logika/00-umum.js). Hanya memakai CC.env.* untuk
 * akses data, waktu, kunci, dan berkas — tidak ada API Google di sini.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(function (CC) {
  'use strict';
  CC.A = CC.A || {};
  CC.VERSI = '1.0.0';

  /* ------------------------------------------------------------------
   * SKEMA: 8 spreadsheet terpisah per domain (PRD §4.1)
   * teks = kolom yang wajib diformat teks (angka 0 di depan, kode)
   * log  = tabel tambah-saja (tanpa kolom standar, tidak dimuat utuh)
   * ------------------------------------------------------------------ */
  CC.SS = ['KARYAWAN', 'ABSENSI', 'CUTI', 'TRAINING', 'KINERJA', 'REKRUTMEN', 'PAYROLL', 'SISTEM'];
  CC.STD = ['created_at', 'updated_at', 'updated_by'];
  var S = {
    Data_Karyawan: ['KARYAWAN', 'id nip nama email no_hp jenis_kelamin tempat_lahir tgl_lahir status_nikah alamat nik npwp status_ptkp divisi departemen jabatan level id_atasan status_kepegawaian tgl_masuk tgl_kontrak_berakhir tgl_akhir_probation status_aktif tgl_keluar alasan_keluar id_folder_drive foto_url bank no_rekening nama_rekening id_lokasi wajib_gps'],
    Riwayat_Jabatan: ['KARYAWAN', 'id id_karyawan jenis dari ke tgl_efektif keterangan lampiran_url diterapkan'],
    Kontak_Darurat: ['KARYAWAN', 'id id_karyawan nama hubungan no_hp'],
    Dokumen_Karyawan: ['KARYAWAN', 'id id_karyawan jenis nama_file file_id file_url ukuran tgl_unggah tgl_berlaku'],
    Perubahan_Data: ['KARYAWAN', 'id id_karyawan data_json status catatan id_pemutus tgl_putus'],

    Absensi: ['ABSENSI', 'id tanggal id_karyawan id_shift jam_masuk jam_pulang status lat_masuk lng_masuk jarak_masuk lat_pulang lng_pulang jarak_pulang foto_masuk_url menit_terlambat menit_pulang_cepat sumber alasan_koreksi', { partisi: 'bulan' }],
    Jadwal_Shift: ['ABSENSI', 'id nama_shift jam_masuk jam_pulang toleransi_menit hari_kerja aktif'],
    Penugasan_Shift: ['ABSENSI', 'id id_karyawan id_shift tgl_mulai tgl_selesai'],
    Lokasi_Kantor: ['ABSENSI', 'id nama lat lng radius_meter aktif'],
    Hari_Libur: ['ABSENSI', 'id tanggal keterangan jenis'],

    Pengajuan: ['CUTI', 'id jenis id_jenis kategori id_karyawan tgl_mulai tgl_selesai durasi_hari jam_mulai jam_selesai durasi_jam_lembur alasan lampiran_url status id_approver_1 tgl_approver_1 id_approver_2 tgl_approver_2 catatan_penolakan tahun eskalasi'],
    Saldo_Cuti: ['CUTI', 'id id_karyawan tahun jatah terpakai sisa carry_over'],
    Master_Jenis_Cuti: ['CUTI', 'id nama kategori jatah_default potong_saldo butuh_lampiran batas_hari_lampiran aktif'],

    Master_Kompetensi: ['TRAINING', 'id kode nama kategori deskripsi level_1 level_2 level_3 level_4 level_5 aktif'],
    Matriks_Target: ['TRAINING', 'id jabatan level id_kompetensi level_target'],
    Penilaian_Kompetensi: ['TRAINING', 'id id_karyawan id_kompetensi level_aktual penilai tgl_penilaian sumber catatan'],
    Katalog_Training: ['TRAINING', 'id judul id_kompetensi jenis pemateri lokasi biaya kuota durasi_jam deskripsi aktif'],
    Sesi_Training: ['TRAINING', 'id id_training tgl_mulai tgl_selesai jam lokasi kuota kuota_terisi status'],
    Peserta_Training: ['TRAINING', 'id id_sesi id_karyawan status sumber pre_test post_test lulus evaluasi_penerapan skor_penerapan tgl_evaluasi id_penyetuju level_diusulkan status_level'],
    Sertifikat: ['TRAINING', 'id id_karyawan id_training nama_sertifikat penerbit file_id file_url tgl_terbit tgl_kedaluwarsa status_verifikasi id_verifikator'],
    Anggaran_Training: ['TRAINING', 'id tahun anggaran keterangan'],

    Periode_Penilaian: ['KINERJA', 'id nama jenis tgl_mulai tgl_selesai status bobot_kpi bobot_perilaku bobot_kompetensi'],
    Penilaian: ['KINERJA', 'id id_periode id_karyawan id_penilai self_skor self_catatan skor_kpi skor_perilaku skor_kompetensi skor_akhir predikat rekomendasi catatan_manager catatan_hr keputusan status tgl_self tgl_manager tgl_final'],
    Feedback_1on1: ['KINERJA', 'id id_karyawan id_manager tanggal catatan tindak_lanjut status'],

    Lowongan: ['REKRUTMEN', 'id judul divisi departemen jabatan lokasi tipe jumlah_kebutuhan deskripsi kualifikasi tgl_buka tgl_tutup status'],
    Pelamar: ['REKRUTMEN', 'id id_lowongan nama email no_hp pendidikan pengalaman domisili cv_id cv_url status_tahap tahap_maks skor tgl_lamar kode_pelacakan setuju_data id_karyawan'],
    Tahap_Seleksi: ['REKRUTMEN', 'id id_pelamar tahap skor catatan id_penilai tanggal hasil'],
    Checklist_Onboarding: ['REKRUTMEN', 'id id_karyawan item pic status tgl_selesai'],

    Komponen_Gaji: ['PAYROLL', 'id id_karyawan gaji_pokok tunjangan_tetap tunjangan_tidak_tetap uang_makan_per_hari uang_transport_per_hari ikut_bpjs_kes ikut_bpjs_tk'],
    Master_Komponen: ['PAYROLL', 'id nama jenis sifat kena_pajak'],
    Kasbon: ['PAYROLL', 'id id_karyawan total cicilan_per_bulan sisa status tgl_mulai keterangan'],
    Periode_Payroll: ['PAYROLL', 'id bulan tahun status diproses_oleh tgl_proses progres total_karyawan total_biaya kasbon_diterapkan catatan'],
    Rekap_Gaji_Bulanan: ['PAYROLL', 'id id_periode id_karyawan nip nama departemen jabatan hari_kerja hari_hadir menit_terlambat hari_alpa jam_lembur gaji_pokok tunjangan_tetap tunjangan_tidak_tetap total_tunjangan uang_makan uang_transport upah_lembur bruto potongan_terlambat potongan_alpa potongan_kasbon bpjs_kes_kry bpjs_tk_kry bpjs_kes_prs bpjs_tk_prs bpjs_karyawan bpjs_perusahaan pph21 kategori_ter tarif_ter gaji_bersih anomali slip_file_id status_slip'],
    Parameter_Pajak_BPJS: ['PAYROLL', 'id nama_parameter nilai berlaku_mulai keterangan'],

    Master_Struktur: ['SISTEM', 'id tipe nama induk urutan aktif'],
    Akun_Pengguna: ['SISTEM', 'id email id_karyawan nama peran status_aktif terakhir_login sandi_hash sandi_salt'],
    Pengumuman: ['SISTEM', 'id judul isi kategori tgl_terbit tgl_berakhir lampiran_url penting'],
    Pustaka_Kebijakan: ['SISTEM', 'id judul kategori deskripsi file_id file_url versi wajib_baca'],
    Konfirmasi_Baca: ['SISTEM', 'id id_kebijakan email waktu', { log: true }],
    Pengaturan_Umum: ['SISTEM', 'id nilai keterangan'],
    Notifikasi: ['SISTEM', 'id id_penerima judul pesan tautan dibaca waktu', { log: true }],
    Audit_Log: ['SISTEM', 'id waktu id_pengguna aksi modul id_objek nilai_sebelum nilai_sesudah', { log: true }],
    Antrean_Kerja: ['SISTEM', 'id jenis ref_id data status percobaan pesan dibuat selesai'],
    AntrianNotif: ['SISTEM', 'id kanal tujuan nama_penerima subjek pesan event ref_id blast_id status percobaan respon dibuat dikirim', { log: true }],
    BlastWA: ['SISTEM', 'id judul pesan sasaran total terkirim gagal ukuran_batch jeda status dibuat_oleh tanggal selesai'],
    CRM_Kontak: ['SISTEM', 'id nama email no_wa segmen sumber ref_id tag status_wa cek_wa email_valid opt_out catatan jumlah_pesan terakhir_dihubungi info'],
    CRM_Interaksi: ['SISTEM', 'id id_kontak kanal arah ringkasan ref_id oleh tanggal', { log: true }]
  };
  var TEKS = { nip: 1, no_hp: 1, nik: 1, npwp: 1, no_rekening: 1, no_wa: 1, tujuan: 1, kode_pelacakan: 1, tanggal: 1, tgl_mulai: 1, tgl_selesai: 1, jam_masuk: 1, jam_pulang: 1, jam_mulai: 1, jam_selesai: 1, jam: 1, id: 1, kode: 1, nilai: 1, bulan: 1 };
  CC.SKEMA = {};
  Object.keys(S).forEach(function (t) {
    var s = S[t], o = s[2] || {}, cols = s[1].split(' ');
    if (!o.log) cols = cols.concat(CC.STD);
    CC.SKEMA[t] = { ss: s[0], cols: cols, log: !!o.log, partisi: o.partisi || '', teks: cols.filter(function (c) { return TEKS[c]; }) };
  });
  /* Nama tab Absensi dipartisi per bulan: Absensi_202612 */
  CC.tabAbs = function (tgl) { return 'Absensi_' + String(tgl).slice(0, 7).replace('-', ''); };
  CC.skemaDari = function (tab) { return CC.SKEMA[tab] || CC.SKEMA[String(tab).replace(/_\d{6}$/, '')] || null; };

  /* ------------------------------------------------------------------
   * PERAN & MENU
   * SA = Superadmin/HR Admin utama, HR = HR Admin, MGR = Manager, KRY = Karyawan
   * ------------------------------------------------------------------ */
  CC.PERAN = { SA: 'Superadmin', HR: 'HR Admin', MGR: 'Manager', KRY: 'Karyawan' };
  CC.MENU = [
    { id: 'dashboard', label: 'Dashboard', ikon: 'grid', peran: 'SA HR MGR KRY' },
    { id: 'karyawan', label: 'Data Karyawan', ikon: 'users', peran: 'SA HR MGR KRY', labelKry: 'Profil Saya' },
    { id: 'rekrutmen', label: 'Rekrutmen', ikon: 'user-search', peran: 'SA HR MGR' },
    { id: 'absensi', label: 'Absensi', ikon: 'clock', peran: 'SA HR MGR KRY' },
    { id: 'cuti', label: 'Cuti/Izin/Lembur', ikon: 'calendar-check', peran: 'SA HR MGR KRY' },
    { id: 'training', label: 'Training & Kompetensi', ikon: 'school', peran: 'SA HR MGR KRY' },
    { id: 'kinerja', label: 'Kinerja', ikon: 'trend', peran: 'SA HR MGR KRY' },
    { id: 'payroll', label: 'Penggajian', ikon: 'wallet', peran: 'SA HR', labelKry: 'Slip Gaji' },
    { id: 'slip', label: 'Slip Gaji', ikon: 'wallet', peran: 'MGR KRY' },
    { id: 'laporan', label: 'Laporan', ikon: 'chart', peran: 'SA HR MGR' },
    { id: 'info', label: 'Pengumuman & Kebijakan', ikon: 'megaphone', peran: 'SA HR MGR KRY' },
    { id: 'notifwa', label: 'WhatsApp & Notifikasi', ikon: 'whatsapp', peran: 'SA HR' },
    { id: 'crm', label: 'CRM Kontak', ikon: 'contacts', peran: 'SA HR' },
    { id: 'pengaturan', label: 'Pengaturan', ikon: 'settings', peran: 'SA HR' }
  ];
  CC.punya = function (u, roles) {
    if (!roles) return true;
    var r = typeof roles === 'string' ? roles.split(' ') : roles;
    return r.indexOf(u.role) > -1;
  };
  CC.isHR = function (ctx) { return ctx.u && (ctx.u.role === 'SA' || ctx.u.role === 'HR'); };
  CC.isSA = function (ctx) { return ctx.u && ctx.u.role === 'SA'; };
  CC.menuUntuk = function (role) {
    return CC.MENU.filter(function (m) { return m.peran.split(' ').indexOf(role) > -1; })
      .map(function (m) { return { id: m.id, label: role === 'KRY' && m.labelKry ? m.labelKry : m.label, ikon: m.ikon }; });
  };

  /* ------------------------------------------------------------------
   * UTILITAS
   * ------------------------------------------------------------------ */
  var U = CC.u = {};
  U.galat = function (code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields || null; return e; };
  U.tolak = function (message, fields) { throw U.galat('VALIDATION', message, fields); };
  U.str = function (v, maks) { v = v == null ? '' : String(v).trim(); return maks ? v.slice(0, maks) : v; };
  U.num = function (v, def) { var n = Number(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) && String(v).trim() !== '' ? n : (def === undefined ? 0 : def); };
  U.bul = function (v) { return Math.round(Number(v) || 0); };
  U.ya = function (v) { return v === true || v === 1 || /^(ya|y|true|1|aktif|on)$/i.test(String(v)); };
  U.email = function (v) { return U.str(v).toLowerCase(); };
  U.emailValid = function (v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(U.str(v)); };
  U.hp08 = function (v) {
    var s = String(v == null ? '' : v).trim().replace(/\.0+$/, '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
    if (!s) return '';
    if (s.indexOf('62') === 0) s = '0' + s.substring(2); else if (s.indexOf('8') === 0) s = '0' + s;
    return s;
  };
  U.hp62 = function (v) { var s = U.hp08(v); return s ? (s[0] === '0' ? '62' + s.substring(1) : s) : ''; };
  U.hpValid = function (v) { return /^08\d{8,12}$/.test(U.hp08(v)); };
  U.tglValid = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(U.ms(v)); };
  U.jamValid = function (v) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')); };
  U.pad = function (n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; };
  /* tanggal 'yyyy-MM-dd' dihitung di UTC agar sama di server & peramban */
  U.ms = function (t) { var p = String(t).slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); };
  U.dariMs = function (ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + U.pad(d.getUTCMonth() + 1) + '-' + U.pad(d.getUTCDate()); };
  U.tambahHari = function (t, n) { return U.dariMs(U.ms(t) + n * 86400000); };
  U.selisihHari = function (a, b) { return Math.round((U.ms(b) - U.ms(a)) / 86400000); };
  U.hari = function (t) { return new Date(U.ms(t)).getUTCDay(); };          // 0=Minggu
  U.rentang = function (a, b) { var r = [], t = a, n = 0; while (t <= b && n < 400) { r.push(t); t = U.tambahHari(t, 1); n++; } return r; };
  U.bulanIni = function (t) { return String(t).slice(0, 7); };
  U.awalBulan = function (ym) { return ym + '-01'; };
  U.akhirBulan = function (ym) { var p = ym.split('-'), d = new Date(Date.UTC(+p[0], +p[1], 0)); return U.dariMs(d.getTime()); };
  U.tambahBulan = function (ym, n) { var p = ym.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1 + n, 1)); return d.getUTCFullYear() + '-' + U.pad(d.getUTCMonth() + 1); };
  U.menit = function (j) { if (!j) return 0; var p = String(j).split(':'); return (+p[0]) * 60 + (+p[1] || 0); };
  U.jamDari = function (m) { m = ((m % 1440) + 1440) % 1440; return U.pad(Math.floor(m / 60)) + ':' + U.pad(m % 60); };
  U.BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  U.BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  U.HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  U.tglIndo = function (t) { if (!t) return '-'; var p = String(t).slice(0, 10).split('-'); return +p[2] + ' ' + U.BLN[+p[1] - 1] + ' ' + p[0]; };
  U.namaBulan = function (ym) { var p = String(ym).split('-'); return U.BULAN[+p[1] - 1] + ' ' + p[0]; };
  U.rupiah = function (n) { n = Math.round(Number(n) || 0); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '-Rp ' : 'Rp ') + s; };
  U.jarak = function (lat1, lng1, lat2, lng2) {          // haversine, meter
    var R = 6371000, r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };
  U.pilih = function (o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; }); return r; };
  U.kelompok = function (arr, f) { var m = {}; arr.forEach(function (x) { var k = typeof f === 'function' ? f(x) : x[f]; (m[k] = m[k] || []).push(x); }); return m; };
  U.peta = function (arr, f) { var m = {}; arr.forEach(function (x) { m[typeof f === 'function' ? f(x) : x[f || 'id']] = x; }); return m; };
  U.hitung = function (arr, f) { var m = {}; arr.forEach(function (x) { var k = typeof f === 'function' ? f(x) : x[f]; m[k] = (m[k] || 0) + 1; }); return m; };
  U.persen = function (a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; };
  U.urut = function (arr, f, turun) { return arr.slice().sort(function (a, b) { var x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (turun ? -1 : 1); }); };
  U.inisial = function (n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (s) { return s[0]; }).join('').toUpperCase(); };
  U.json = function (s, def) { try { return s ? JSON.parse(s) : def; } catch (e) { return def; } };
  U.wajib = function (p, daftar) {
    var f = {};
    daftar.forEach(function (k) { var nama = k.split(':'), v = p[nama[0]]; if (v === undefined || v === null || String(v).trim() === '') f[nama[0]] = (nama[1] || nama[0]) + ' wajib diisi.'; });
    if (Object.keys(f).length) throw U.galat('VALIDATION', 'Lengkapi isian yang wajib.', f);
  };
  /* bersihkan masukan: trim, batas panjang (pencegahan XSS dilakukan saat menampilkan; injeksi formula dicegah mesin DB) */
  U.bersih = function (p, keys, maks) {
    var o = {};
    keys.forEach(function (k) { if (p[k] !== undefined) o[k] = typeof p[k] === 'string' ? p[k].trim().slice(0, maks || 2000) : p[k]; });
    return o;
  };

  /* ------------------------------------------------------------------
   * AKSES DATA (dibungkus agar logika tidak tahu adaptor)
   * ------------------------------------------------------------------ */
  var D = CC.db = {
    all: function (t) { return CC.env.db.all(t); },
    get: function (t, id) { return CC.env.db.get(t, id); },
    where: function (t, f) { return CC.env.db.all(t).filter(f); },
    one: function (t, f) { var r = CC.env.db.all(t); for (var i = 0; i < r.length; i++) if (f(r[i])) return r[i]; return null; },
    insert: function (ctx, t, row) {
      var w = CC.env.waktu().ts, s = CC.skemaDari(t);
      if (!row.id) row.id = CC.env.uuid();
      if (s && !s.log) { row.created_at = w; row.updated_at = w; row.updated_by = ctx && ctx.u ? ctx.u.email : 'sistem'; }
      CC.env.db.insert(t, [row]); return row;
    },
    insertBanyak: function (ctx, t, rows) {
      var w = CC.env.waktu().ts, s = CC.skemaDari(t), by = ctx && ctx.u ? ctx.u.email : 'sistem';
      rows.forEach(function (row) { if (!row.id) row.id = CC.env.uuid(); if (s && !s.log) { row.created_at = w; row.updated_at = w; row.updated_by = by; } });
      if (rows.length) CC.env.db.insert(t, rows); return rows;
    },
    update: function (ctx, t, id, patch) {
      var s = CC.skemaDari(t);
      if (s && !s.log) { patch.updated_at = CC.env.waktu().ts; patch.updated_by = ctx && ctx.u ? ctx.u.email : 'sistem'; }
      CC.env.db.update(t, id, patch); return CC.env.db.get(t, id);
    },
    upsert: function (ctx, t, row) { return D.get(t, row.id) ? D.update(ctx, t, row.id, row) : D.insert(ctx, t, row); },
    remove: function (t, id) { CC.env.db.remove(t, id); },
    append: function (t, rows) { rows.forEach(function (r) { if (!r.id) r.id = CC.env.uuid(); }); CC.env.db.append(t, rows); },
    tail: function (t, n) { return CC.env.db.tail(t, n); },
    updateLog: function (t, row, patch) { CC.env.db.updateLog(t, row, patch); Object.keys(patch).forEach(function (k) { row[k] = patch[k]; }); }
  };

  /* Pengaturan umum (key/value) — dibaca sekali per eksekusi */
  CC.SETELAN_DEFAULT = {
    NAMA_PERUSAHAAN: 'Perusahaan Anda', LOGO_URL: '', ALAMAT_PERUSAHAAN: '', ZONA: 'WIB',
    FORMAT_NIP: 'EMP-{TAHUN}{URUT4}', NIP_URUT: '0', SLIP_EMAIL: 'YA',
    GPS_WAJIB: 'YA', SELFIE_AKTIF: 'TIDAK', SELFIE_WAJIB: 'TIDAK', RADIUS_DEFAULT: '150',
    CUTI_JATAH_DEFAULT: '12', CUTI_CARRY_MAKS: '5', SAKIT_BATAS_TANPA_SURAT: '1',
    LEMBUR_MAKS_HARI: '4', LEMBUR_MAKS_MINGGU: '18', ESKALASI_JAM: '24',
    PENGINGAT_KONTRAK_HARI: '30,60', PENGINGAT_SERTIFIKAT_HARI: '30',
    SESI_JAM: '24', LOGIN_EMAIL_AKTIF: 'YA', LOGIN_GOOGLE_AKTIF: 'YA',
    PORTAL_KARIER_AKTIF: 'YA', LAMARAN_MAKS_PER_EMAIL: '3', RETENSI_PELAMAR_BULAN: '12',
    PAYROLL_BATCH: '40', TEMPLATE_SLIP_ID: '',
    NOTIF_WA_AKTIF: 'TIDAK', NOTIF_EMAIL_AKTIF: 'TIDAK', NOTIF_MATRIKS: '', WA_BATCH_DEFAULT: '20', WA_JEDA_DETIK: '5',
    WA_DETEKSI_OTOMATIS: 'YA', EMAIL_NAMA_PENGIRIM: 'HR-Core', APP_URL: '', CRM_SYNC_MENIT: '30',
    TEMPLATE_EMAIL_PELAMAR: ''
  };
  CC.set = function (k, def) {
    if (!CC._SET) { CC._SET = {}; D.all('Pengaturan_Umum').forEach(function (r) { CC._SET[r.id] = r.nilai; }); }
    var v = CC._SET[k];
    if (v === undefined || v === null || v === '') v = CC.SETELAN_DEFAULT[k];
    return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : String(v);
  };
  CC.setSimpan = function (ctx, k, v) {
    v = v == null ? '' : String(v);
    if (D.get('Pengaturan_Umum', k)) D.update(ctx, 'Pengaturan_Umum', k, { nilai: v }); else D.insert(ctx, 'Pengaturan_Umum', { id: k, nilai: v, keterangan: '' });
    if (CC._SET) CC._SET[k] = v;
  };

  /* ------------------------------------------------------------------
   * LINGKUP DATA (tim langsung via id_atasan) — dicek di server
   * ------------------------------------------------------------------ */
  CC.karyAktif = function () { return D.all('Data_Karyawan').filter(function (k) { return k.status_aktif !== 'Tidak'; }); };
  CC.timDari = function (idk) { return D.all('Data_Karyawan').filter(function (k) { return k.id_atasan && k.id_atasan === idk; }).map(function (k) { return k.id; }); };
  CC.lingkup = function (ctx) {          // null = semua; selain itu peta id_karyawan yang boleh dilihat
    if (CC.isHR(ctx)) return null;
    var m = {}; if (ctx.u.id_karyawan) m[ctx.u.id_karyawan] = 1;
    if (ctx.u.role === 'MGR') CC.timDari(ctx.u.id_karyawan).forEach(function (id) { m[id] = 1; });
    return m;
  };
  CC.boleh = function (ctx, idk) { var l = CC.lingkup(ctx); return !l || !!l[idk]; };
  CC.wajibBoleh = function (ctx, idk) { if (!CC.boleh(ctx, idk)) throw U.galat('FORBIDDEN', 'Data karyawan ini di luar wewenang Anda.'); };
  CC.saring = function (ctx, rows, kolom) { var l = CC.lingkup(ctx); kolom = kolom || 'id_karyawan'; return l ? rows.filter(function (r) { return l[r[kolom]]; }) : rows; };
  CC.adalahAtasan = function (ctx, idk) { var k = D.get('Data_Karyawan', idk); return !!(k && ctx.u.id_karyawan && k.id_atasan === ctx.u.id_karyawan); };
  CC.ringkasKary = function (k) {
    if (!k) return null;
    return { id: k.id, nip: k.nip, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, divisi: k.divisi, foto_url: k.foto_url, email: k.email, status_kepegawaian: k.status_kepegawaian, status_aktif: k.status_aktif, id_atasan: k.id_atasan, tgl_masuk: k.tgl_masuk, level: k.level };
  };
  CC.petaKary = function () { return U.peta(D.all('Data_Karyawan')); };

  /* ------------------------------------------------------------------
   * AUDIT, NOTIFIKASI DALAM APLIKASI
   * ------------------------------------------------------------------ */
  var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|api[_-]?key|hash|salt|authorization|otp|pin|no_rekening)/i;
  CC.redaksi = function (o, d) {
    d = d || 0;
    if (o === null || typeof o !== 'object' || d > 4) return o;
    if (Array.isArray(o)) return o.map(function (x) { return CC.redaksi(x, d + 1); });
    var out = {};
    Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : CC.redaksi(o[k], d + 1); });
    return out;
  };
  CC.audit = function (ctx, aksi, modul, idObjek, sebelum, sesudah) {
    var ring = function (v) { if (v === undefined || v === null || v === '') return ''; var s = typeof v === 'string' ? v : JSON.stringify(CC.redaksi(v)); return s.length > 1500 ? s.slice(0, 1497) + '…' : s; };
    D.append('Audit_Log', [{ waktu: CC.env.waktu().ts, id_pengguna: ctx && ctx.u ? ctx.u.email : 'sistem', aksi: aksi, modul: modul, id_objek: idObjek || '', nilai_sebelum: ring(sebelum), nilai_sesudah: ring(sesudah) }]);
  };
  CC.emailHR = function () {
    return D.all('Akun_Pengguna').filter(function (a) { return (a.peran === 'SA' || a.peran === 'HR') && a.status_aktif !== 'Tidak'; }).map(function (a) { return a.email; });
  };
  CC.emailKary = function (idk) { var k = D.get('Data_Karyawan', idk); return k ? U.email(k.email) : ''; };
  /* kepada: email | [email] | 'HR' */
  CC.beritahu = function (kepada, judul, pesan, tautan) {
    var daftar = kepada === 'HR' ? CC.emailHR() : [].concat(kepada || []);
    var w = CC.env.waktu().ts, seen = {};
    var rows = daftar.filter(function (e) { e = U.email(e); if (!e || seen[e]) return false; seen[e] = 1; return true; })
      .map(function (e) { return { id_penerima: U.email(e), judul: U.str(judul, 140), pesan: U.str(pesan, 500), tautan: tautan || '', dibaca: '', waktu: w }; });
    if (rows.length) D.append('Notifikasi', rows);
  };

  /* ------------------------------------------------------------------
   * DISPATCHER: token → peran → jalankan → (kunci untuk tulis)
   * ------------------------------------------------------------------ */
  CC.handle = function (req) {
    var a = CC.A[req.action];
    if (!a) return { ok: false, error: { code: 'NOT_FOUND', message: 'Aksi tidak dikenal: ' + req.action } };
    var ctx = { p: req.payload || {}, u: null, sesi: {}, action: req.action };
    CC._SET = null;
    try {
      if (!a.publik) {
        var u = CC.env.verifikasi(req.token, ctx.sesi);
        if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi Anda berakhir. Silakan masuk lagi.' } };
        if (a.roles && !CC.punya(u, a.roles)) return { ok: false, error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke fitur ini.' } };
        ctx.u = u;
      }
      var jalan = function () { CC._SET = null; return a.fn(ctx, ctx.p); };
      var data = a.tulis ? CC.env.kunci(jalan) : jalan();
      var res = { ok: true, data: data === undefined ? null : data };
      if (ctx.pesan) res.message = ctx.pesan;
      if (ctx.sesi.tokenBaru) res.tokenBaru = ctx.sesi.tokenBaru;
      return res;
    } catch (e) {
      var res2 = { ok: false, error: { code: e.code || 'SERVER', message: e.message || String(e), fields: e.fields || null } };
      if (!e.code && CC.env.log) CC.env.log('GALAT ' + req.action + ': ' + (e.stack || e.message));
      return res2;
    }
  };
  /* daftar aksi: CC.aksi('kary.list', 'SA HR MGR', fn, {tulis:true}) */
  /* modul lain mendaftar lewat CC._modul agar urutan berkas di Apps Script bebas */
  CC.siapkan = function () {
    if (CC._siap) return; CC._siap = true;
    (CC._modul || []).slice().sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).forEach(function (m) { m[1](CC); });
  };
  CC.aksi = function (nama, roles, fn, o) { o = o || {}; CC.A[nama] = { roles: roles, fn: fn, tulis: !!o.tulis, publik: !!o.publik, berat: !!o.berat }; };
})(CC);
