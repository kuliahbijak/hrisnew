/* =====================================================================
 * HR-Core · Logika Absensi & Jadwal: clock-in/out dengan validasi GPS &
 * selfie, shift & toleransi, cegah absen ganda/hari libur, koreksi HR,
 * rekap bulanan, penandaan Alpa otomatis.
 * Tab Absensi dipartisi per bulan (Absensi_YYYYMM) agar tetap ringan.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['30-absensi', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  CC.STATUS_ABS = ['Hadir', 'Terlambat', 'Alpa', 'Izin', 'Sakit', 'Cuti'];

  CC.shiftDefault = function () {
    var s = D.all('Jadwal_Shift').filter(function (x) { return x.aktif !== 'Tidak'; });
    return s[0] || { id: '', nama_shift: 'Reguler', jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10, hari_kerja: '1,2,3,4,5' };
  };
  CC.shiftKary = function (idk, tgl) {
    var p = D.all('Penugasan_Shift').filter(function (x) { return x.id_karyawan === idk && (!x.tgl_mulai || x.tgl_mulai <= tgl) && (!x.tgl_selesai || x.tgl_selesai >= tgl); });
    var s = p.length ? D.get('Jadwal_Shift', U.urut(p, function (x) { return x.tgl_mulai || ''; }, true)[0].id_shift) : null;
    return s || CC.shiftDefault();
  };
  CC.libur = function (tgl) { return D.one('Hari_Libur', function (h) { return h.tanggal === tgl; }); };
  CC.hariKerja = function (tgl, shift) {
    var iso = U.hari(tgl) || 7, daftar = String(shift.hari_kerja || '1,2,3,4,5').split(',').map(function (x) { return Number(String(x).trim()); });
    return daftar.indexOf(iso) > -1 && !CC.libur(tgl);
  };
  CC.jumlahHariKerja = function (idk, dari, sampai) { return U.rentang(dari, sampai).filter(function (t) { return CC.hariKerja(t, CC.shiftKary(idk, t)); }).length; };
  CC.absPada = function (idk, tgl) { return D.get(CC.tabAbs(tgl), idk + '_' + tgl); };
  CC.tulisAbs = function (ctx, idk, tgl, patch) {
    var tab = CC.tabAbs(tgl), id = idk + '_' + tgl, ada = D.get(tab, id);
    if (ada) return D.update(ctx, tab, id, patch);
    var row = { id: id, tanggal: tgl, id_karyawan: idk, id_shift: '', jam_masuk: '', jam_pulang: '', status: '', lat_masuk: '', lng_masuk: '', jarak_masuk: '', lat_pulang: '', lng_pulang: '', jarak_pulang: '', foto_masuk_url: '', menit_terlambat: 0, menit_pulang_cepat: 0, sumber: 'Mobile', alasan_koreksi: '' };
    Object.keys(patch).forEach(function (k) { row[k] = patch[k]; });
    return D.insert(ctx, tab, row);
  };
  function lokasiKary(k) {
    var lok = D.all('Lokasi_Kantor').filter(function (x) { return x.aktif !== 'Tidak'; });
    if (k && k.id_lokasi) { var satu = lok.filter(function (x) { return x.id === k.id_lokasi; }); if (satu.length) return satu; }
    return lok;
  }
  function gpsWajib(k) { if (k && (k.wajib_gps === 'Ya' || k.wajib_gps === 'Tidak')) return k.wajib_gps === 'Ya'; return U.ya(CC.set('GPS_WAJIB')); }
  function cekLokasi(k, lat, lng) {
    var lok = lokasiKary(k), terbaik = null;
    lok.forEach(function (l) { var j = U.jarak(+lat, +lng, +l.lat, +l.lng), rad = U.num(l.radius_meter) || U.num(CC.set('RADIUS_DEFAULT'), 150); if (!terbaik || j - rad < terbaik.j - terbaik.rad) terbaik = { l: l, j: j, rad: rad }; });
    return terbaik;
  }
  function lemburHariIni(idk, tgl) { return D.one('Pengajuan', function (r) { return r.id_karyawan === idk && r.kategori === 'Lembur' && r.tgl_mulai === tgl && r.status === 'Disetujui'; }); }

  /* ---------------- STATUS HARI INI (kartu Clock-in) ---------------- */
  aksi('abs.status', 'SA HR MGR KRY', function (ctx, p) {
    var idk = ctx.u.id_karyawan; if (!idk) return { tanpaKaryawan: true };
    var w = CC.env.waktu(), k = D.get('Data_Karyawan', idk), shift = CC.shiftKary(idk, w.tgl), bln = U.bulanIni(w.tgl);
    var rek = D.all(CC.tabAbs(w.tgl)).filter(function (r) { return r.id_karyawan === idk; });
    var hitung = U.hitung(rek, 'status');
    var libur = CC.libur(w.tgl);
    return {
      tgl: w.tgl, jam: w.jam, hari: U.HARI[U.hari(w.tgl)], shift: U.pilih(shift, ['id', 'nama_shift', 'jam_masuk', 'jam_pulang', 'toleransi_menit', 'hari_kerja']),
      hariKerja: CC.hariKerja(w.tgl, shift), libur: libur ? libur.keterangan : '', lembur: !!lemburHariIni(idk, w.tgl),
      catatan: CC.absPada(idk, w.tgl), lokasi: lokasiKary(k).map(function (l) { return U.pilih(l, ['id', 'nama', 'lat', 'lng', 'radius_meter']); }),
      gpsWajib: gpsWajib(k), selfie: U.ya(CC.set('SELFIE_AKTIF')), selfieWajib: U.ya(CC.set('SELFIE_WAJIB')),
      bulan: bln, kalender: rek.map(function (r) { return { tgl: r.tanggal, status: r.status, masuk: r.jam_masuk, pulang: r.jam_pulang, telat: r.menit_terlambat }; }),
      ringkas: { hadir: (hitung.Hadir || 0) + (hitung.Terlambat || 0), terlambat: hitung.Terlambat || 0, alpa: hitung.Alpa || 0, cuti: (hitung.Cuti || 0) + (hitung.Izin || 0) + (hitung.Sakit || 0) }
    };
  });

  /* ---------------- CLOCK-IN / CLOCK-OUT ---------------- */
  aksi('abs.clock', 'SA HR MGR KRY', function (ctx, p) {
    var idk = ctx.u.id_karyawan; if (!idk) U.tolak('Akun ini tidak terhubung ke data karyawan.');
    var w = CC.env.waktu(), tgl = w.tgl, k = D.get('Data_Karyawan', idk), tipe = p.tipe === 'pulang' ? 'pulang' : 'masuk';
    if (!k || k.status_aktif === 'Tidak') U.tolak('Data karyawan tidak aktif.');
    var shift = CC.shiftKary(idk, tgl), ada = CC.absPada(idk, tgl);
    if (ada && ({ Cuti: 1, Izin: 1, Sakit: 1 })[ada.status]) U.tolak('Hari ini Anda tercatat ' + ada.status + '. Absen tidak diperlukan.');
    if (!CC.hariKerja(tgl, shift) && !lemburHariIni(idk, tgl)) { var lb = CC.libur(tgl); U.tolak(lb ? 'Hari ini libur: ' + lb.keterangan + '.' : 'Hari ini bukan hari kerja Anda. Ajukan lembur terlebih dahulu bila perlu masuk.'); }
    if (tipe === 'masuk' && ada && ada.jam_masuk) U.tolak('Anda sudah clock-in pukul ' + ada.jam_masuk + '.');
    if (tipe === 'pulang' && (!ada || !ada.jam_masuk)) U.tolak('Anda belum clock-in hari ini.');
    if (tipe === 'pulang' && ada.jam_pulang) U.tolak('Anda sudah clock-out pukul ' + ada.jam_pulang + '.');
    var lat = p.lat === '' || p.lat == null ? null : Number(p.lat), lng = p.lng === '' || p.lng == null ? null : Number(p.lng), lokasi = null;
    if (lat !== null && isFinite(lat) && isFinite(lng)) lokasi = cekLokasi(k, lat, lng);
    if (gpsWajib(k)) {
      if (lat === null || !isFinite(lat)) U.tolak('Lokasi GPS diperlukan. Izinkan akses lokasi di browser lalu coba lagi.');
      if (!lokasi) U.tolak('Belum ada lokasi kantor yang diatur. Hubungi HR.');
      if (lokasi.j > lokasi.rad) U.tolak('Anda berada ' + lokasi.j + ' m dari ' + lokasi.l.nama + ' (batas ' + lokasi.rad + ' m).');
    }
    var foto = '';
    if (tipe === 'masuk' && U.ya(CC.set('SELFIE_AKTIF'))) {
      if (p.foto) { CC.cekBerkas({ base64: p.foto, mime: p.mime || 'image/jpeg', nama_file: 'selfie' }, 2); foto = CC.env.simpanBerkas({ kategori: 'selfie', karyawan: k, nama: tgl + '_' + k.nip + '.jpg', mime: p.mime || 'image/jpeg', base64: p.foto }).url; }
      else if (U.ya(CC.set('SELFIE_WAJIB'))) U.tolak('Foto selfie wajib untuk clock-in.');
    }
    /* unggah foto dilakukan di luar kunci; penulisan data di dalam kunci singkat */
    return CC.env.kunci(function () {
      var now = CC.env.waktu(), jam = now.jam, cur = CC.absPada(idk, tgl);
      if (tipe === 'masuk') {
        if (cur && cur.jam_masuk) U.tolak('Anda sudah clock-in pukul ' + cur.jam_masuk + '.');
        var telat = Math.max(0, U.menit(jam) - U.menit(shift.jam_masuk) - U.num(shift.toleransi_menit));
        var row = CC.tulisAbs(ctx, idk, tgl, { id_shift: shift.id, jam_masuk: jam, status: telat > 0 ? 'Terlambat' : 'Hadir', lat_masuk: lat === null ? '' : lat, lng_masuk: lng === null ? '' : lng, jarak_masuk: lokasi ? lokasi.j : '', foto_masuk_url: foto, menit_terlambat: telat > 0 ? U.menit(jam) - U.menit(shift.jam_masuk) : 0, sumber: p.sumber === 'web' ? 'Web' : 'Mobile' });
        ctx.pesan = telat > 0 ? 'Clock-in pukul ' + jam + ' (terlambat ' + row.menit_terlambat + ' menit).' : 'Clock-in berhasil pukul ' + jam + '. Selamat bekerja!';
        return row;
      }
      if (cur && cur.jam_pulang) U.tolak('Anda sudah clock-out pukul ' + cur.jam_pulang + '.');
      var cepat = Math.max(0, U.menit(shift.jam_pulang) - U.menit(jam));
      var r2 = CC.tulisAbs(ctx, idk, tgl, { jam_pulang: jam, lat_pulang: lat === null ? '' : lat, lng_pulang: lng === null ? '' : lng, jarak_pulang: lokasi ? lokasi.j : '', menit_pulang_cepat: cepat });
      ctx.pesan = 'Clock-out berhasil pukul ' + jam + '. Terima kasih!';
      return r2;
    });
  });

  /* ---------------- RIWAYAT / HARIAN / REKAP ---------------- */
  aksi('abs.riwayat', 'SA HR MGR KRY', function (ctx, p) {
    var idk = p.id_karyawan || ctx.u.id_karyawan; CC.wajibBoleh(ctx, idk);
    var bln = p.bulan || U.bulanIni(CC.env.waktu().tgl);
    var rows = D.all(CC.tabAbs(bln + '-01')).filter(function (r) { return r.id_karyawan === idk; });
    return { bulan: bln, rows: U.urut(rows, function (r) { return r.tanggal; }), hariKerja: CC.jumlahHariKerja(idk, bln + '-01', U.akhirBulan(bln)), libur: D.all('Hari_Libur').filter(function (h) { return U.bulanIni(h.tanggal) === bln; }) };
  });
  aksi('abs.harian', 'SA HR MGR', function (ctx, p) {
    var tgl = U.tglValid(p.tanggal) ? p.tanggal : CC.env.waktu().tgl, l = CC.lingkup(ctx);
    var abs = U.peta(D.all(CC.tabAbs(tgl)).filter(function (r) { return r.tanggal === tgl; }), 'id_karyawan');
    var rows = CC.karyAktif().filter(function (k) { return (!l || l[k.id]) && (!p.departemen || k.departemen === p.departemen) && (!k.tgl_masuk || k.tgl_masuk <= tgl); }).map(function (k) {
      var a = abs[k.id] || {}, s = CC.shiftKary(k.id, tgl);
      return { id_karyawan: k.id, nama: k.nama, nip: k.nip, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, shift: s.nama_shift, jam_masuk: a.jam_masuk || '', jam_pulang: a.jam_pulang || '', status: a.status || (CC.hariKerja(tgl, s) ? 'Belum Absen' : 'Libur'), menit_terlambat: a.menit_terlambat || 0, jarak: a.jarak_masuk, foto: a.foto_masuk_url || '', sumber: a.sumber || '' };
    });
    return { tanggal: tgl, rows: rows, ringkas: U.hitung(rows, 'status') };
  });
  CC.rekapAbsensi = function (ctx, bln, dept) {
    var l = CC.lingkup(ctx), hari = CC.env.waktu().tgl, akhir = U.akhirBulan(bln) < hari ? U.akhirBulan(bln) : hari;
    var abs = U.kelompok(D.all(CC.tabAbs(bln + '-01')), 'id_karyawan');
    return CC.karyAktif().filter(function (k) { return (!l || l[k.id]) && (!dept || k.departemen === dept); }).map(function (k) {
      var rr = abs[k.id] || [], c = U.hitung(rr, 'status'), hk = akhir >= bln + '-01' ? CC.jumlahHariKerja(k.id, (k.tgl_masuk > bln + '-01' ? k.tgl_masuk : bln + '-01'), akhir) : 0;
      var hadir = (c.Hadir || 0) + (c.Terlambat || 0), cuti = (c.Cuti || 0) + (c.Izin || 0) + (c.Sakit || 0);
      return { id_karyawan: k.id, nama: k.nama, nip: k.nip, departemen: k.departemen, jabatan: k.jabatan, foto_url: k.foto_url, hari_kerja: hk, hadir: hadir, terlambat: c.Terlambat || 0, menit_terlambat: rr.reduce(function (s, r) { return s + U.num(r.menit_terlambat); }, 0), alpa: c.Alpa || 0, cuti: c.Cuti || 0, izin: c.Izin || 0, sakit: c.Sakit || 0, persen: U.persen(hadir, Math.max(1, hk - cuti)) };
    });
  };
  aksi('abs.rekap', 'SA HR MGR', function (ctx, p) {
    var bln = p.bulan || U.bulanIni(CC.env.waktu().tgl), rows = CC.rekapAbsensi(ctx, bln, p.departemen);
    var dep = {}; rows.forEach(function (r) { var d = dep[r.departemen] = dep[r.departemen] || { departemen: r.departemen, karyawan: 0, hadir: 0, terlambat: 0, alpa: 0, cuti: 0, hk: 0 }; d.karyawan++; d.hadir += r.hadir; d.terlambat += r.terlambat; d.alpa += r.alpa; d.cuti += r.cuti + r.izin + r.sakit; d.hk += r.hari_kerja; });
    return { bulan: bln, rows: rows, departemen: Object.keys(dep).map(function (k) { var d = dep[k]; d.persen = U.persen(d.hadir, Math.max(1, d.hk - d.cuti)); delete d.hk; return d; }) };
  });

  /* ---------------- KOREKSI HR (wajib alasan, tercatat audit) ---------------- */
  aksi('abs.koreksi', 'SA HR', function (ctx, p) {
    U.wajib(p, ['id_karyawan:Karyawan', 'tanggal:Tanggal', 'status:Status', 'alasan:Alasan koreksi']);
    if (!U.tglValid(p.tanggal)) U.tolak('Tanggal tidak valid.');
    if (CC.STATUS_ABS.indexOf(p.status) < 0) U.tolak('Status tidak dikenal.');
    ['jam_masuk', 'jam_pulang'].forEach(function (j) { if (p[j] && !U.jamValid(p[j])) U.tolak('Format jam harus HH:mm.', (function () { var o = {}; o[j] = 'HH:mm'; return o; })()); });
    if (p.jam_masuk && p.jam_pulang && p.jam_pulang < p.jam_masuk) U.tolak('Jam pulang tidak boleh sebelum jam masuk.');
    var k = D.get('Data_Karyawan', p.id_karyawan); if (!k) U.tolak('Karyawan tidak ditemukan.');
    var shift = CC.shiftKary(k.id, p.tanggal), lama = CC.absPada(k.id, p.tanggal);
    var telat = p.jam_masuk ? Math.max(0, U.menit(p.jam_masuk) - U.menit(shift.jam_masuk)) : 0;
    var status = p.status;
    if (status === 'Hadir' && telat > U.num(shift.toleransi_menit)) status = 'Terlambat';
    var r = CC.tulisAbs(ctx, k.id, p.tanggal, { id_shift: shift.id, jam_masuk: p.jam_masuk || '', jam_pulang: p.jam_pulang || '', status: status, menit_terlambat: status === 'Terlambat' ? telat : 0, sumber: 'Koreksi HR', alasan_koreksi: U.str(p.alasan, 300) });
    CC.audit(ctx, 'KOREKSI_ABSENSI', 'Absensi', r.id, lama ? U.pilih(lama, ['jam_masuk', 'jam_pulang', 'status']) : 'kosong', { jam_masuk: r.jam_masuk, jam_pulang: r.jam_pulang, status: r.status, alasan: p.alasan });
    ctx.pesan = 'Absensi dikoreksi.'; return r;
  }, { tulis: true });

  /* ---------------- PENANDAAN ALPA OTOMATIS (trigger harian) ---------------- */
  CC.tandaiAlpa = function (ctx, tgl) {
    var n = 0;
    CC.karyAktif().forEach(function (k) {
      if (k.tgl_masuk && k.tgl_masuk > tgl) return;
      if (!CC.hariKerja(tgl, CC.shiftKary(k.id, tgl))) return;
      if (CC.absPada(k.id, tgl)) return;
      CC.tulisAbs(ctx, k.id, tgl, { status: 'Alpa', sumber: 'Sistem' }); n++;
    });
    return n;
  };

  /* ---------------- PENGATURAN SHIFT, PENUGASAN, LOKASI ---------------- */
  aksi('abs.setelan', 'SA HR', function () {
    var pk = CC.petaKary();
    return {
      shift: D.all('Jadwal_Shift'), lokasi: D.all('Lokasi_Kantor'),
      penugasan: D.all('Penugasan_Shift').map(function (x) { var o = U.pilih(x, ['id', 'id_karyawan', 'id_shift', 'tgl_mulai', 'tgl_selesai']); o.nama = (pk[x.id_karyawan] || {}).nama; return o; })
    };
  });
  aksi('abs.shiftSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'nama_shift', 'jam_masuk', 'jam_pulang', 'toleransi_menit', 'hari_kerja', 'aktif'], 60);
    U.wajib(d, ['nama_shift:Nama shift', 'jam_masuk:Jam masuk', 'jam_pulang:Jam pulang']);
    if (!U.jamValid(d.jam_masuk) || !U.jamValid(d.jam_pulang)) U.tolak('Format jam harus HH:mm.');
    d.toleransi_menit = U.num(d.toleransi_menit); d.hari_kerja = d.hari_kerja || '1,2,3,4,5'; d.aktif = d.aktif || 'Ya';
    if (!/^[1-7](,[1-7])*$/.test(d.hari_kerja)) U.tolak('Hari kerja diisi angka 1 (Senin) – 7 (Minggu), dipisah koma.');
    ctx.pesan = 'Shift tersimpan.';
    return d.id && D.get('Jadwal_Shift', d.id) ? D.update(ctx, 'Jadwal_Shift', d.id, d) : D.insert(ctx, 'Jadwal_Shift', d);
  }, { tulis: true });
  aksi('abs.penugasanSimpan', 'SA HR', function (ctx, p) {
    var ids = [].concat(p.id_karyawan || []); if (!ids.length || !p.id_shift) U.tolak('Pilih karyawan dan shift.');
    if (!D.get('Jadwal_Shift', p.id_shift)) U.tolak('Shift tidak ditemukan.');
    if (p.tgl_selesai && p.tgl_mulai && p.tgl_selesai < p.tgl_mulai) U.tolak('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    var rows = ids.map(function (idk) { return { id_karyawan: idk, id_shift: p.id_shift, tgl_mulai: p.tgl_mulai || CC.env.waktu().tgl, tgl_selesai: p.tgl_selesai || '' }; });
    D.insertBanyak(ctx, 'Penugasan_Shift', rows);
    ctx.pesan = rows.length + ' penugasan shift tersimpan.'; return rows.length;
  }, { tulis: true });
  aksi('abs.penugasanHapus', 'SA HR', function (ctx, p) { D.remove('Penugasan_Shift', p.id); ctx.pesan = 'Penugasan dihapus.'; return true; }, { tulis: true });
  aksi('abs.lokasiSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'nama', 'lat', 'lng', 'radius_meter', 'aktif'], 120);
    U.wajib(d, ['nama:Nama lokasi', 'lat:Latitude', 'lng:Longitude']);
    d.lat = Number(d.lat); d.lng = Number(d.lng); d.radius_meter = U.num(d.radius_meter, 150) || 150; d.aktif = d.aktif || 'Ya';
    if (!(d.lat >= -90 && d.lat <= 90 && d.lng >= -180 && d.lng <= 180)) U.tolak('Koordinat tidak valid.');
    ctx.pesan = 'Lokasi kantor tersimpan.';
    return d.id && D.get('Lokasi_Kantor', d.id) ? D.update(ctx, 'Lokasi_Kantor', d.id, d) : D.insert(ctx, 'Lokasi_Kantor', d);
  }, { tulis: true });
  aksi('abs.lokasiHapus', 'SA HR', function (ctx, p) { D.remove('Lokasi_Kantor', p.id); ctx.pesan = 'Lokasi dihapus.'; return true; }, { tulis: true });
  aksi('abs.shiftHapus', 'SA HR', function (ctx, p) {
    if (D.all('Penugasan_Shift').some(function (x) { return x.id_shift === p.id; })) { D.update(ctx, 'Jadwal_Shift', p.id, { aktif: 'Tidak' }); ctx.pesan = 'Shift masih dipakai — dinonaktifkan.'; }
    else { D.remove('Jadwal_Shift', p.id); ctx.pesan = 'Shift dihapus.'; }
    return true;
  }, { tulis: true });
}]);
