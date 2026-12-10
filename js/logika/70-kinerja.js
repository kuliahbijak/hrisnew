/* =====================================================================
 * HR-Core · Logika Kinerja & Evaluasi: periode (probation 3/6 bulan &
 * berkala), alur self-review → manager → HR → final, skor kompetensi
 * otomatis dari modul Training, rekomendasi, feedback 1-on-1,
 * perubahan status kepegawaian setelah probation.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['70-kinerja', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  var REKOM = ['Tetap', 'Perpanjang', 'Promosi', 'Penyesuaian'];
  CC.predikat = function (s) { s = Number(s) || 0; return s >= 4.5 ? 'Sangat Baik' : s >= 3.5 ? 'Baik' : s >= 2.5 ? 'Cukup' : s >= 1.5 ? 'Kurang' : 'Sangat Kurang'; };
  function hitungAkhir(per, kpi, perilaku, komp) {
    var bk = U.num(per.bobot_kpi, 50), bp = U.num(per.bobot_perilaku, 30), bc = U.num(per.bobot_kompetensi, 20), t = bk + bp + bc || 100;
    return Math.round((kpi * bk + perilaku * bp + komp * bc) / t * 100) / 100;
  }
  function bisaManager(ctx, r) { return CC.isHR(ctx) || (r.id_penilai && r.id_penilai === ctx.u.id_karyawan) || CC.adalahAtasan(ctx, r.id_karyawan); }
  function lengkapi(ctx, r, pk, per) {
    var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; }); var k = pk[r.id_karyawan] || {}, pn = pk[r.id_penilai] || {};
    o.nama = k.nama; o.jabatan = k.jabatan; o.departemen = k.departemen; o.foto_url = k.foto_url; o.penilai = pn.nama || '';
    o.periode = (per[r.id_periode] || {}).nama; o.jenisPeriode = (per[r.id_periode] || {}).jenis;
    o.bisaSelf = r.id_karyawan === ctx.u.id_karyawan && r.status === 'Self-Review';
    o.bisaNilai = (r.status === 'Review Manager' || r.status === 'Self-Review') && r.id_karyawan !== ctx.u.id_karyawan && bisaManager(ctx, r);
    o.bisaFinal = r.status === 'Review HR' && CC.isHR(ctx) && r.id_karyawan !== ctx.u.id_karyawan;
    return o;
  }

  /* ---------------- PERIODE ---------------- */
  aksi('prf.periode', 'SA HR MGR KRY', function (ctx) {
    var pn = U.kelompok(CC.saring(ctx, D.all('Penilaian')), 'id_periode');
    return U.urut(D.all('Periode_Penilaian'), function (p) { return p.tgl_mulai; }, true).map(function (p) {
      var o = {}; Object.keys(p).forEach(function (k) { o[k] = p[k]; }); var rr = pn[p.id] || [];
      o.total = rr.length; o.selesai = rr.filter(function (x) { return x.status === 'Final'; }).length; return o;
    });
  });
  aksi('prf.periodeSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'nama', 'jenis', 'tgl_mulai', 'tgl_selesai', 'status', 'bobot_kpi', 'bobot_perilaku', 'bobot_kompetensi'], 120);
    U.wajib(d, ['nama:Nama periode', 'jenis:Jenis', 'tgl_mulai:Tanggal mulai', 'tgl_selesai:Tanggal selesai']);
    if (['Probation 3 Bulan', 'Probation 6 Bulan', 'Berkala'].indexOf(d.jenis) < 0) U.tolak('Jenis periode tidak dikenal.');
    if (d.tgl_selesai < d.tgl_mulai) U.tolak('Tanggal selesai sebelum tanggal mulai.');
    ['bobot_kpi', 'bobot_perilaku', 'bobot_kompetensi'].forEach(function (b, i) { d[b] = d[b] === undefined || d[b] === '' ? [50, 30, 20][i] : U.num(d[b]); });
    if (d.bobot_kpi + d.bobot_perilaku + d.bobot_kompetensi !== 100) U.tolak('Total bobot harus 100%.');
    d.status = d.status || 'Aktif';
    ctx.pesan = 'Periode tersimpan.';
    return d.id && D.get('Periode_Penilaian', d.id) ? D.update(ctx, 'Periode_Penilaian', d.id, d) : D.insert(ctx, 'Periode_Penilaian', d);
  }, { tulis: true });
  aksi('prf.mulai', 'SA HR', function (ctx, p) {
    var per = D.get('Periode_Penilaian', p.id_periode); if (!per) U.tolak('Periode tidak ditemukan.');
    var ada = {}; D.all('Penilaian').forEach(function (r) { if (r.id_periode === per.id) ada[r.id_karyawan] = 1; });
    var ids = p.id_karyawan && p.id_karyawan.length ? p.id_karyawan : CC.karyAktif().filter(function (k) {
      if (p.departemen && k.departemen !== p.departemen) return false;
      if (/Probation/.test(per.jenis)) return k.status_kepegawaian === 'Probation';
      return true;
    }).map(function (k) { return k.id; });
    var rows = ids.filter(function (i) { return !ada[i]; }).map(function (i) {
      var k = D.get('Data_Karyawan', i) || {};
      return { id_periode: per.id, id_karyawan: i, id_penilai: k.id_atasan || '', self_skor: '', self_catatan: '', skor_kpi: '', skor_perilaku: '', skor_kompetensi: '', skor_akhir: '', predikat: '', rekomendasi: '', catatan_manager: '', catatan_hr: '', keputusan: '', status: 'Self-Review', tgl_self: '', tgl_manager: '', tgl_final: '' };
    });
    D.insertBanyak(ctx, 'Penilaian', rows);
    var pk = CC.petaKary();
    CC.beritahu(rows.map(function (r) { return (pk[r.id_karyawan] || {}).email; }), 'Penilaian kinerja dimulai', per.nama + ': silakan isi self-review.', '#/kinerja');
    CC.notifBatch('PENILAIAN_DIMULAI', rows.map(function (r) { var k = pk[r.id_karyawan] || {}; return { penerima: { nama: k.nama, hp: k.no_hp, email: k.email }, vars: { periode: per.nama, batas: U.tglIndo(per.tgl_selesai) }, refId: r.id }; }));
    ctx.pesan = rows.length + ' penilaian dibuat.'; return rows.length;
  }, { tulis: true });

  /* ---------------- DAFTAR & DETAIL ---------------- */
  aksi('prf.list', 'SA HR MGR KRY', function (ctx, p) {
    var pk = CC.petaKary(), per = U.peta(D.all('Periode_Penilaian'));
    var semuaP = CC.saring(ctx, D.all('Penilaian')), punyaP = {}; semuaP.forEach(function (r) { punyaP[r.id_periode] = 1; });
    var urutPer = U.urut(D.all('Periode_Penilaian').filter(function (x) { return x.status !== 'Arsip'; }), function (x) { return x.tgl_mulai; }, true);
    var idPer = p.id_periode || ((urutPer.filter(function (x) { return punyaP[x.id]; })[0] || urutPer[0] || {}).id);      // utamakan periode yang sudah berisi penilaian
    var rows = semuaP.filter(function (r) { return !idPer || r.id_periode === idPer; });
    var hasil = rows.map(function (r) { return lengkapi(ctx, r, pk, per); });
    var fin = rows.filter(function (r) { return r.status === 'Final' && r.skor_akhir !== ''; });
    var rata = fin.length ? Math.round(fin.reduce(function (s, r) { return s + U.num(r.skor_akhir); }, 0) / fin.length * 10) / 10 : 0;
    var lalu = U.urut(D.all('Periode_Penilaian').filter(function (x) { return per[idPer] && x.tgl_mulai < per[idPer].tgl_mulai; }), function (x) { return x.tgl_mulai; }, true)[0];
    var finLalu = lalu ? CC.saring(ctx, D.all('Penilaian')).filter(function (r) { return r.id_periode === lalu.id && r.status === 'Final' && r.skor_akhir !== ''; }) : [];
    var rataLalu = finLalu.length ? finLalu.reduce(function (s, r) { return s + U.num(r.skor_akhir); }, 0) / finLalu.length : 0;
    return {
      id_periode: idPer, periode: per[idPer] || null, rows: hasil,
      ringkas: { total: rows.length, selesai: fin.length, berjalan: rows.filter(function (r) { return r.status === 'Review Manager' || r.status === 'Review HR'; }).length, menunggu: rows.filter(function (r) { return r.status === 'Self-Review'; }).length, rata: rata, selisih: rataLalu ? Math.round((rata - rataLalu) * 10) / 10 : 0, rekomendasi: U.hitung(rows.filter(function (r) { return r.rekomendasi; }), 'rekomendasi'), predikat: U.hitung(fin, 'predikat') }
    };
  });
  aksi('prf.detail', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Penilaian', p.id); if (!r) U.tolak('Penilaian tidak ditemukan.'); CC.wajibBoleh(ctx, r.id_karyawan);
    var o = lengkapi(ctx, r, CC.petaKary(), U.peta(D.all('Periode_Penilaian')));
    o.periodeData = D.get('Periode_Penilaian', r.id_periode);
    o.skorKompetensiKini = CC.skorKompetensi(r.id_karyawan);
    o.feedback = U.urut(D.all('Feedback_1on1').filter(function (f) { return f.id_karyawan === r.id_karyawan; }), function (f) { return f.tanggal; }, true).slice(0, 10);
    o.training = D.all('Peserta_Training').filter(function (x) { return x.id_karyawan === r.id_karyawan && x.status === 'Selesai'; }).length;
    return o;
  });

  /* ---------------- ALUR: self → manager → HR → final ---------------- */
  aksi('prf.self', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Penilaian', p.id); if (!r || r.id_karyawan !== ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Bukan penilaian Anda.');
    if (r.status !== 'Self-Review') U.tolak('Self-review sudah dikirim.');
    var s = U.num(p.self_skor); if (s < 1 || s > 5) U.tolak('Skor diri 1–5.', { self_skor: 'Isi 1–5.' });
    U.wajib(p, ['self_catatan:Catatan pencapaian']);
    var k = D.get('Data_Karyawan', r.id_karyawan) || {}, adaPenilai = !!(r.id_penilai || k.id_atasan);
    D.update(ctx, 'Penilaian', r.id, { self_skor: s, self_catatan: U.str(p.self_catatan, 3000), status: adaPenilai ? 'Review Manager' : 'Review HR', tgl_self: CC.env.waktu().tgl, id_penilai: r.id_penilai || k.id_atasan || '' });
    if (adaPenilai) CC.beritahu(CC.emailKary(r.id_penilai || k.id_atasan), 'Self-review masuk', k.nama + ' mengirim self-review.', '#/kinerja');
    else CC.beritahu('HR', 'Self-review masuk', k.nama + ' (tanpa atasan) mengirim self-review.', '#/kinerja');
    ctx.pesan = 'Self-review terkirim.'; return true;
  }, { tulis: true });
  aksi('prf.nilai', 'SA HR MGR', function (ctx, p) {
    var r = D.get('Penilaian', p.id); if (!r) U.tolak('Penilaian tidak ditemukan.');
    if (r.id_karyawan === ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Tidak dapat menilai diri sendiri.');
    if (!bisaManager(ctx, r)) throw U.galat('FORBIDDEN', 'Anda bukan penilai karyawan ini.');
    if (['Self-Review', 'Review Manager'].indexOf(r.status) < 0) U.tolak('Penilaian sudah melewati tahap manager.');
    var kpi = U.num(p.skor_kpi), prl = U.num(p.skor_perilaku);
    if (kpi < 1 || kpi > 5 || prl < 1 || prl > 5) U.tolak('Skor KPI dan perilaku 1–5.', { skor_kpi: kpi < 1 || kpi > 5 ? '1–5' : null, skor_perilaku: prl < 1 || prl > 5 ? '1–5' : null });
    if (p.rekomendasi && REKOM.indexOf(p.rekomendasi) < 0) U.tolak('Rekomendasi tidak dikenal.');
    var per = D.get('Periode_Penilaian', r.id_periode) || {}, komp = CC.skorKompetensi(r.id_karyawan) || prl, akhir = hitungAkhir(per, kpi, prl, komp);
    D.update(ctx, 'Penilaian', r.id, { skor_kpi: kpi, skor_perilaku: prl, skor_kompetensi: komp, skor_akhir: akhir, predikat: CC.predikat(akhir), rekomendasi: p.rekomendasi || '', catatan_manager: U.str(p.catatan_manager, 3000), status: 'Review HR', tgl_manager: CC.env.waktu().tgl });
    CC.beritahu('HR', 'Penilaian siap ditinjau', ((D.get('Data_Karyawan', r.id_karyawan) || {}).nama || '') + ' — skor ' + akhir, '#/kinerja');
    ctx.pesan = 'Penilaian dikirim ke HR (skor akhir ' + akhir + ').'; return true;
  }, { tulis: true });
  aksi('prf.final', 'SA HR', function (ctx, p) {
    var r = D.get('Penilaian', p.id); if (!r) U.tolak('Penilaian tidak ditemukan.');
    if (r.status !== 'Review HR') U.tolak('Penilaian belum siap difinalisasi.');
    if (r.id_karyawan === ctx.u.id_karyawan) throw U.galat('FORBIDDEN', 'Tidak dapat memfinalisasi penilaian sendiri.');
    U.wajib(p, ['keputusan:Keputusan']);
    if (REKOM.indexOf(p.keputusan) < 0) U.tolak('Keputusan: ' + REKOM.join('/'));
    var per = D.get('Periode_Penilaian', r.id_periode) || {}, kpi = p.skor_kpi ? U.num(p.skor_kpi) : U.num(r.skor_kpi), prl = p.skor_perilaku ? U.num(p.skor_perilaku) : U.num(r.skor_perilaku);
    var komp = U.num(r.skor_kompetensi) || CC.skorKompetensi(r.id_karyawan), akhir = hitungAkhir(per, kpi, prl, komp);
    D.update(ctx, 'Penilaian', r.id, { skor_kpi: kpi, skor_perilaku: prl, skor_akhir: akhir, predikat: CC.predikat(akhir), keputusan: p.keputusan, catatan_hr: U.str(p.catatan_hr, 3000), status: 'Final', tgl_final: CC.env.waktu().tgl });
    var k = D.get('Data_Karyawan', r.id_karyawan) || {}, hari = CC.env.waktu().tgl;
    if (/Probation/.test(per.jenis) && k.status_kepegawaian === 'Probation') {      // FR-PRF-06
      if (p.keputusan === 'Tetap') { var rw = D.insert(ctx, 'Riwayat_Jabatan', { id_karyawan: k.id, jenis: 'Pengangkatan', dari: JSON.stringify({ status_kepegawaian: 'Probation' }), ke: JSON.stringify({ status_kepegawaian: p.status_baru || 'Tetap', tgl_kontrak_berakhir: p.tgl_kontrak_berakhir || '' }), tgl_efektif: p.tgl_efektif || hari, keterangan: 'Lulus probation (' + per.nama + ')', lampiran_url: '', diterapkan: '' }); if ((p.tgl_efektif || hari) <= hari) CC.terapkanRiwayat(ctx, rw); }
      if (p.keputusan === 'Perpanjang') D.update(ctx, 'Data_Karyawan', k.id, { tgl_akhir_probation: U.tambahBulan(U.bulanIni(k.tgl_akhir_probation || hari), 3) + String(k.tgl_akhir_probation || hari).slice(7) });
    }
    CC.beritahu(k.email, 'Penilaian kinerja final', per.nama + ': ' + CC.predikat(akhir) + ' (' + akhir + ').', '#/kinerja');
    CC.audit(ctx, 'FINAL_PENILAIAN', 'Kinerja', r.id, '', { skor_akhir: akhir, keputusan: p.keputusan });
    ctx.pesan = 'Penilaian difinalisasi.'; return true;
  }, { tulis: true });

  /* ---------------- FEEDBACK 1-ON-1 ---------------- */
  aksi('prf.feedback', 'SA HR MGR KRY', function (ctx, p) {
    var pk = CC.petaKary();
    return U.urut(CC.saring(ctx, D.all('Feedback_1on1')).filter(function (f) { return !p.id_karyawan || f.id_karyawan === p.id_karyawan; }), function (f) { return f.tanggal; }, true).slice(0, 200).map(function (f) { var o = {}; Object.keys(f).forEach(function (k) { o[k] = f[k]; }); o.nama = (pk[f.id_karyawan] || {}).nama; o.manager = (pk[f.id_manager] || {}).nama; return o; });
  });
  aksi('prf.feedbackSimpan', 'SA HR MGR', function (ctx, p) {
    U.wajib(p, ['id_karyawan:Karyawan', 'catatan:Catatan']);
    if (!CC.isHR(ctx) && !CC.adalahAtasan(ctx, p.id_karyawan)) throw U.galat('FORBIDDEN', 'Hanya untuk anggota tim langsung.');
    var d = { id_karyawan: p.id_karyawan, id_manager: ctx.u.id_karyawan, tanggal: U.tglValid(p.tanggal) ? p.tanggal : CC.env.waktu().tgl, catatan: U.str(p.catatan, 3000), tindak_lanjut: U.str(p.tindak_lanjut, 1000), status: p.status || 'Terbuka' };
    var r = p.id && D.get('Feedback_1on1', p.id) ? D.update(ctx, 'Feedback_1on1', p.id, d) : D.insert(ctx, 'Feedback_1on1', d);
    ctx.pesan = 'Catatan 1-on-1 tersimpan.'; return r;
  }, { tulis: true });

  /* pengingat menjelang batas penilaian (trigger harian, FR-PRF-07) */
  CC.pengingatKinerja = function (ctx) {
    var hari = CC.env.waktu().tgl, pk = CC.petaKary(), n = 0;
    D.all('Periode_Penilaian').forEach(function (per) {
      var sisa = U.selisihHari(hari, per.tgl_selesai); if (per.status === 'Arsip' || (sisa !== 7 && sisa !== 2)) return;
      D.all('Penilaian').forEach(function (r) {
        if (r.id_periode !== per.id || r.status === 'Final') return;
        var tujuan = r.status === 'Self-Review' ? (pk[r.id_karyawan] || {}).email : r.status === 'Review Manager' ? (pk[r.id_penilai] || {}).email : null;
        if (tujuan) { CC.beritahu(tujuan, 'Pengingat penilaian kinerja', per.nama + ' berakhir dalam ' + sisa + ' hari.', '#/kinerja'); n++; }
      });
    });
    return n;
  };
}]);
