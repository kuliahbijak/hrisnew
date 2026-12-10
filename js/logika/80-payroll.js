/* =====================================================================
 * HR-Core · Logika Penggajian: komponen gaji, parameter BPJS & PPh 21
 * (TER PP 58/2023 + Pasal 17 untuk Desember), kasbon, lembur
 * (Kepmenakertrans 102/2004), proses per batch, status
 * Draft → Terverifikasi → Final → Terbit, slip gaji, ekspor.
 *
 * PENTING: rumus & parameter WAJIB diverifikasi HR/konsultan pajak dan
 * diuji paralel minimal satu siklus sebelum dipakai produksi.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['80-payroll', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;

  /* ---------------- PARAMETER (berversi, berlaku_mulai) ---------------- */
  var j = function (a) { return JSON.stringify(a); };
  CC.PARAM_DEFAULT = {
    BPJS_KES_PRS: [0.04, 'Iuran BPJS Kesehatan ditanggung perusahaan'],
    BPJS_KES_KRY: [0.01, 'Iuran BPJS Kesehatan dipotong dari karyawan'],
    BPJS_KES_BATAS: [12000000, 'Batas atas upah BPJS Kesehatan'],
    JHT_PRS: [0.037, 'JHT perusahaan'], JHT_KRY: [0.02, 'JHT karyawan'],
    JP_PRS: [0.02, 'Jaminan Pensiun perusahaan'], JP_KRY: [0.01, 'Jaminan Pensiun karyawan'],
    JP_BATAS: [10547400, 'Batas upah Jaminan Pensiun (diperbarui tiap tahun — verifikasi!)'],
    JKK_PRS: [0.0024, 'JKK perusahaan (sesuai kelompok risiko)'], JKM_PRS: [0.003, 'JKM perusahaan'],
    POT_TERLAMBAT_PER_MENIT: [0, 'Potongan per menit keterlambatan (Rp)'],
    POTONG_ALPA: [1, '1 = potong gaji per hari alpa (gaji pokok / hari kerja)'],
    LEMBUR_PEMBAGI: [173, 'Upah sejam = 1/173 × (gaji pokok + tunjangan tetap)'],
    BIAYA_JABATAN_PERSEN: [0.05, 'Biaya jabatan (Desember)'], BIAYA_JABATAN_MAKS: [6000000, 'Maks biaya jabatan setahun'],
    PTKP_DASAR: [54000000, 'PTKP wajib pajak'], PTKP_KAWIN: [4500000, 'Tambahan kawin'], PTKP_TANGGUNGAN: [4500000, 'Per tanggungan (maks 3)'],
    PASAL17: [j([[60000000, 5], [250000000, 15], [500000000, 25], [5000000000, 30], [0, 35]]), 'Lapisan tarif Pasal 17 (batas atas, %) — 0 = tak terbatas'],
    TER_A: [j([[5400000, 0], [5650000, 0.25], [5950000, 0.5], [6300000, 0.75], [6750000, 1], [7500000, 1.25], [8550000, 1.5], [9650000, 1.75], [10050000, 2], [10350000, 2.25], [10700000, 2.5], [11050000, 3], [11600000, 3.5], [12500000, 4], [13750000, 5], [15100000, 6], [16950000, 7], [19750000, 8], [24150000, 9], [26450000, 10], [28000000, 11], [30050000, 12], [32400000, 13], [35400000, 14], [39100000, 15], [43850000, 16], [47800000, 17], [51400000, 18], [56300000, 19], [62200000, 20], [68600000, 21], [77500000, 22], [89000000, 23], [103000000, 24], [125000000, 25], [157000000, 26], [206000000, 27], [337000000, 28], [454000000, 29], [550000000, 30], [695000000, 31], [910000000, 32], [1400000000, 33], [0, 34]]), 'TER bulanan kategori A (TK/0, TK/1, K/0)'],
    TER_B: [j([[6200000, 0], [6500000, 0.25], [6850000, 0.5], [7300000, 0.75], [9200000, 1], [10750000, 1.5], [11250000, 2], [11600000, 2.5], [12600000, 3], [13600000, 4], [14950000, 5], [16400000, 6], [18450000, 7], [21850000, 8], [26000000, 9], [27700000, 10], [29350000, 11], [31450000, 12], [33950000, 13], [37100000, 14], [41100000, 15], [45800000, 16], [49500000, 17], [53800000, 18], [58500000, 19], [64000000, 20], [71000000, 21], [80000000, 22], [93000000, 23], [109000000, 24], [129000000, 25], [163000000, 26], [211000000, 27], [374000000, 28], [459000000, 29], [555000000, 30], [704000000, 31], [957000000, 32], [1405000000, 33], [0, 34]]), 'TER bulanan kategori B (TK/2, TK/3, K/1, K/2)'],
    TER_C: [j([[6600000, 0], [6950000, 0.25], [7350000, 0.5], [7800000, 0.75], [8850000, 1], [9800000, 1.25], [10950000, 1.5], [11200000, 1.75], [12050000, 2], [12950000, 3], [14150000, 4], [15550000, 5], [17050000, 6], [19500000, 7], [22700000, 8], [26600000, 9], [28100000, 10], [30100000, 11], [32600000, 12], [35400000, 13], [38900000, 14], [43000000, 15], [47400000, 16], [51200000, 17], [55800000, 18], [60400000, 19], [66700000, 20], [74500000, 21], [83200000, 22], [95600000, 23], [110000000, 24], [134000000, 25], [169000000, 26], [221000000, 27], [390000000, 28], [463000000, 29], [561000000, 30], [709000000, 31], [965000000, 32], [1419000000, 33], [0, 34]]), 'TER bulanan kategori C (K/3)'],
    ANOMALI_PERSEN: [20, 'Tandai anomali bila gaji bersih berubah lebih dari % ini dari bulan lalu']
  };
  CC.param = function (nama, tgl) {
    tgl = tgl || CC.env.waktu().tgl;
    var rows = D.all('Parameter_Pajak_BPJS').filter(function (r) { return r.nama_parameter === nama && (!r.berlaku_mulai || r.berlaku_mulai <= tgl); });
    var r = U.urut(rows, function (x) { return x.berlaku_mulai || ''; }, true)[0];
    var v = r ? r.nilai : (CC.PARAM_DEFAULT[nama] || [])[0];
    if (typeof v === 'string' && /^\s*\[/.test(v)) return U.json(v, []);
    return U.num(v);
  };

  /* ---------------- RUMUS ---------------- */
  CC.kategoriTER = function (ptkp) { ptkp = ptkp || 'TK/0'; if (['TK/0', 'TK/1', 'K/0'].indexOf(ptkp) > -1) return 'A'; if (ptkp === 'K/3') return 'C'; return 'B'; };
  CC.tarifTER = function (kat, bruto, tgl) {
    var tab = CC.param('TER_' + kat, tgl);
    for (var i = 0; i < tab.length; i++) if (!tab[i][0] || bruto <= tab[i][0]) return tab[i][1];
    return tab.length ? tab[tab.length - 1][1] : 0;
  };
  CC.nilaiPTKP = function (status, tgl) {
    var m = String(status || 'TK/0').match(/^(TK|K)\/(\d)$/) || ['', 'TK', '0'];
    return CC.param('PTKP_DASAR', tgl) + (m[1] === 'K' ? CC.param('PTKP_KAWIN', tgl) : 0) + Math.min(3, +m[2]) * CC.param('PTKP_TANGGUNGAN', tgl);
  };
  CC.pasal17 = function (pkp, tgl) {
    var lap = CC.param('PASAL17', tgl), sisa = Math.max(0, pkp), bawah = 0, pajak = 0;
    for (var i = 0; i < lap.length && sisa > 0; i++) { var atas = lap[i][0] || Infinity, porsi = Math.min(sisa, atas - bawah); pajak += porsi * lap[i][1] / 100; sisa -= porsi; bawah = atas; }
    return Math.floor(pajak);
  };
  /* Kepmenakertrans 102/2004: hari kerja jam-1 ×1,5, berikutnya ×2; hari libur (5 hari kerja) jam 1–8 ×2, ke-9 ×3, ke-10–11 ×4 */
  CC.upahLembur = function (jam, upahJam, hariKerja, enamHari) {
    var total = 0, sisa = jam;
    if (hariKerja) { total += Math.min(1, sisa) * 1.5; sisa -= Math.min(1, sisa); total += Math.max(0, sisa) * 2; }
    else { var a = enamHari ? 7 : 8, p1 = Math.min(a, sisa); total += p1 * 2; sisa -= p1; var p2 = Math.min(1, sisa); total += p2 * 3; sisa -= p2; total += Math.max(0, sisa) * 4; }
    return Math.round(total * upahJam);
  };

  function karyDalamPeriode(awal, akhir) {
    return U.urut(D.all('Data_Karyawan').filter(function (k) { return (!k.tgl_masuk || k.tgl_masuk <= akhir) && (k.status_aktif !== 'Tidak' || (k.tgl_keluar && k.tgl_keluar >= awal)); }), function (k) { return k.nip || k.nama; });
  }
  function periodeKey(per) { return per.tahun + '-' + U.pad(per.bulan); }

  /* hitung satu karyawan untuk satu periode (murni, tanpa tulis) */
  CC.hitungGaji = function (k, per, cache) {
    var ym = periodeKey(per), awal = ym + '-01', akhir = U.akhirBulan(ym), tP = akhir;
    var komp = D.get('Komponen_Gaji', k.id) || {}, P = function (n) { return CC.param(n, tP); };
    var mulai = k.tgl_masuk && k.tgl_masuk > awal ? k.tgl_masuk : awal, sampai = k.tgl_keluar && k.tgl_keluar < akhir && k.status_aktif === 'Tidak' ? k.tgl_keluar : akhir;
    var hkPenuh = CC.jumlahHariKerja(k.id, awal, akhir), hkAktif = mulai <= sampai ? CC.jumlahHariKerja(k.id, mulai, sampai) : 0;
    var faktor = hkPenuh ? Math.min(1, hkAktif / hkPenuh) : 1;
    var abs = (cache.abs[k.id] || []), hit = U.hitung(abs, 'status');
    var hadir = (hit.Hadir || 0) + (hit.Terlambat || 0), alpa = hit.Alpa || 0;
    var menitTelat = abs.reduce(function (s, r) { return s + U.num(r.menit_terlambat); }, 0);
    var gp = Math.round(U.num(komp.gaji_pokok) * faktor), tt = Math.round(U.num(komp.tunjangan_tetap) * faktor), ttt = U.num(komp.tunjangan_tidak_tetap);
    var makan = U.num(komp.uang_makan_per_hari) * hadir, transport = U.num(komp.uang_transport_per_hari) * hadir;
    var upahJam = (U.num(komp.gaji_pokok) + U.num(komp.tunjangan_tetap)) / (P('LEMBUR_PEMBAGI') || 173), jamLembur = 0, upahLembur = 0;
    (cache.lembur[k.id] || []).forEach(function (r) {
      var sh = CC.shiftKary(k.id, r.tgl_mulai), kerja = CC.hariKerja(r.tgl_mulai, sh), enam = String(sh.hari_kerja || '').split(',').length >= 6;
      jamLembur += U.num(r.durasi_jam_lembur); upahLembur += CC.upahLembur(U.num(r.durasi_jam_lembur), upahJam, kerja, enam);
    });
    var potTelat = Math.round(menitTelat * P('POT_TERLAMBAT_PER_MENIT')), potAlpa = P('POTONG_ALPA') && hkPenuh ? Math.round(U.num(komp.gaji_pokok) / hkPenuh * alpa) : 0;
    var kasbon = (cache.kasbon[k.id] || []).reduce(function (s, b) { return s + Math.min(U.num(b.cicilan_per_bulan), U.num(b.sisa)); }, 0);
    var dasar = gp + tt, ikutKes = komp.ikut_bpjs_kes !== 'Tidak', ikutTk = komp.ikut_bpjs_tk !== 'Tidak';
    var dasarKes = Math.min(dasar, P('BPJS_KES_BATAS') || dasar), dasarJP = Math.min(dasar, P('JP_BATAS') || dasar);
    var kesPrs = ikutKes ? Math.round(dasarKes * P('BPJS_KES_PRS')) : 0, kesKry = ikutKes ? Math.round(dasarKes * P('BPJS_KES_KRY')) : 0;
    var jhtPrs = ikutTk ? Math.round(dasar * P('JHT_PRS')) : 0, jhtKry = ikutTk ? Math.round(dasar * P('JHT_KRY')) : 0;
    var jpPrs = ikutTk ? Math.round(dasarJP * P('JP_PRS')) : 0, jpKry = ikutTk ? Math.round(dasarJP * P('JP_KRY')) : 0;
    var jkk = ikutTk ? Math.round(dasar * P('JKK_PRS')) : 0, jkm = ikutTk ? Math.round(dasar * P('JKM_PRS')) : 0;
    var penghasilan = gp + tt + ttt + makan + transport + upahLembur - potTelat - potAlpa;
    var bruto = penghasilan + jkk + jkm + kesPrs;                        // premi yang dibayar pemberi kerja menambah bruto pajak
    var kat = CC.kategoriTER(k.status_ptkp), tarif = CC.tarifTER(kat, bruto, tP), pph;
    if (Number(per.bulan) === 12) {                                       // masa pajak terakhir: Pasal 17 disetahunkan
      var ytd = cache.ytd[k.id] || { bruto: 0, pph: 0, iuran: 0 };
      var brutoSetahun = ytd.bruto + bruto, iuran = ytd.iuran + jhtKry + jpKry;
      var bj = Math.min(brutoSetahun * P('BIAYA_JABATAN_PERSEN'), P('BIAYA_JABATAN_MAKS'));
      var pkp = Math.floor(Math.max(0, brutoSetahun - bj - iuran - CC.nilaiPTKP(k.status_ptkp, tP)) / 1000) * 1000;
      pph = CC.pasal17(pkp, tP) - ytd.pph; tarif = '';
    } else pph = Math.floor(bruto * tarif / 100);
    var bpjsKry = kesKry + jhtKry + jpKry, bpjsPrs = kesPrs + jhtPrs + jpPrs + jkk + jkm;
    var bersih = penghasilan - kasbon - bpjsKry - pph;
    var lalu = cache.lalu[k.id], anomali = '';
    if (lalu && U.num(lalu.gaji_bersih) > 0) { var dlt = (bersih - U.num(lalu.gaji_bersih)) / U.num(lalu.gaji_bersih) * 100; if (Math.abs(dlt) > P('ANOMALI_PERSEN')) anomali = (dlt > 0 ? '+' : '') + Math.round(dlt) + '% dari bulan lalu'; }
    else if (!lalu && cache.adaLalu) anomali = 'Baru di periode ini';
    if (!U.num(komp.gaji_pokok)) anomali = 'Komponen gaji belum diisi';
    if (pph < 0) anomali = (anomali ? anomali + '; ' : '') + 'PPh lebih bayar ' + U.rupiah(-pph);
    return {
      id: per.id + '_' + k.id, id_periode: per.id, id_karyawan: k.id, nip: k.nip, nama: k.nama, departemen: k.departemen, jabatan: k.jabatan,
      hari_kerja: hkAktif, hari_hadir: hadir, menit_terlambat: menitTelat, hari_alpa: alpa, jam_lembur: Math.round(jamLembur * 100) / 100,
      gaji_pokok: gp, tunjangan_tetap: tt, tunjangan_tidak_tetap: ttt, total_tunjangan: tt + ttt, uang_makan: makan, uang_transport: transport, upah_lembur: upahLembur, bruto: bruto,
      potongan_terlambat: potTelat, potongan_alpa: potAlpa, potongan_kasbon: kasbon,
      bpjs_kes_kry: kesKry, bpjs_tk_kry: jhtKry + jpKry, bpjs_kes_prs: kesPrs, bpjs_tk_prs: jhtPrs + jpPrs + jkk + jkm, bpjs_karyawan: bpjsKry, bpjs_perusahaan: bpjsPrs,
      pph21: pph, kategori_ter: kat, tarif_ter: tarif, gaji_bersih: bersih, anomali: anomali, slip_file_id: '', status_slip: ''
    };
  };
  function siapkanCache(per) {
    var ym = periodeKey(per), awal = ym + '-01', akhir = U.akhirBulan(ym);
    var lalu = D.all('Periode_Payroll').filter(function (x) { return periodeKey(x) === U.tambahBulan(ym, -1); })[0];
    var rekapLalu = lalu ? D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === lalu.id; }) : [];
    var ytd = {};
    if (Number(per.bulan) === 12) {
      var perTahun = U.peta(D.all('Periode_Payroll').filter(function (x) { return String(x.tahun) === String(per.tahun) && Number(x.bulan) < 12 && (x.status === 'Final' || x.status === 'Terbit'); }));
      D.all('Rekap_Gaji_Bulanan').forEach(function (r) { if (!perTahun[r.id_periode]) return; var y = ytd[r.id_karyawan] = ytd[r.id_karyawan] || { bruto: 0, pph: 0, iuran: 0 }; y.bruto += U.num(r.bruto); y.pph += U.num(r.pph21); y.iuran += U.num(r.bpjs_tk_kry); });
    }
    return {
      abs: U.kelompok(D.all(CC.tabAbs(awal)), 'id_karyawan'),
      lembur: U.kelompok(D.all('Pengajuan').filter(function (r) { return r.kategori === 'Lembur' && r.status === 'Disetujui' && r.tgl_mulai >= awal && r.tgl_mulai <= akhir; }), 'id_karyawan'),
      kasbon: U.kelompok(D.all('Kasbon').filter(function (b) { return b.status === 'Aktif' && U.num(b.sisa) > 0 && (!b.tgl_mulai || b.tgl_mulai <= akhir); }), 'id_karyawan'),
      lalu: U.peta(rekapLalu, 'id_karyawan'), adaLalu: rekapLalu.length > 0, ytd: ytd
    };
  }

  /* ---------------- KOMPONEN, PARAMETER, KASBON ---------------- */
  aksi('pay.komponen', 'SA HR', function () {
    var km = U.peta(D.all('Komponen_Gaji'));
    return CC.karyAktif().map(function (k) { var c = km[k.id] || {}; return { id_karyawan: k.id, nip: k.nip, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, status_ptkp: k.status_ptkp, gaji_pokok: c.gaji_pokok || 0, tunjangan_tetap: c.tunjangan_tetap || 0, tunjangan_tidak_tetap: c.tunjangan_tidak_tetap || 0, uang_makan_per_hari: c.uang_makan_per_hari || 0, uang_transport_per_hari: c.uang_transport_per_hari || 0, ikut_bpjs_kes: c.ikut_bpjs_kes || 'Ya', ikut_bpjs_tk: c.ikut_bpjs_tk || 'Ya', ada: !!c.id }; });
  });
  aksi('pay.komponenSimpan', 'SA HR', function (ctx, p) {
    var k = D.get('Data_Karyawan', p.id_karyawan); if (!k) U.tolak('Karyawan tidak ditemukan.');
    var d = { id: k.id, id_karyawan: k.id };
    ['gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'uang_makan_per_hari', 'uang_transport_per_hari'].forEach(function (f) { var v = U.num(p[f], 0); if (v < 0) U.tolak('Nilai tidak boleh negatif.'); d[f] = Math.round(v); });
    d.ikut_bpjs_kes = p.ikut_bpjs_kes === 'Tidak' ? 'Tidak' : 'Ya'; d.ikut_bpjs_tk = p.ikut_bpjs_tk === 'Tidak' ? 'Tidak' : 'Ya';
    var lama = D.get('Komponen_Gaji', k.id);
    D.upsert(ctx, 'Komponen_Gaji', d);
    CC.audit(ctx, 'UBAH_KOMPONEN_GAJI', 'Penggajian', k.id, lama ? U.pilih(lama, Object.keys(d)) : 'baru', d);
    ctx.pesan = 'Komponen gaji ' + k.nama + ' tersimpan.'; return true;
  }, { tulis: true });
  aksi('pay.parameter', 'SA HR', function () {
    var rows = D.all('Parameter_Pajak_BPJS');
    return Object.keys(CC.PARAM_DEFAULT).map(function (n) {
      var riw = U.urut(rows.filter(function (r) { return r.nama_parameter === n; }), function (r) { return r.berlaku_mulai || ''; }, true);
      return { nama: n, keterangan: CC.PARAM_DEFAULT[n][1], nilai: riw.length ? riw[0].nilai : CC.PARAM_DEFAULT[n][0], berlaku_mulai: riw.length ? riw[0].berlaku_mulai : '', riwayat: riw.slice(0, 5) };
    });
  });
  aksi('pay.parameterSimpan', 'SA HR', function (ctx, p) {
    if (!CC.PARAM_DEFAULT[p.nama_parameter]) U.tolak('Parameter tidak dikenal.');
    U.wajib(p, ['nilai:Nilai', 'berlaku_mulai:Berlaku mulai']);
    var v = String(p.nilai).trim();
    if (/^\[/.test(v)) { var arr = U.json(v, null); if (!Array.isArray(arr) || !arr.every(function (x) { return Array.isArray(x) && x.length === 2 && isFinite(x[0]) && isFinite(x[1]); })) U.tolak('Format tabel harus [[batas_atas, tarif%], ...].'); }
    else if (!isFinite(Number(v))) U.tolak('Nilai harus angka.');
    var lama = CC.param(p.nama_parameter, p.berlaku_mulai);
    D.insert(ctx, 'Parameter_Pajak_BPJS', { nama_parameter: p.nama_parameter, nilai: v, berlaku_mulai: p.berlaku_mulai, keterangan: U.str(p.keterangan, 300) });
    CC.audit(ctx, 'UBAH_PARAMETER_PAJAK', 'Penggajian', p.nama_parameter, lama, { nilai: v, berlaku_mulai: p.berlaku_mulai });
    ctx.pesan = 'Parameter ' + p.nama_parameter + ' berlaku mulai ' + U.tglIndo(p.berlaku_mulai) + '.'; return true;
  }, { tulis: true });
  aksi('pay.kasbon', 'SA HR', function () {
    var pk = CC.petaKary();
    return D.all('Kasbon').map(function (b) { var o = {}; Object.keys(b).forEach(function (x) { o[x] = b[x]; }); o.nama = (pk[b.id_karyawan] || {}).nama; return o; });
  });
  aksi('pay.kasbonSimpan', 'SA HR', function (ctx, p) {
    U.wajib(p, ['id_karyawan:Karyawan', 'total:Total', 'cicilan_per_bulan:Cicilan']);
    var total = U.num(p.total), cic = U.num(p.cicilan_per_bulan); if (total <= 0 || cic <= 0) U.tolak('Total dan cicilan harus lebih dari 0.');
    if (cic > total) U.tolak('Cicilan tidak boleh melebihi total.');
    var d = { id_karyawan: p.id_karyawan, total: total, cicilan_per_bulan: cic, tgl_mulai: p.tgl_mulai || CC.env.waktu().tgl, keterangan: U.str(p.keterangan, 300) };
    var lama = p.id ? D.get('Kasbon', p.id) : null, r;
    if (lama) { d.sisa = Math.max(0, U.num(lama.sisa) + (total - U.num(lama.total))); d.status = p.status || (d.sisa > 0 ? 'Aktif' : 'Lunas'); r = D.update(ctx, 'Kasbon', lama.id, d); }
    else { d.sisa = total; d.status = 'Aktif'; r = D.insert(ctx, 'Kasbon', d); }
    CC.audit(ctx, lama ? 'UBAH_KASBON' : 'TAMBAH_KASBON', 'Penggajian', r.id, lama ? U.pilih(lama, ['total', 'cicilan_per_bulan', 'sisa']) : '', d);
    ctx.pesan = 'Kasbon tersimpan.'; return r;
  }, { tulis: true });

  /* ---------------- PERIODE & PROSES BATCH ---------------- */
  function ringkasPeriode(per) {
    var rows = D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === per.id; });
    var s = function (f) { return rows.reduce(function (a, r) { return a + U.num(r[f]); }, 0); };
    return { karyawan: rows.length, bersih: s('gaji_bersih'), pph: s('pph21'), bpjsKry: s('bpjs_karyawan'), bpjsPrs: s('bpjs_perusahaan'), kasbon: s('potongan_kasbon'), tunjangan: s('total_tunjangan') + s('uang_makan') + s('uang_transport') + s('upah_lembur'), pokok: s('gaji_pokok'), potongan: s('bpjs_karyawan') + s('potongan_kasbon') + s('potongan_terlambat') + s('potongan_alpa'), biaya: s('gaji_bersih') + s('pph21') + s('bpjs_karyawan') + s('potongan_kasbon') + s('bpjs_perusahaan'), anomali: rows.filter(function (r) { return r.anomali; }).length, slipTerbit: rows.filter(function (r) { return r.status_slip === 'Terkirim' || r.status_slip === 'Dibuat'; }).length };
  }
  aksi('pay.periode', 'SA HR', function () {
    return U.urut(D.all('Periode_Payroll'), function (x) { return periodeKey(x); }, true).map(function (x) { var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); o.label = U.namaBulan(periodeKey(x)); o.ringkas = ringkasPeriode(x); return o; });
  });
  aksi('pay.periodeBuat', 'SA HR', function (ctx, p) {
    var b = U.num(p.bulan), t = U.num(p.tahun); if (b < 1 || b > 12 || t < 2000) U.tolak('Bulan/tahun tidak valid.');
    if (D.all('Periode_Payroll').some(function (x) { return Number(x.bulan) === b && Number(x.tahun) === t; })) U.tolak('Periode ' + U.BULAN[b - 1] + ' ' + t + ' sudah ada.');
    ctx.pesan = 'Periode ' + U.BULAN[b - 1] + ' ' + t + ' dibuat.';
    return D.insert(ctx, 'Periode_Payroll', { bulan: b, tahun: t, status: 'Draft', diproses_oleh: '', tgl_proses: '', progres: 0, total_karyawan: 0, total_biaya: 0, kasbon_diterapkan: '', catatan: '' });
  }, { tulis: true });
  aksi('pay.proses', 'SA HR', function (ctx, p) {
    var per = D.get('Periode_Payroll', p.id); if (!per) U.tolak('Periode tidak ditemukan.');
    if (per.status !== 'Draft') U.tolak('Hanya periode berstatus Draft yang dapat diproses. Kembalikan ke Draft dahulu.');
    var ym = periodeKey(per), daftar = karyDalamPeriode(ym + '-01', U.akhirBulan(ym)), batch = U.num(CC.set('PAYROLL_BATCH'), 40) || 40;
    var mulai = Math.max(0, U.num(p.mulai)), bagian = daftar.slice(mulai, mulai + batch), cache = siapkanCache(per);
    if (mulai === 0) {          // proses ulang dari awal: buang baris karyawan yang tidak lagi termasuk
      var ada = U.peta(daftar); D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === per.id && !ada[r.id_karyawan]; }).forEach(function (r) { D.remove('Rekap_Gaji_Bulanan', r.id); });
    }
    bagian.forEach(function (k) { D.upsert(ctx, 'Rekap_Gaji_Bulanan', CC.hitungGaji(k, per, cache)); });
    var berikut = mulai + bagian.length, selesai = berikut >= daftar.length;
    var patch = { progres: Math.round(berikut / Math.max(1, daftar.length) * 100), total_karyawan: daftar.length, diproses_oleh: ctx.u.email, tgl_proses: CC.env.waktu().ts };
    if (selesai) patch.total_biaya = ringkasPeriode(per).biaya;
    D.update(ctx, 'Periode_Payroll', per.id, patch);
    if (selesai) CC.audit(ctx, 'PROSES_PAYROLL', 'Penggajian', per.id, '', { karyawan: daftar.length, total: patch.total_biaya });
    return { mulai_berikut: berikut, total: daftar.length, selesai: selesai, progres: patch.progres };
  }, { tulis: true });
  aksi('pay.rekap', 'SA HR', function (ctx, p) {
    var per = D.get('Periode_Payroll', p.id); if (!per) U.tolak('Periode tidak ditemukan.');
    var ym = periodeKey(per), lalu = D.all('Periode_Payroll').filter(function (x) { return periodeKey(x) === U.tambahBulan(ym, -1); })[0];
    var rLalu = lalu ? U.peta(D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === lalu.id; }), 'id_karyawan') : {};
    var pk = CC.petaKary();
    var rows = U.urut(D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === per.id; }), function (r) { return r.nama; }).map(function (r) {
      var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; }); delete o.slip_file_id; o.bersih_lalu = rLalu[r.id_karyawan] ? U.num(rLalu[r.id_karyawan].gaji_bersih) : null; o.foto_url = (pk[r.id_karyawan] || {}).foto_url; return o;
    });
    var o2 = {}; Object.keys(per).forEach(function (k) { o2[k] = per[k]; }); o2.label = U.namaBulan(ym);
    return { periode: o2, rows: rows, ringkas: ringkasPeriode(per), ringkasLalu: lalu ? ringkasPeriode(lalu) : null };
  });
  var ALUR = { Draft: ['Terverifikasi'], Terverifikasi: ['Draft', 'Final'], Final: [], Terbit: [] };
  aksi('pay.status', 'SA HR', function (ctx, p) {
    var per = D.get('Periode_Payroll', p.id); if (!per) U.tolak('Periode tidak ditemukan.');
    if ((ALUR[per.status] || []).indexOf(p.status) < 0) U.tolak('Perubahan status ' + per.status + ' → ' + p.status + ' tidak diizinkan.' + (per.status === 'Final' ? ' Periode Final terkunci.' : ''));
    var r = ringkasPeriode(per);
    if (p.status === 'Terverifikasi' && (!r.karyawan || U.num(per.progres) < 100)) U.tolak('Proses payroll sampai 100% sebelum verifikasi.');
    if (p.status === 'Final') {          // kunci + terapkan potongan kasbon sekali saja
      if (!per.kasbon_diterapkan) D.all('Rekap_Gaji_Bulanan').forEach(function (x) {
        if (x.id_periode !== per.id || !U.num(x.potongan_kasbon)) return;
        var sisaPot = U.num(x.potongan_kasbon);
        D.all('Kasbon').filter(function (b) { return b.id_karyawan === x.id_karyawan && b.status === 'Aktif' && U.num(b.sisa) > 0; }).forEach(function (b) { if (sisaPot <= 0) return; var pot = Math.min(sisaPot, U.num(b.cicilan_per_bulan), U.num(b.sisa)); sisaPot -= pot; var s = U.num(b.sisa) - pot; D.update(ctx, 'Kasbon', b.id, { sisa: s, status: s <= 0 ? 'Lunas' : 'Aktif' }); });
      });
      D.update(ctx, 'Periode_Payroll', per.id, { kasbon_diterapkan: CC.env.waktu().ts });
    }
    D.update(ctx, 'Periode_Payroll', per.id, { status: p.status });
    CC.audit(ctx, 'STATUS_PAYROLL', 'Penggajian', per.id, { status: per.status }, { status: p.status });
    ctx.pesan = 'Status periode: ' + p.status + '.'; return true;
  }, { tulis: true });
  aksi('pay.koreksi', 'SA HR', function (ctx, p) {           // koreksi manual satu baris saat Draft
    var r = D.get('Rekap_Gaji_Bulanan', p.id); if (!r) U.tolak('Baris tidak ditemukan.');
    var per = D.get('Periode_Payroll', r.id_periode); if (!per || per.status !== 'Draft') U.tolak('Koreksi hanya saat status Draft.');
    U.wajib(p, ['alasan:Alasan koreksi']);
    var patch = {}; ['tunjangan_tidak_tetap', 'potongan_kasbon', 'pph21'].forEach(function (f) { if (p[f] !== undefined && p[f] !== '') patch[f] = U.num(p[f]); });
    var n = {}; Object.keys(r).forEach(function (k) { n[k] = r[k]; }); Object.keys(patch).forEach(function (k) { n[k] = patch[k]; });
    patch.total_tunjangan = U.num(n.tunjangan_tetap) + U.num(n.tunjangan_tidak_tetap);
    patch.gaji_bersih = U.num(n.gaji_pokok) + patch.total_tunjangan + U.num(n.uang_makan) + U.num(n.uang_transport) + U.num(n.upah_lembur) - U.num(n.potongan_terlambat) - U.num(n.potongan_alpa) - U.num(n.potongan_kasbon) - U.num(n.bpjs_karyawan) - U.num(n.pph21);
    patch.anomali = 'Koreksi manual: ' + U.str(p.alasan, 120);
    D.update(ctx, 'Rekap_Gaji_Bulanan', r.id, patch);
    CC.audit(ctx, 'KOREKSI_PAYROLL', 'Penggajian', r.id, U.pilih(r, Object.keys(patch)), patch);
    ctx.pesan = 'Koreksi tersimpan.'; return true;
  }, { tulis: true });

  /* ---------------- TERBITKAN SLIP (antrean, diproses per batch) ---------------- */
  aksi('pay.terbit', 'SA HR', function (ctx, p) {
    var per = D.get('Periode_Payroll', p.id); if (!per) U.tolak('Periode tidak ditemukan.');
    if (per.status !== 'Final') U.tolak('Periode harus berstatus Final sebelum diterbitkan.');
    var rows = D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === per.id; }), w = CC.env.waktu().ts;
    rows.forEach(function (r) { D.update(ctx, 'Rekap_Gaji_Bulanan', r.id, { status_slip: 'Antri' }); });
    D.insertBanyak(ctx, 'Antrean_Kerja', rows.map(function (r) { return { jenis: 'SLIP', ref_id: r.id, data: '', status: 'Antri', percobaan: 0, pesan: '', dibuat: w, selesai: '' }; }));
    D.update(ctx, 'Periode_Payroll', per.id, { status: 'Terbit' });
    CC.audit(ctx, 'TERBITKAN_SLIP', 'Penggajian', per.id, '', rows.length + ' slip');
    ctx.pesan = rows.length + ' slip masuk antrean pembuatan PDF.'; return { total: rows.length };
  }, { tulis: true });
  /* membuat PDF slip di luar kunci (lambat), lalu mencatat hasil di dalam kunci singkat */
  CC.prosesSlip = function (ctx, batas) {
    var jobs = D.all('Antrean_Kerja').filter(function (x) { return x.jenis === 'SLIP' && x.status === 'Antri'; }).slice(0, batas || 6), hasil = [];
    jobs.forEach(function (job) {
      var r = D.get('Rekap_Gaji_Bulanan', job.ref_id); if (!r) { hasil.push({ job: job, ok: false, pesan: 'Rekap hilang' }); return; }
      var per = D.get('Periode_Payroll', r.id_periode), k = D.get('Data_Karyawan', r.id_karyawan) || {};
      try { var f = CC.env.buatSlip(r, per, k); hasil.push({ job: job, ok: true, fileId: f.id, terkirim: f.terkirim, k: k, r: r, per: per }); }
      catch (e) { hasil.push({ job: job, ok: false, pesan: e.message }); }
    });
    CC.env.kunci(function () {
      hasil.forEach(function (h) {
        var w = CC.env.waktu().ts;
        if (h.ok) {
          D.update(ctx, 'Rekap_Gaji_Bulanan', h.job.ref_id, { slip_file_id: h.fileId, status_slip: h.terkirim ? 'Terkirim' : 'Dibuat' });
          D.update(ctx, 'Antrean_Kerja', h.job.id, { status: 'Selesai', selesai: w, pesan: h.terkirim ? 'Email terkirim' : '' });
          CC.beritahu(h.k.email, 'Slip gaji terbit', 'Slip gaji ' + U.namaBulan(periodeKey(h.per)) + ' tersedia.', '#/slip');
          CC.notif('SLIP_TERBIT', { nama: h.k.nama, hp: h.k.no_hp, email: '' }, { periode: U.namaBulan(periodeKey(h.per)) }, h.r.id);
        } else {
          var n = U.num(h.job.percobaan) + 1;
          D.update(ctx, 'Antrean_Kerja', h.job.id, { percobaan: n, status: n >= 3 ? 'Gagal' : 'Antri', pesan: h.pesan });
          if (n >= 3) D.update(ctx, 'Rekap_Gaji_Bulanan', h.job.ref_id, { status_slip: 'Gagal' });
        }
      });
    });
    var sisa = D.all('Antrean_Kerja').filter(function (x) { return x.jenis === 'SLIP' && x.status === 'Antri'; }).length;
    return { diproses: hasil.length, berhasil: hasil.filter(function (h) { return h.ok; }).length, sisa: sisa, galat: hasil.filter(function (h) { return !h.ok; }).map(function (h) { return h.pesan; }).slice(0, 5) };
  };
  aksi('pay.slipProses', 'SA HR', function (ctx) { return CC.prosesSlip(ctx, 6); });
  aksi('pay.slipUlang', 'SA HR', function (ctx, p) {
    var r = D.get('Rekap_Gaji_Bulanan', p.id); if (!r) U.tolak('Baris tidak ditemukan.');
    D.update(ctx, 'Rekap_Gaji_Bulanan', r.id, { status_slip: 'Antri' });
    D.insert(ctx, 'Antrean_Kerja', { jenis: 'SLIP', ref_id: r.id, data: '', status: 'Antri', percobaan: 0, pesan: '', dibuat: CC.env.waktu().ts, selesai: '' });
    ctx.pesan = 'Slip dijadwalkan ulang.'; return true;
  }, { tulis: true });

  /* ---------------- SLIP UNTUK KARYAWAN (hanya milik sendiri) ---------------- */
  aksi('pay.slipSaya', 'SA HR MGR KRY', function (ctx) {
    var per = U.peta(D.all('Periode_Payroll').filter(function (x) { return x.status === 'Terbit'; }));
    return U.urut(D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_karyawan === ctx.u.id_karyawan && per[r.id_periode]; }), function (r) { return periodeKey(per[r.id_periode]); }, true)
      .map(function (r) { return { id: r.id, periode: U.namaBulan(periodeKey(per[r.id_periode])), ym: periodeKey(per[r.id_periode]), gaji_bersih: r.gaji_bersih, pdf: !!r.slip_file_id }; });
  });
  function slipBoleh(ctx, r) { if (!r) U.tolak('Slip tidak ditemukan.'); if (r.id_karyawan !== ctx.u.id_karyawan && !CC.isHR(ctx)) throw U.galat('FORBIDDEN', 'Slip gaji hanya dapat dilihat pemiliknya.'); var per = D.get('Periode_Payroll', r.id_periode); if (!CC.isHR(ctx) && (!per || per.status !== 'Terbit')) U.tolak('Slip belum diterbitkan.'); return per; }
  aksi('pay.slipDetail', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Rekap_Gaji_Bulanan', p.id), per = slipBoleh(ctx, r), k = D.get('Data_Karyawan', r.id_karyawan) || {};
    var o = {}; Object.keys(r).forEach(function (x) { o[x] = r[x]; }); delete o.slip_file_id; o.pdf = !!r.slip_file_id;
    o.periode = U.namaBulan(periodeKey(per)); o.perusahaan = CC.set('NAMA_PERUSAHAAN'); o.alamat = CC.set('ALAMAT_PERUSAHAAN'); o.logo = CC.set('LOGO_URL');
    o.bank = k.bank; o.no_rekening = k.no_rekening ? '••••' + String(k.no_rekening).slice(-4) : ''; o.status_ptkp = k.status_ptkp;
    return o;
  });
  aksi('pay.slipUnduh', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Rekap_Gaji_Bulanan', p.id), per = slipBoleh(ctx, r);
    if (!r.slip_file_id) U.tolak('PDF slip belum dibuat. Coba beberapa menit lagi.');
    var f = CC.env.bacaBerkas(r.slip_file_id); f.nama = 'Slip_' + r.nip + '_' + periodeKey(per) + '.pdf'; return f;
  });
  aksi('pay.ekspor', 'SA HR', function (ctx, p) {
    var per = D.get('Periode_Payroll', p.id); if (!per) U.tolak('Periode tidak ditemukan.');
    var pk = CC.petaKary();
    CC.audit(ctx, 'EKSPOR_PAYROLL', 'Penggajian', per.id);
    return D.all('Rekap_Gaji_Bulanan').filter(function (r) { return r.id_periode === per.id; }).map(function (r) {
      var k = pk[r.id_karyawan] || {}, o = {}; Object.keys(r).forEach(function (x) { o[x] = r[x]; }); delete o.slip_file_id; o.bank = k.bank; o.no_rekening = k.no_rekening; o.nama_rekening = k.nama_rekening || k.nama; o.npwp = k.npwp; o.status_ptkp = k.status_ptkp; return o;
    });
  });

  /* ringkasan untuk dashboard HR */
  CC.ringkasPayroll = function (bulan) {
    var semua = U.urut(D.all('Periode_Payroll'), function (x) { return periodeKey(x); }, true);
    var per = bulan ? semua.filter(function (x) { return periodeKey(x) === bulan; })[0] : semua.filter(function (x) { return x.status !== 'Draft'; })[0] || semua[0];
    if (!per) return { ada: false, pilihan: [] };
    var r = ringkasPeriode(per), lalu = semua.filter(function (x) { return periodeKey(x) === U.tambahBulan(periodeKey(per), -1); })[0], rl = lalu ? ringkasPeriode(lalu) : null;
    return { ada: true, bulan: periodeKey(per), label: U.namaBulan(periodeKey(per)), status: per.status, total: r.biaya, delta: rl && rl.biaya ? U.persen(r.biaya - rl.biaya, rl.biaya) : null, labelLalu: lalu ? U.namaBulan(periodeKey(lalu)) : '', rincian: [{ nama: 'Gaji Bersih', nilai: r.bersih }, { nama: 'Tunjangan/Benefit', nilai: r.bpjsPrs }, { nama: 'Pajak', nilai: r.pph }, { nama: 'Potongan', nilai: r.bpjsKry + r.kasbon }], pilihan: semua.slice(0, 12).map(function (x) { return { bulan: periodeKey(x), label: U.namaBulan(periodeKey(x)) }; }) };
  };
}]);
