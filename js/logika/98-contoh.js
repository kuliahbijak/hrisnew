/* =====================================================================
 * HR-Core · Data awal (master) dan data contoh untuk uji coba/mode demo.
 * seedMaster: dipanggil setupAppEnvironment (aman diulang, hanya mengisi
 * tabel yang masih kosong). dataContoh: hanya bila Data_Karyawan kosong.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['98-contoh', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db;
  function kosong(t) { return !D.all(t).length; }
  var LEVEL = ['', 'Belum menunjukkan perilaku dasar', 'Menunjukkan perilaku dasar dengan bimbingan', 'Mandiri dan konsisten', 'Menjadi rujukan dan membimbing orang lain', 'Ahli: membangun standar di organisasi'];

  CC.seedMaster = function (ctx, o) {
    o = o || {}; var thn = Number(CC.env.waktu().tgl.slice(0, 4)), n = {};
    if (!D.get('Pengaturan_Umum', 'NAMA_PERUSAHAAN')) CC.setSimpan(ctx, 'NAMA_PERUSAHAAN', o.nama || 'Perusahaan Anda');
    if (kosong('Master_Struktur')) {
      var st = [];
      ['Operasional', 'Bisnis', 'Korporat'].forEach(function (x, i) { st.push({ tipe: 'divisi', nama: x, induk: '', urutan: i + 1, aktif: 'Ya' }); });
      [['Engineering', 'Operasional'], ['Produk', 'Operasional'], ['Pemasaran', 'Bisnis'], ['Penjualan', 'Bisnis'], ['HR', 'Korporat'], ['Keuangan', 'Korporat']].forEach(function (x, i) { st.push({ tipe: 'departemen', nama: x[0], induk: x[1], urutan: i + 1, aktif: 'Ya' }); });
      ['Staff', 'Senior Staff', 'Supervisor', 'Manager', 'Software Engineer', 'Product Designer', 'Data Analyst', 'HR Generalist', 'Finance Analyst', 'Marketing Specialist', 'Sales Executive', 'Engineering Manager', 'HR Manager'].forEach(function (x, i) { st.push({ tipe: 'jabatan', nama: x, induk: '', urutan: i + 1, aktif: 'Ya' }); });
      ['L1 Staff', 'L2 Senior', 'L3 Supervisor', 'L4 Manager', 'L5 Direktur'].forEach(function (x, i) { st.push({ tipe: 'level', nama: x, induk: '', urutan: i + 1, aktif: 'Ya' }); });
      D.insertBanyak(ctx, 'Master_Struktur', st); n.struktur = st.length;
    }
    if (kosong('Master_Jenis_Cuti')) {
      D.insertBanyak(ctx, 'Master_Jenis_Cuti', [
        { id: 'CT', nama: 'Cuti Tahunan', kategori: 'Cuti', jatah_default: 12, potong_saldo: 'Ya', butuh_lampiran: 'Tidak', batas_hari_lampiran: 0, aktif: 'Ya' },
        { id: 'SK', nama: 'Sakit', kategori: 'Sakit', jatah_default: 0, potong_saldo: 'Tidak', butuh_lampiran: 'Ya', batas_hari_lampiran: 1, aktif: 'Ya' },
        { id: 'IM', nama: 'Izin Khusus — Menikah', kategori: 'Izin', jatah_default: 3, potong_saldo: 'Tidak', butuh_lampiran: 'Tidak', batas_hari_lampiran: 0, aktif: 'Ya' },
        { id: 'ID', nama: 'Izin Khusus — Duka', kategori: 'Izin', jatah_default: 2, potong_saldo: 'Tidak', butuh_lampiran: 'Tidak', batas_hari_lampiran: 0, aktif: 'Ya' },
        { id: 'IP', nama: 'Izin Pribadi', kategori: 'Izin', jatah_default: 0, potong_saldo: 'Ya', butuh_lampiran: 'Tidak', batas_hari_lampiran: 0, aktif: 'Ya' },
        { id: 'CM', nama: 'Cuti Melahirkan', kategori: 'Cuti', jatah_default: 90, potong_saldo: 'Tidak', butuh_lampiran: 'Ya', batas_hari_lampiran: 0, aktif: 'Ya' },
        { id: 'LB', nama: 'Lembur', kategori: 'Lembur', jatah_default: 0, potong_saldo: 'Tidak', butuh_lampiran: 'Tidak', batas_hari_lampiran: 0, aktif: 'Ya' }
      ]); n.jenisCuti = 7;
    }
    if (kosong('Jadwal_Shift')) D.insertBanyak(ctx, 'Jadwal_Shift', [
      { id: 'REG', nama_shift: 'Shift Reguler', jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10, hari_kerja: '1,2,3,4,5', aktif: 'Ya' },
      { id: 'PGI', nama_shift: 'Shift Pagi', jam_masuk: '06:00', jam_pulang: '14:00', toleransi_menit: 5, hari_kerja: '1,2,3,4,5,6', aktif: 'Ya' },
      { id: 'SNG', nama_shift: 'Shift Siang', jam_masuk: '14:00', jam_pulang: '22:00', toleransi_menit: 5, hari_kerja: '1,2,3,4,5,6', aktif: 'Ya' }]);
    if (kosong('Lokasi_Kantor')) D.insert(ctx, 'Lokasi_Kantor', { id: 'PUSAT', nama: 'Kantor Pusat (ubah koordinat!)', lat: -6.2088, lng: 106.8456, radius_meter: 150, aktif: 'Ya' });
    if (kosong('Master_Kompetensi')) {
      D.insertBanyak(ctx, 'Master_Kompetensi', [['INT-01', 'Integritas', 'Inti'], ['INT-02', 'Orientasi Pelanggan', 'Inti'], ['TEK-01', 'Analitik Data', 'Teknis'], ['TEK-02', 'Arsitektur Sistem', 'Teknis'], ['TEK-03', 'Manajemen Proyek', 'Teknis'], ['PRL-01', 'Komunikasi', 'Perilaku'], ['PRL-02', 'Kepemimpinan', 'Perilaku'], ['PRL-03', 'Kerja Sama Tim', 'Perilaku']]
        .map(function (x) { return { id: x[0], kode: x[0], nama: x[1], kategori: x[2], deskripsi: 'Kompetensi ' + x[1].toLowerCase(), level_1: LEVEL[1], level_2: LEVEL[2], level_3: LEVEL[3], level_4: LEVEL[4], level_5: LEVEL[5], aktif: 'Ya' }; }));
    }
    if (kosong('Hari_Libur')) {
      var lib = []; [thn, thn + 1].forEach(function (t) { [['01-01', 'Tahun Baru Masehi'], ['05-01', 'Hari Buruh Internasional'], ['06-01', 'Hari Lahir Pancasila'], ['08-17', 'Hari Kemerdekaan RI'], ['12-25', 'Hari Raya Natal']].forEach(function (x) { lib.push({ id: t + '-' + x[0], tanggal: t + '-' + x[0], keterangan: x[1], jenis: 'Nasional' }); }); });
      D.insertBanyak(ctx, 'Hari_Libur', lib);
    }
    if (kosong('Parameter_Pajak_BPJS')) D.insertBanyak(ctx, 'Parameter_Pajak_BPJS', Object.keys(CC.PARAM_DEFAULT).map(function (k) { return { nama_parameter: k, nilai: String(CC.PARAM_DEFAULT[k][0]), berlaku_mulai: '2024-01-01', keterangan: CC.PARAM_DEFAULT[k][1] + ' (nilai awal — verifikasi)' }; }));
    if (kosong('Master_Komponen')) D.insertBanyak(ctx, 'Master_Komponen', [['Gaji Pokok', 'Pendapatan', 'Tetap', 'Ya'], ['Tunjangan Tetap', 'Pendapatan', 'Tetap', 'Ya'], ['Tunjangan Tidak Tetap', 'Pendapatan', 'Variabel', 'Ya'], ['Uang Makan', 'Pendapatan', 'Variabel', 'Ya'], ['Uang Transport', 'Pendapatan', 'Variabel', 'Ya'], ['Upah Lembur', 'Pendapatan', 'Variabel', 'Ya'], ['BPJS Karyawan', 'Potongan', 'Tetap', 'Tidak'], ['PPh 21', 'Potongan', 'Variabel', 'Tidak'], ['Kasbon', 'Potongan', 'Variabel', 'Tidak'], ['Potongan Keterlambatan', 'Potongan', 'Variabel', 'Tidak']].map(function (x) { return { nama: x[0], jenis: x[1], sifat: x[2], kena_pajak: x[3] }; }));
    if (o.emailPemilik && !CC.akunDariEmail(o.emailPemilik)) { CC.buatAkun(ctx, o.emailPemilik, '', o.namaPemilik || 'Pemilik', 'SA'); n.akunSA = o.emailPemilik; }
    return n;
  };

  /* ---------------- DATA CONTOH ---------------- */
  CC.dataContoh = function (ctx, o) {
    o = o || {};
    if (D.all('Data_Karyawan').length) return { lewati: 'Data karyawan sudah ada.' };
    var seed = 20261210, acak = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    var pilih = function (arr) { return arr[Math.floor(acak() * arr.length)]; };
    var hari = CC.env.waktu().tgl, thn = Number(hari.slice(0, 4)), domain = o.domain || 'contoh.co.id';
    var orang = [
      ['Olivia Rahmawati', 'P', 'HR', 'HR Manager', 'L4 Manager', 'Tetap', '2019-03-11', null, 'SA'],
      ['Budi Santoso', 'L', 'Engineering', 'Engineering Manager', 'L4 Manager', 'Tetap', '2020-01-06', null, 'MGR'],
      ['Siti Nurhaliza', 'P', 'Produk', 'Manager', 'L4 Manager', 'Tetap', '2020-07-13', null, 'MGR'],
      ['Andi Wijaya', 'L', 'Engineering', 'Software Engineer', 'L2 Senior', 'Tetap', '2021-02-01', 1, 'KRY'],
      ['Dewi Lestari', 'P', 'HR', 'HR Generalist', 'L1 Staff', 'Tetap', '2022-04-18', 0, 'HR'],
      ['Rizky Pratama', 'L', 'Keuangan', 'Finance Analyst', 'L1 Staff', 'Kontrak', '2024-05-02', 0, 'KRY'],
      ['Nadia Kusuma', 'P', 'Produk', 'Product Designer', 'L2 Senior', 'Tetap', '2022-09-05', 2, 'KRY'],
      ['Dimas Saputra', 'L', 'Engineering', 'Software Engineer', 'L1 Staff', 'Kontrak', '2025-01-13', 1, 'KRY'],
      ['Rina Wijayanti', 'P', 'Pemasaran', 'Marketing Specialist', 'L1 Staff', 'Tetap', '2023-03-20', 2, 'KRY'],
      ['Arif Hidayat', 'L', 'Penjualan', 'Sales Executive', 'L1 Staff', 'Kontrak', '2024-08-01', 2, 'KRY'],
      ['Citra Lestari', 'P', 'Produk', 'Data Analyst', 'L1 Staff', 'Probation', U.tambahHari(hari, -75), 2, 'KRY'],
      ['Bima Pratama', 'L', 'Engineering', 'Software Engineer', 'L1 Staff', 'Probation', U.tambahHari(hari, -20), 1, 'KRY'],
      ['Sari Wulandari', 'P', 'Pemasaran', 'Marketing Specialist', 'L1 Staff', 'Magang', U.tambahHari(hari, -40), 2, 'KRY'],
      ['Kevin Tanuwijaya', 'L', 'Keuangan', 'Finance Analyst', 'L2 Senior', 'Tetap', '2021-11-08', 0, 'KRY']
    ];
    var div = { Engineering: 'Operasional', Produk: 'Operasional', Pemasaran: 'Bisnis', Penjualan: 'Bisnis', HR: 'Korporat', Keuangan: 'Korporat' };
    var ids = [], kary = [];
    orang.forEach(function (x, i) {
      var email = x[0].toLowerCase().split(' ')[0] + '.' + x[0].toLowerCase().split(' ')[1] + '@' + domain;
      var k = { id: 'K' + U.pad(i + 1, 3), nip: 'EMP-' + x[6].slice(0, 4) + U.pad(i + 1, 4), nama: x[0], email: email, no_hp: '0812' + U.pad(Math.floor(acak() * 1e8), 8), jenis_kelamin: x[1] === 'L' ? 'Laki-laki' : 'Perempuan', tempat_lahir: pilih(['Jakarta', 'Bandung', 'Surabaya', 'Bogor', 'Yogyakarta']), tgl_lahir: (1985 + Math.floor(acak() * 15)) + '-' + U.pad(1 + Math.floor(acak() * 12)) + '-' + U.pad(1 + Math.floor(acak() * 27)), status_nikah: pilih(['Menikah', 'Belum Menikah']), alamat: 'Jl. Contoh No. ' + (i + 10) + ', Jakarta', nik: '3201' + U.pad(Math.floor(acak() * 1e12), 12), npwp: '', status_ptkp: pilih(['TK/0', 'K/0', 'K/1', 'K/2', 'TK/1']), divisi: div[x[2]], departemen: x[2], jabatan: x[3], level: x[4], id_atasan: x[7] === null ? '' : 'K' + U.pad(x[7] + 1, 3), status_kepegawaian: x[5], tgl_masuk: x[6], tgl_kontrak_berakhir: x[5] === 'Kontrak' ? U.tambahHari(hari, 20 + i * 9) : (x[5] === 'Magang' ? U.tambahHari(hari, 50) : ''), tgl_akhir_probation: x[5] === 'Probation' ? U.tambahHari(x[6], 90) : '', status_aktif: 'Ya', tgl_keluar: '', alasan_keluar: '', id_folder_drive: '', foto_url: '', bank: pilih(['BCA', 'Mandiri', 'BNI', 'BRI']), no_rekening: String(Math.floor(1e9 + acak() * 8e9)), nama_rekening: x[0], id_lokasi: '', wajib_gps: '' };
      kary.push(k); ids.push(k.id);
      D.insert(ctx, 'Akun_Pengguna', { id: 'A' + U.pad(i + 1, 3), email: email, id_karyawan: k.id, nama: k.nama, peran: x[8], status_aktif: 'Ya', terakhir_login: '', sandi_hash: o.hashDemo || '', sandi_salt: o.saltDemo || '' });
    });
    D.insertBanyak(ctx, 'Data_Karyawan', kary);
    kary.forEach(function (k) { CC.saldoAwal(ctx, k.id, thn, k.tgl_masuk); });
    D.insertBanyak(ctx, 'Kontak_Darurat', kary.slice(0, 6).map(function (k) { return { id_karyawan: k.id, nama: pilih(['Siti Aminah', 'Ahmad Fauzi', 'Rina Marlina', 'Joko Susilo']), hubungan: pilih(['Istri', 'Suami', 'Orang Tua', 'Saudara']), no_hp: '0813' + U.pad(Math.floor(acak() * 1e8), 8) }; }));
    D.insertBanyak(ctx, 'Riwayat_Jabatan', [{ id_karyawan: 'K004', jenis: 'Promosi', dari: JSON.stringify({ level: 'L1 Staff' }), ke: JSON.stringify({ level: 'L2 Senior' }), tgl_efektif: (thn - 1) + '-07-01', keterangan: 'Kinerja sangat baik', lampiran_url: '', diterapkan: 'Ya' }]);
    /* komponen gaji */
    var gp = { 'HR Manager': 18000000, 'Engineering Manager': 22000000, Manager: 20000000, 'Software Engineer': 13000000, 'HR Generalist': 7500000, 'Finance Analyst': 8500000, 'Product Designer': 12000000, 'Marketing Specialist': 8000000, 'Sales Executive': 7000000, 'Data Analyst': 9000000 };
    D.insertBanyak(ctx, 'Komponen_Gaji', kary.map(function (k) { var g = (gp[k.jabatan] || 7000000) * (k.status_kepegawaian === 'Magang' ? 0.4 : 1); return { id: k.id, id_karyawan: k.id, gaji_pokok: g, tunjangan_tetap: Math.round(g * 0.15 / 1000) * 1000, tunjangan_tidak_tetap: 0, uang_makan_per_hari: 35000, uang_transport_per_hari: 25000, ikut_bpjs_kes: 'Ya', ikut_bpjs_tk: k.status_kepegawaian === 'Magang' ? 'Tidak' : 'Ya' }; }));
    D.insert(ctx, 'Kasbon', { id_karyawan: 'K006', total: 3000000, cicilan_per_bulan: 500000, sisa: 2500000, status: 'Aktif', tgl_mulai: U.tambahBulan(U.bulanIni(hari), -2) + '-01', keterangan: 'Kasbon pengobatan' });
    /* absensi: bulan lalu penuh + bulan ini sampai kemarin + hari ini sebagian */
    var mulai = U.tambahBulan(U.bulanIni(hari), -1) + '-01';
    U.rentang(mulai, hari).forEach(function (t) {
      kary.forEach(function (k) {
        if (k.tgl_masuk > t || !CC.hariKerja(t, CC.shiftKary(k.id, t))) return;
        var r = acak(), hariIni = t === hari;
        if (hariIni && r < 0.18) return;                                       // belum absen hari ini
        var st = r < 0.82 ? 'Hadir' : r < 0.93 ? 'Terlambat' : r < 0.97 ? 'Alpa' : 'Sakit';
        if (k.id === 'K001' && hariIni) return;
        var masuk = st === 'Hadir' ? '07:' + U.pad(40 + Math.floor(acak() * 25)) : st === 'Terlambat' ? '08:' + U.pad(12 + Math.floor(acak() * 40)) : '';
        var row = { id: k.id + '_' + t, tanggal: t, id_karyawan: k.id, id_shift: 'REG', jam_masuk: masuk.replace('07:6', '08:0'), jam_pulang: masuk && !hariIni ? '17:' + U.pad(Math.floor(acak() * 40)) : '', status: st, lat_masuk: masuk ? -6.2088 : '', lng_masuk: masuk ? 106.8456 : '', jarak_masuk: masuk ? Math.floor(acak() * 60) : '', lat_pulang: '', lng_pulang: '', jarak_pulang: '', foto_masuk_url: '', menit_terlambat: st === 'Terlambat' ? U.menit(masuk) - 480 : 0, menit_pulang_cepat: 0, sumber: st === 'Alpa' ? 'Sistem' : 'Mobile', alasan_koreksi: '' };
        if (row.jam_masuk && U.menit(row.jam_masuk) > 490 && st === 'Hadir') row.jam_masuk = '07:58';
        D.insert(ctx, CC.tabAbs(t), row);
      });
    });
    /* pengajuan cuti/izin/lembur dalam berbagai status */
    var aju = function (idk, jenis, kat, a, z, status, alasan, extra) { var r = { jenis: jenis, id_jenis: { Cuti: 'CT', Sakit: 'SK', Izin: 'IP', Lembur: 'LB' }[kat], kategori: kat, id_karyawan: idk, tgl_mulai: a, tgl_selesai: z, durasi_hari: kat === 'Lembur' ? 0 : Math.max(1, CC.jumlahHariKerja(idk, a, z)), jam_mulai: '', jam_selesai: '', durasi_jam_lembur: 0, alasan: alasan, lampiran_url: '', status: status, id_approver_1: '', tgl_approver_1: '', id_approver_2: '', tgl_approver_2: status === 'Disetujui' ? a + ' 09:00:00' : '', catatan_penolakan: status === 'Ditolak' ? 'Bertepatan dengan rilis produk' : '', tahun: Number(a.slice(0, 4)), eskalasi: 0 }; Object.keys(extra || {}).forEach(function (x) { r[x] = extra[x]; }); var row = D.insert(ctx, 'Pengajuan', r); if (status === 'Disetujui') CC.terapkanCuti(ctx, row); return row; };
    aju('K007', 'Cuti Tahunan', 'Cuti', U.tambahHari(hari, 7), U.tambahHari(hari, 9), 'Menunggu Atasan', 'Acara keluarga di Yogyakarta');
    aju('K008', 'Lembur', 'Lembur', U.tambahHari(hari, -3), U.tambahHari(hari, -3), 'Menunggu HR', 'Rilis sistem payroll v2.4', { jam_mulai: '18:00', jam_selesai: '22:00', durasi_jam_lembur: 4 });
    aju('K009', 'Sakit', 'Sakit', U.tambahHari(hari, -1), U.tambahHari(hari, -1), 'Menunggu Atasan', 'Demam, surat dokter terlampir');
    aju('K004', 'Cuti Tahunan', 'Cuti', U.tambahHari(hari, -12), U.tambahHari(hari, -11), 'Disetujui', 'Liburan bersama keluarga');
    aju('K010', 'Lembur', 'Lembur', U.tambahHari(hari, -6), U.tambahHari(hari, -6), 'Ditolak', 'Inventarisasi gudang', { jam_mulai: '17:30', jam_selesai: '19:30', durasi_jam_lembur: 2 });
    aju('K004', 'Lembur', 'Lembur', U.tambahHari(hari, -8), U.tambahHari(hari, -8), 'Disetujui', 'Perbaikan insiden server', { jam_mulai: '18:00', jam_selesai: '21:00', durasi_jam_lembur: 3 });
    aju('K014', 'Cuti Tahunan', 'Cuti', U.tambahHari(hari, 14), U.tambahHari(hari, 16), 'Disetujui', 'Pernikahan saudara');
    /* rekrutmen */
    var low = [['Senior Frontend Engineer', 'Engineering', 'Software Engineer', 'Jakarta Selatan · Hybrid'], ['Product Designer', 'Produk', 'Product Designer', 'Jakarta Selatan · Hybrid'], ['HR Generalist', 'HR', 'HR Generalist', 'Jakarta Selatan · On-site'], ['Data Analyst', 'Produk', 'Data Analyst', 'Jakarta Selatan · Hybrid'], ['Marketing Specialist', 'Pemasaran', 'Marketing Specialist', 'Jakarta Selatan · Hybrid'], ['Finance Analyst', 'Keuangan', 'Finance Analyst', 'Jakarta Selatan · On-site']]
      .map(function (x, i) { return D.insert(ctx, 'Lowongan', { id: 'L' + (i + 1), judul: x[0], divisi: div[x[1]], departemen: x[1], jabatan: x[2], lokasi: x[3], tipe: 'Full-time', jumlah_kebutuhan: i === 0 ? 2 : 1, deskripsi: 'Bergabunglah dengan tim ' + x[1] + ' untuk membangun produk yang berdampak.', kualifikasi: '• Minimal S1 jurusan terkait\n• Pengalaman 2+ tahun\n• Komunikasi baik', tgl_buka: U.tambahHari(hari, -20 + i), tgl_tutup: U.tambahHari(hari, 25 + i * 3), status: 'Buka' }); });
    var namaP = ['Reza Mahendra', 'Nadia Putri', 'Bima Aditya', 'Citra Ayu', 'Dimas Prasetyo', 'Sari Indah', 'Fajar Nugroho', 'Lia Amelia', 'Hendra Gunawan', 'Maya Sari', 'Yoga Permana', 'Intan Permata', 'Agus Salim', 'Wulan Dari', 'Tegar Ramadhan', 'Ayu Lestari'];
    var tahapP = [2, 0, 0, 1, 1, 2, 3, 0, 1, 2, 4, 0, 1, -1, 3, 0];
    namaP.forEach(function (nm, i) {
      var t = tahapP[i], lw = low[i % low.length];
      var p = D.insert(ctx, 'Pelamar', { id: 'P' + U.pad(i + 1, 3), id_lowongan: lw.id, nama: nm, email: nm.toLowerCase().replace(/ /g, '.') + '@email.id', no_hp: '0857' + U.pad(Math.floor(acak() * 1e8), 8), pendidikan: pilih(['S1 Teknik Informatika', 'S1 Desain Komunikasi Visual', 'S1 Manajemen', 'S1 Statistika', 'S2 Psikologi']), pengalaman: (1 + Math.floor(acak() * 7)) + ' tahun', domisili: pilih(['Jakarta Selatan', 'Depok', 'Bekasi', 'Tangerang']), cv_id: '', cv_url: '', status_tahap: t < 0 ? 'Ditolak' : CC.TAHAP_REK[t], tahap_maks: Math.max(0, t < 0 ? 1 : t), skor: t >= 1 ? 70 + Math.floor(acak() * 28) : '', tgl_lamar: U.tambahHari(hari, -15 + i % 12), kode_pelacakan: 'HR-' + String(thn).slice(2) + 'DEMO' + U.pad(i + 1, 2), setuju_data: hari, id_karyawan: '' });
      if (t >= 2) D.insert(ctx, 'Tahap_Seleksi', { id_pelamar: p.id, tahap: 'Wawancara', skor: p.skor, catatan: 'Kandidat memiliki pemahaman yang kuat, komunikasi jelas, dan pengalaman memimpin tim kecil.', id_penilai: kary[1].email, tanggal: U.tambahHari(hari, -3), hasil: 'Dinilai' });
    });
    D.insertBanyak(ctx, 'Checklist_Onboarding', CC.ITEM_ONBOARDING.map(function (it, i) { return { id_karyawan: 'K012', item: it[0], pic: it[1], status: i < 3 ? 'Selesai' : 'Belum', tgl_selesai: i < 3 ? U.tambahHari(hari, -15) : '' }; }));
    /* training & kompetensi */
    var target = { 'Software Engineer': { 'TEK-02': 4, 'TEK-01': 3, 'PRL-01': 3, 'PRL-03': 4 }, 'Engineering Manager': { 'PRL-02': 4, 'PRL-01': 4, 'TEK-03': 4, 'TEK-02': 4 }, 'Product Designer': { 'PRL-01': 4, 'TEK-03': 3, 'INT-02': 4 }, 'Data Analyst': { 'TEK-01': 4, 'PRL-01': 3, 'TEK-03': 3 }, 'Marketing Specialist': { 'PRL-01': 4, 'INT-02': 4, 'TEK-01': 3 }, 'Finance Analyst': { 'TEK-01': 4, 'INT-01': 4 }, 'HR Generalist': { 'PRL-01': 4, 'INT-01': 4 }, Manager: { 'PRL-02': 4, 'TEK-03': 4 }, 'HR Manager': { 'PRL-02': 4, 'INT-01': 5 } };
    var mt = []; Object.keys(target).forEach(function (j) { Object.keys(target[j]).forEach(function (c) { mt.push({ jabatan: j, level: '', id_kompetensi: c, level_target: target[j][c] }); }); });
    D.insertBanyak(ctx, 'Matriks_Target', mt);
    var pk = []; kary.forEach(function (k) { var t = target[k.jabatan] || {}; Object.keys(t).forEach(function (c) { pk.push({ id_karyawan: k.id, id_kompetensi: c, level_aktual: Math.max(1, Math.min(5, t[c] + (acak() < 0.45 ? -1 - Math.floor(acak() * 2) : 0))), penilai: kary[0].email, tgl_penilaian: U.tambahHari(hari, -30), sumber: 'Manager', catatan: '' }); }); });
    D.insertBanyak(ctx, 'Penilaian_Kompetensi', pk);
    var kat = [['Data Analytics & BI untuk Engineering', 'TEK-01', 'Internal', 25, 2500000, 12, 'Online'], ['Microservices & Cloud Architecture', 'TEK-02', 'Eksternal', 15, 7500000, 24, 'Hybrid'], ['Agile Project Management Mastery', 'TEK-03', 'Internal', 20, 1500000, 8, 'Tatap muka'], ['Komunikasi Efektif & Presentasi', 'PRL-01', 'Internal', 30, 1000000, 6, 'Tatap muka'], ['Leadership for New Managers', 'PRL-02', 'Eksternal', 12, 6000000, 16, 'Hybrid']]
      .map(function (x, i) { return D.insert(ctx, 'Katalog_Training', { id: 'T' + (i + 1), judul: x[0], id_kompetensi: x[1], jenis: x[2], pemateri: x[2] === 'Internal' ? 'Tim L&D' : 'Mitra Eksternal', lokasi: x[6], biaya: x[4], kuota: x[3], durasi_jam: x[5], deskripsi: 'Program pengembangan ' + x[0].toLowerCase() + '.', aktif: 'Ya' }); });
    var ses = kat.map(function (t, i) { return D.insert(ctx, 'Sesi_Training', { id: 'S' + (i + 1), id_training: t.id, tgl_mulai: U.tambahHari(hari, i === 0 ? -20 : 5 + i * 6), tgl_selesai: U.tambahHari(hari, i === 0 ? -19 : 6 + i * 6), jam: '09:00–16:00', lokasi: t.lokasi, kuota: t.kuota, kuota_terisi: 0, status: i === 0 ? 'Selesai' : 'Dibuka' }); });
    [['S1', 'K004', 'Selesai', 62, 88, 'Ya'], ['S1', 'K011', 'Selesai', 55, 81, 'Ya'], ['S2', 'K008', 'Disetujui'], ['S3', 'K007', 'Disetujui'], ['S2', 'K012', 'Diajukan'], ['S4', 'K009', 'Disetujui'], ['S5', 'K002', 'Disetujui']].forEach(function (x) {
      D.insert(ctx, 'Peserta_Training', { id_sesi: x[0], id_karyawan: x[1], status: x[2], sumber: 'Ditugaskan', pre_test: x[3] || '', post_test: x[4] || '', lulus: x[5] || '', evaluasi_penerapan: '', skor_penerapan: '', tgl_evaluasi: '', id_penyetuju: kary[0].email, level_diusulkan: x[1] === 'K004' ? 4 : '', status_level: x[1] === 'K004' ? 'Menunggu' : '' });
    });
    ses.forEach(function (s) { D.update(ctx, 'Sesi_Training', s.id, { kuota_terisi: D.all('Peserta_Training').filter(function (p) { return p.id_sesi === s.id && p.status !== 'Batal'; }).length }); });
    D.insert(ctx, 'Anggaran_Training', { tahun: String(thn), anggaran: 150000000, keterangan: 'Anggaran L&D tahunan' });
    D.insertBanyak(ctx, 'Sertifikat', [{ id_karyawan: 'K004', id_training: '', nama_sertifikat: 'AWS Certified Developer', penerbit: 'Amazon Web Services', file_id: '', file_url: '', tgl_terbit: (thn - 2) + '-' + hari.slice(5), tgl_kedaluwarsa: U.tambahHari(hari, 21), status_verifikasi: 'Terverifikasi', id_verifikator: kary[0].email }, { id_karyawan: 'K006', id_training: '', nama_sertifikat: 'Brevet Pajak A & B', penerbit: 'IAI', file_id: '', file_url: '', tgl_terbit: (thn - 1) + '-03-10', tgl_kedaluwarsa: '', status_verifikasi: 'Menunggu', id_verifikator: '' }, { id_karyawan: 'K007', id_training: '', nama_sertifikat: 'Google UX Design', penerbit: 'Google', file_id: '', file_url: '', tgl_terbit: (thn - 1) + '-06-01', tgl_kedaluwarsa: U.tambahHari(hari, 12), status_verifikasi: 'Terverifikasi', id_verifikator: kary[0].email }]);
    /* kinerja */
    var q = Math.floor((Number(hari.slice(5, 7)) - 1) / 3) + 1;
    var per = D.insert(ctx, 'Periode_Penilaian', { id: 'PRD1', nama: 'Q' + q + ' ' + thn + ' (Berkala)', jenis: 'Berkala', tgl_mulai: U.tambahHari(hari, -40), tgl_selesai: U.tambahHari(hari, 20), status: 'Aktif', bobot_kpi: 50, bobot_perilaku: 30, bobot_kompetensi: 20 });
    D.insert(ctx, 'Periode_Penilaian', { id: 'PRD2', nama: 'Probation 3 Bulan ' + thn, jenis: 'Probation 3 Bulan', tgl_mulai: U.tambahHari(hari, -10), tgl_selesai: U.tambahHari(hari, 30), status: 'Aktif', bobot_kpi: 50, bobot_perilaku: 30, bobot_kompetensi: 20 });
    kary.forEach(function (k, i) {
      if (k.id === 'K001') return;
      var st = i % 5 === 0 ? 'Self-Review' : i % 4 === 0 ? 'Review Manager' : i % 3 === 0 ? 'Review HR' : 'Final';
      var kpi = st === 'Final' || st === 'Review HR' ? Math.round((3.4 + acak() * 1.5) * 10) / 10 : '', prl = kpi ? Math.round((3.5 + acak() * 1.4) * 10) / 10 : '', kmp = kpi ? CC.skorKompetensi(k.id) : '';
      var akhir = kpi ? Math.round((kpi * 50 + prl * 30 + kmp * 20) / 100 * 100) / 100 : '';
      D.insert(ctx, 'Penilaian', { id_periode: per.id, id_karyawan: k.id, id_penilai: k.id_atasan, self_skor: st !== 'Self-Review' ? 4 : '', self_catatan: st !== 'Self-Review' ? 'Target kuartal tercapai.' : '', skor_kpi: kpi, skor_perilaku: prl, skor_kompetensi: kmp, skor_akhir: akhir, predikat: akhir ? CC.predikat(akhir) : '', rekomendasi: akhir ? (akhir >= 4.4 ? 'Promosi' : 'Tetap') : '', catatan_manager: kpi ? 'Konsisten dan proaktif.' : '', catatan_hr: '', keputusan: st === 'Final' ? (akhir >= 4.4 ? 'Promosi' : 'Tetap') : '', status: st, tgl_self: '', tgl_manager: '', tgl_final: st === 'Final' ? U.tambahHari(hari, -2) : '' });
    });
    D.insert(ctx, 'Feedback_1on1', { id_karyawan: 'K004', id_manager: 'K002', tanggal: U.tambahHari(hari, -9), catatan: 'Diskusi rencana sertifikasi cloud dan mentoring junior.', tindak_lanjut: 'Daftarkan ke training Microservices', status: 'Terbuka' });
    /* payroll bulan lalu: diproses lewat rumus yang sama lalu diterbitkan */
    var ymL = U.tambahBulan(U.bulanIni(hari), -1), perP = D.insert(ctx, 'Periode_Payroll', { id: 'PAY' + ymL.replace('-', ''), bulan: Number(ymL.slice(5)), tahun: Number(ymL.slice(0, 4)), status: 'Draft', diproses_oleh: 'sistem', tgl_proses: hari, progres: 0, total_karyawan: 0, total_biaya: 0, kasbon_diterapkan: '', catatan: '' });
    var aksiCtx = { u: { email: 'sistem', role: 'SA', nama: 'Sistem', id_karyawan: '' } }, mulaiP = 0, r;
    do { r = CC.A['pay.proses'].fn(aksiCtx, { id: perP.id, mulai: mulaiP }); mulaiP = r.mulai_berikut; } while (!r.selesai);
    D.update(ctx, 'Periode_Payroll', perP.id, { status: 'Terbit', kasbon_diterapkan: hari });
    D.all('Rekap_Gaji_Bulanan').forEach(function (x) { D.update(ctx, 'Rekap_Gaji_Bulanan', x.id, { status_slip: 'Dibuat' }); });
    var ymI = U.bulanIni(hari); D.insert(ctx, 'Periode_Payroll', { id: 'PAY' + ymI.replace('-', ''), bulan: Number(ymI.slice(5)), tahun: Number(ymI.slice(0, 4)), status: 'Draft', diproses_oleh: '', tgl_proses: '', progres: 0, total_karyawan: 0, total_biaya: 0, kasbon_diterapkan: '', catatan: '' });
    /* pengumuman & kebijakan */
    D.insertBanyak(ctx, 'Pengumuman', [
      { judul: 'Jadwal Libur Akhir Tahun', isi: 'Kantor libur pada 25 Desember dan cuti bersama 26 Desember. Layanan darurat tetap berjalan.', kategori: 'Operasional', tgl_terbit: U.tambahHari(hari, -2), tgl_berakhir: U.tambahHari(hari, 25), lampiran_url: '', penting: 'Ya' },
      { judul: 'Pembaruan Kebijakan Kerja Hybrid', isi: 'Mulai bulan depan, karyawan hybrid wajib hadir di kantor minimal 3 hari per minggu.', kategori: 'Kebijakan', tgl_terbit: U.tambahHari(hari, -6), tgl_berakhir: U.tambahHari(hari, 30), lampiran_url: '', penting: 'Tidak' },
      { judul: 'Town Hall Kuartal', isi: 'Town hall diadakan Jumat pukul 15.00 di ruang serbaguna dan disiarkan daring.', kategori: 'Acara', tgl_terbit: U.tambahHari(hari, -1), tgl_berakhir: U.tambahHari(hari, 4), lampiran_url: '', penting: 'Tidak' }]);
    D.insertBanyak(ctx, 'Pustaka_Kebijakan', [{ judul: 'Peraturan Perusahaan ' + thn, kategori: 'Peraturan', deskripsi: 'Peraturan perusahaan yang berlaku untuk seluruh karyawan.', file_id: '', file_url: '', versi: 'v3', wajib_baca: 'Ya' }, { judul: 'SOP Pengajuan Cuti & Lembur', kategori: 'SOP', deskripsi: 'Alur pengajuan dan persetujuan berjenjang.', file_id: '', file_url: '', versi: 'v1', wajib_baca: 'Tidak' }, { judul: 'Panduan Penggunaan HR-Core', kategori: 'Panduan', deskripsi: 'Cara absen, mengajukan cuti, dan melihat slip gaji.', file_id: '', file_url: '', versi: 'v1', wajib_baca: 'Tidak' }]);
    CC.beritahu(kary[0].email, 'Selamat datang di HR-Core', 'Data contoh sudah dimuat. Jelajahi semua menu.', '#/dashboard');
    CC.crmSync(ctx);
    return { karyawan: kary.length, pelamar: namaP.length, akun: kary.map(function (k, i) { return { email: k.email, peran: orang[i][8] }; }) };
  };
}]);
