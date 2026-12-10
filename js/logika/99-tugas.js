/* =====================================================================
 * HR-Core · Logika Ringkasan Pribadi & Tugas Terjadwal (dispatcher)
 * Tugas harian/bulanan/tahunan dipanggil pemicu server (Pemicu.gs)
 * atau tombol "Jalankan sekarang" di Pengaturan.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['99-tugas', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;

  /* dashboard Karyawan */
  CC.ringkasPribadi = function (ctx) {
    var idk = ctx.u.id_karyawan, w = CC.env.waktu(); if (!idk) return { tanpaKaryawan: true };
    var shift = CC.shiftKary(idk, w.tgl), rek = D.all(CC.tabAbs(w.tgl)).filter(function (r) { return r.id_karyawan === idk; }), h = U.hitung(rek, 'status');
    var saldo = CC.saldoKary(ctx, idk, Number(w.tgl.slice(0, 4)));
    var ses = U.peta(D.all('Sesi_Training')), kat = U.peta(D.all('Katalog_Training'));
    var training = D.all('Peserta_Training').filter(function (x) { var s = ses[x.id_sesi]; return x.id_karyawan === idk && s && s.tgl_selesai >= w.tgl && ({ Diajukan: 1, Disetujui: 1, Hadir: 1 })[x.status]; })
      .map(function (x) { var s = ses[x.id_sesi], t = kat[s.id_training] || {}; return { judul: t.judul, tgl_mulai: s.tgl_mulai, lokasi: s.lokasi || t.lokasi, status: x.status }; });
    var per = U.peta(D.all('Periode_Payroll').filter(function (x) { return x.status === 'Terbit'; }));
    var slip = U.urut(D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_karyawan === idk && per[r.id_periode]; }), function (r) { var p = per[r.id_periode]; return p.tahun * 100 + Number(p.bulan); }, true)[0];
    var pn = D.all('Penilaian').filter(function (r) { return r.id_karyawan === idk && r.status !== 'Final'; })[0];
    var hk = CC.jumlahHariKerja(idk, U.awalBulan(U.bulanIni(w.tgl)), w.tgl), hadir = (h.Hadir || 0) + (h.Terlambat || 0), cuti = (h.Cuti || 0) + (h.Izin || 0) + (h.Sakit || 0);
    return {
      shift: U.pilih(shift, ['nama_shift', 'jam_masuk', 'jam_pulang']), hariKerja: CC.hariKerja(w.tgl, shift), absen: CC.absPada(idk, w.tgl),
      bulan: { hadir: hadir, terlambat: h.Terlambat || 0, alpa: h.Alpa || 0, cuti: cuti, hariKerja: hk, persen: U.persen(hadir, Math.max(1, hk - cuti)) },
      saldo: saldo ? U.pilih(saldo, ['jatah', 'terpakai', 'sisa', 'carry_over']) : null,
      menunggu: D.all('Pengajuan').filter(function (r) { return r.id_karyawan === idk && (r.status === 'Menunggu Atasan' || r.status === 'Menunggu HR'); }).length,
      training: U.urut(training, function (t) { return t.tgl_mulai; }).slice(0, 3),
      slip: slip ? { id: slip.id, periode: U.namaBulan(per[slip.id_periode].tahun + '-' + U.pad(per[slip.id_periode].bulan)), gaji_bersih: slip.gaji_bersih } : null,
      penilaian: pn ? { id: pn.id, status: pn.status, periode: (D.get('Periode_Penilaian', pn.id_periode) || {}).nama } : null,
      kompetensi: CC.skorKompetensi(idk)
    };
  };

  /* pengingat kontrak berakhir & akhir probation (FR-EMP-08) */
  CC.pengingatKontrak = function (ctx) {
    var hari = CC.env.waktu().tgl, batas = U.str(CC.set('PENGINGAT_KONTRAK_HARI')).split(',').map(Number).filter(Boolean), pk = CC.petaKary(), n = 0;
    var hr = D.all('Akun_Pengguna').filter(function (a) { return (a.peran === 'SA' || a.peran === 'HR') && a.status_aktif !== 'Tidak'; }).map(function (a) { var k = pk[a.id_karyawan] || {}; return { nama: k.nama || a.nama, hp: k.no_hp, email: a.email }; });
    CC.karyAktif().forEach(function (k) {
      var at = pk[k.id_atasan], kirim = function (ev, tgl, sisa) {
        var tujuan = hr.slice(); if (at) tujuan.push({ nama: at.nama, hp: at.no_hp, email: at.email });
        CC.beritahu(tujuan.map(function (t) { return t.email; }), ev === 'KONTRAK_HABIS' ? 'Kontrak akan berakhir' : 'Probation akan berakhir', k.nama + ': ' + U.tglIndo(tgl) + ' (' + sisa + ' hari lagi)', '#/karyawan/' + k.id);
        CC.notifBatch(ev, tujuan.map(function (t) { return { penerima: t, vars: { karyawan: k.nama, tanggal: U.tglIndo(tgl), sisa: sisa }, refId: k.id }; })); n++;
      };
      if (k.tgl_kontrak_berakhir) { var s = U.selisihHari(hari, k.tgl_kontrak_berakhir); if (batas.indexOf(s) > -1 || s === 7) kirim('KONTRAK_HABIS', k.tgl_kontrak_berakhir, s); }
      if (k.status_kepegawaian === 'Probation' && k.tgl_akhir_probation) { var s2 = U.selisihHari(hari, k.tgl_akhir_probation); if (s2 === 14 || s2 === 3) kirim('PROBATION_BERAKHIR', k.tgl_akhir_probation, s2); }
    });
    return n;
  };
  /* riwayat jabatan bertanggal efektif ke depan diterapkan saat tiba */
  CC.terapkanTerjadwal = function (ctx) {
    var hari = CC.env.waktu().tgl, n = 0;
    D.all('Riwayat_Jabatan').forEach(function (r) { if (!r.diterapkan && r.tgl_efektif && r.tgl_efektif <= hari) { CC.terapkanRiwayat(ctx, r); n++; } });
    return n;
  };

  /* dispatcher tugas (dipanggil pemicu; aman diulang) */
  CC.tugasHarian = function (ctx) {
    var hari = CC.env.waktu().tgl, kemarin = U.tambahHari(hari, -1), log = {};
    log.alpa = CC.tandaiAlpa(ctx, kemarin);
    log.riwayat = CC.terapkanTerjadwal(ctx);
    log.eskalasi = CC.eskalasiCuti(ctx);
    log.kontrak = CC.pengingatKontrak(ctx);
    log.sertifikat = CC.pengingatSertifikat(ctx);
    log.kinerja = CC.pengingatKinerja(ctx);
    if (hari.slice(5) === '01-01' || !D.get('Saldo_Cuti', (CC.karyAktif()[0] || {}).id + '_' + hari.slice(0, 4))) log.saldo = CC.saldoTahunan(ctx, Number(hari.slice(0, 4)));
    if (hari.slice(8) === '01') log.retensi = CC.retensiPelamar(ctx);
    return log;
  };
  aksi('sistem.tugasHarian', 'SA', function (ctx) { var r = CC.tugasHarian(ctx); CC.audit(ctx, 'TUGAS_HARIAN_MANUAL', 'Sistem', '', '', r); ctx.pesan = 'Tugas harian dijalankan.'; return r; }, { tulis: true });
}]);
