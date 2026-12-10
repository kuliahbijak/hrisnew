/* =====================================================================
 * HR-Core · Logika Laporan: 9 jenis laporan, masing-masing berisi data
 * grafik + tabel berfilter. PDF berkop dibuat dari HTML yang sama.
 * Akses mengikuti peran (Manager = tim; Payroll = HR saja).
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['95-laporan', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  CC.LAPORAN = [
    { id: 'absensi', label: 'Rekap Absensi' }, { id: 'cuti', label: 'Rekap Cuti & Lembur' }, { id: 'karyawan', label: 'Daftar & Mutasi Karyawan' },
    { id: 'kontrak', label: 'Kontrak Berakhir' }, { id: 'kompetensi', label: 'Gap Kompetensi' }, { id: 'training', label: 'Realisasi Training & Anggaran', hr: 1 },
    { id: 'kinerja', label: 'Rekap Penilaian Kinerja' }, { id: 'payroll', label: 'Rekap Payroll', hr: 1 }, { id: 'rekrutmen', label: 'Rekrutmen per Lowongan' }
  ];
  function bulanDalam(dari, sampai) { var r = [], b = dari, n = 0; while (b <= sampai && n < 24) { r.push(b); b = U.tambahBulan(b, 1); n++; } return r; }
  function k(kunci, label, tipe) { return { k: kunci, label: label, tipe: tipe || 'teks' }; }

  CC.dataLaporan = function (ctx, p) {
    var jenis = p.jenis || 'absensi', def = CC.LAPORAN.filter(function (x) { return x.id === jenis; })[0];
    if (!def) U.tolak('Jenis laporan tidak dikenal.');
    if (def.hr && !CC.isHR(ctx)) throw U.galat('FORBIDDEN', 'Laporan ini hanya untuk HR Admin.');
    var hari = CC.env.waktu().tgl, sampai = p.sampai || U.bulanIni(hari), dari = p.dari || U.tambahBulan(sampai, -5);
    if (dari > sampai) { var t = dari; dari = sampai; sampai = t; }
    var bln = bulanDalam(dari, sampai), l = CC.lingkup(ctx), dep = p.departemen || '', pk = CC.petaKary();
    var lingkupK = function (idk) { var x = pk[idk]; return (!l || l[idk]) && (!dep || (x && x.departemen === dep)); };
    var out = { jenis: jenis, judul: def.label, dari: dari, sampai: sampai, departemen: dep, grafik: null, kolom: [], baris: [] };

    if (jenis === 'absensi') {
      var seriT = [], seriL = [], baris = {};
      bln.forEach(function (b) {
        var rows = D.all(CC.tabAbs(b + '-01')).filter(function (r) { return lingkupK(r.id_karyawan); });
        var hd = rows.filter(function (r) { return r.status === 'Hadir'; }).length, tl = rows.filter(function (r) { return r.status === 'Terlambat'; }).length, tot = rows.filter(function (r) { return r.status !== 'Cuti' && r.status !== 'Izin' && r.status !== 'Sakit'; }).length;
        seriT.push(U.persen(hd, tot)); seriL.push(U.persen(tl, tot));
        rows.forEach(function (r) { var d = (pk[r.id_karyawan] || {}).departemen || '-', key = r.tanggal + '|' + d, o = baris[key] = baris[key] || { tanggal: r.tanggal, departemen: d, hadir: 0, terlambat: 0, absen: 0, cuti: 0 }; if (r.status === 'Hadir') o.hadir++; else if (r.status === 'Terlambat') { o.terlambat++; } else if (r.status === 'Alpa') o.absen++; else o.cuti++; });
      });
      if (p.status) Object.keys(baris).forEach(function (x) { if (!baris[x][p.status.toLowerCase()]) delete baris[x]; });
      out.grafik = { tipe: 'bar', label: bln.map(function (b) { return U.BLN[+b.slice(5) - 1]; }), seri: [{ nama: 'Hadir Tepat Waktu (%)', data: seriT }, { nama: 'Terlambat (%)', data: seriL }] };
      out.kolom = [k('tanggal', 'Tanggal', 'tgl'), k('departemen', 'Departemen'), k('hadir', 'Jumlah Hadir', 'angka'), k('terlambat', 'Terlambat', 'angka'), k('absen', 'Absen', 'angka'), k('cuti', 'Cuti/Izin', 'angka'), k('persen', 'Persentase Kehadiran', 'persen')];
      out.baris = U.urut(Object.keys(baris).map(function (x) { var o = baris[x]; var n = o.hadir + o.terlambat + o.absen; o.persen = n ? U.persen(o.hadir + o.terlambat, n) : ''; o.hadir += o.terlambat; return o; }), function (o) { return o.tanggal + o.departemen; }, true);
    }
    else if (jenis === 'cuti') {
      var a = dari + '-01', z = U.akhirBulan(sampai);
      var rows = D.all('Pengajuan').filter(function (r) { return r.tgl_mulai <= z && r.tgl_selesai >= a && lingkupK(r.id_karyawan) && (!p.status || r.status === p.status); });
      var kat = ['Cuti', 'Izin', 'Sakit', 'Lembur'];
      out.grafik = { tipe: 'bar', label: bln.map(function (b) { return U.BLN[+b.slice(5) - 1]; }), seri: kat.map(function (c) { return { nama: c, data: bln.map(function (b) { return rows.filter(function (r) { return r.kategori === c && U.bulanIni(r.tgl_mulai) === b && r.status === 'Disetujui'; }).length; }) }; }) };
      out.kolom = [k('nama', 'Karyawan'), k('departemen', 'Departemen'), k('jenis', 'Jenis'), k('tgl_mulai', 'Mulai', 'tgl'), k('tgl_selesai', 'Selesai', 'tgl'), k('durasi', 'Durasi'), k('status', 'Status', 'status')];
      out.baris = U.urut(rows, function (r) { return r.tgl_mulai; }, true).map(function (r) { var x = pk[r.id_karyawan] || {}; return { nama: x.nama, departemen: x.departemen, jenis: r.jenis, tgl_mulai: r.tgl_mulai, tgl_selesai: r.tgl_selesai, durasi: r.kategori === 'Lembur' ? r.durasi_jam_lembur + ' jam' : r.durasi_hari + ' hari', status: r.status }; });
    }
    else if (jenis === 'karyawan') {
      var semua = D.all('Data_Karyawan').filter(function (x) { return lingkupK(x.id); });
      var masuk = bln.map(function (b) { return semua.filter(function (x) { return U.bulanIni(x.tgl_masuk || '') === b; }).length; }), keluar = bln.map(function (b) { return semua.filter(function (x) { return x.status_aktif === 'Tidak' && U.bulanIni(x.tgl_keluar || '') === b; }).length; });
      out.grafik = { tipe: 'bar', label: bln.map(function (b) { return U.BLN[+b.slice(5) - 1]; }), seri: [{ nama: 'Masuk', data: masuk }, { nama: 'Keluar (turnover)', data: keluar }] };
      var aktifN = semua.filter(function (x) { return x.status_aktif !== 'Tidak'; }).length;
      out.ringkas = { aktif: aktifN, turnover: U.persen(keluar.reduce(function (s, x) { return s + x; }, 0), Math.max(1, aktifN)), perStatus: U.hitung(semua.filter(function (x) { return x.status_aktif !== 'Tidak'; }), 'status_kepegawaian') };
      var mut = D.all('Riwayat_Jabatan').filter(function (r) { return lingkupK(r.id_karyawan) && U.bulanIni(r.tgl_efektif) >= dari && U.bulanIni(r.tgl_efektif) <= sampai; });
      out.kolom = [k('nip', 'NIP'), k('nama', 'Nama'), k('departemen', 'Departemen'), k('jabatan', 'Jabatan'), k('status_kepegawaian', 'Status', 'status'), k('tgl_masuk', 'Tgl Masuk', 'tgl'), k('aktif', 'Aktif'), k('mutasi', 'Mutasi/Promosi pada periode')];
      var mutK = U.kelompok(mut, 'id_karyawan');
      out.baris = semua.filter(function (x) { return !p.status || x.status_kepegawaian === p.status; }).map(function (x) { return { nip: x.nip, nama: x.nama, departemen: x.departemen, jabatan: x.jabatan, status_kepegawaian: x.status_kepegawaian, tgl_masuk: x.tgl_masuk, aktif: x.status_aktif === 'Tidak' ? 'Keluar ' + (x.tgl_keluar || '') : 'Aktif', mutasi: (mutK[x.id] || []).map(function (r) { return r.jenis + ' ' + r.tgl_efektif; }).join('; ') }; });
    }
    else if (jenis === 'kontrak') {
      var akhirZ = U.akhirBulan(sampai), awalA = hari < dari + '-01' ? hari : dari + '-01';
      var ks = CC.karyAktif().filter(function (x) { return lingkupK(x.id) && x.tgl_kontrak_berakhir && x.tgl_kontrak_berakhir >= awalA && x.tgl_kontrak_berakhir <= akhirZ; });
      out.grafik = { tipe: 'bar', label: bln.map(function (b) { return U.BLN[+b.slice(5) - 1]; }), seri: [{ nama: 'Kontrak berakhir', data: bln.map(function (b) { return ks.filter(function (x) { return U.bulanIni(x.tgl_kontrak_berakhir) === b; }).length; }) }] };
      out.kolom = [k('nip', 'NIP'), k('nama', 'Nama'), k('departemen', 'Departemen'), k('jabatan', 'Jabatan'), k('status_kepegawaian', 'Status', 'status'), k('tgl_kontrak_berakhir', 'Berakhir', 'tgl'), k('sisa', 'Sisa Hari', 'angka')];
      out.baris = U.urut(ks, function (x) { return x.tgl_kontrak_berakhir; }).map(function (x) { return { nip: x.nip, nama: x.nama, departemen: x.departemen, jabatan: x.jabatan, status_kepegawaian: x.status_kepegawaian, tgl_kontrak_berakhir: x.tgl_kontrak_berakhir, sisa: U.selisihHari(hari, x.tgl_kontrak_berakhir) }; });
    }
    else if (jenis === 'kompetensi') {
      var komp = U.peta(D.all('Master_Kompetensi')), baris2 = [], per = {};
      CC.karyAktif().filter(function (x) { return lingkupK(x.id); }).forEach(function (x) {
        var t = CC.targetKompetensi(x), ak = CC.levelAktual(x.id);
        Object.keys(t).forEach(function (c) { var m = komp[c] || {}, g = (ak[c] || 0) - t[c]; var s = per[c] = per[c] || { nama: m.nama, ok: 0, n: 0 }; s.n++; if (g >= 0) s.ok++; if (!p.status || (p.status === 'Gap' ? g < 0 : g >= 0)) baris2.push({ nama: x.nama, departemen: x.departemen, jabatan: x.jabatan, kompetensi: m.nama, kategori: m.kategori, target: t[c], aktual: ak[c] || 0, gap: g }); });
      });
      out.grafik = { tipe: 'bar', label: Object.keys(per).map(function (c) { return per[c].nama; }), seri: [{ nama: 'Target tercapai (%)', data: Object.keys(per).map(function (c) { return U.persen(per[c].ok, per[c].n); }) }] };
      out.kolom = [k('nama', 'Karyawan'), k('departemen', 'Departemen'), k('jabatan', 'Jabatan'), k('kompetensi', 'Kompetensi'), k('target', 'Target', 'angka'), k('aktual', 'Aktual', 'angka'), k('gap', 'Gap', 'gap')];
      out.baris = U.urut(baris2, function (r) { return r.gap; });
    }
    else if (jenis === 'training') {
      var tahun = sampai.slice(0, 4), ang = CC.A['trn.anggaran'].fn(ctx, { tahun: tahun });
      out.grafik = { tipe: 'bar', label: U.BLN, seri: [{ nama: 'Realisasi biaya', data: ang.perBulan }, { nama: 'Anggaran / bulan', data: U.BLN.map(function () { return Math.round(ang.anggaran / 12); }) }] };
      out.ringkas = { anggaran: ang.anggaran, realisasi: ang.realisasi, persen: ang.persen };
      out.kolom = [k('judul', 'Program'), k('jenis', 'Jenis'), k('peserta', 'Peserta', 'angka'), k('biaya', 'Biaya', 'rupiah')];
      out.baris = ang.perProgram;
    }
    else if (jenis === 'kinerja') {
      var perK = U.peta(D.all('Periode_Penilaian').filter(function (x) { return U.bulanIni(x.tgl_selesai) >= dari && U.bulanIni(x.tgl_mulai) <= sampai; }));
      var pn = D.all('Penilaian').filter(function (r) { return perK[r.id_periode] && lingkupK(r.id_karyawan) && (!p.status || r.status === p.status); });
      var pred = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang', 'Sangat Kurang'], hp = U.hitung(pn.filter(function (r) { return r.predikat; }), 'predikat');
      out.grafik = { tipe: 'bar', label: pred, seri: [{ nama: 'Jumlah karyawan', data: pred.map(function (x) { return hp[x] || 0; }) }] };
      out.kolom = [k('periode', 'Periode'), k('nama', 'Karyawan'), k('departemen', 'Departemen'), k('skor_kpi', 'KPI', 'angka'), k('skor_perilaku', 'Perilaku', 'angka'), k('skor_kompetensi', 'Kompetensi', 'angka'), k('skor_akhir', 'Skor Akhir', 'angka'), k('predikat', 'Predikat'), k('rekomendasi', 'Rekomendasi'), k('status', 'Status', 'status')];
      out.baris = pn.map(function (r) { var x = pk[r.id_karyawan] || {}; return { periode: perK[r.id_periode].nama, nama: x.nama, departemen: x.departemen, skor_kpi: r.skor_kpi, skor_perilaku: r.skor_perilaku, skor_kompetensi: r.skor_kompetensi, skor_akhir: r.skor_akhir, predikat: r.predikat, rekomendasi: r.keputusan || r.rekomendasi, status: r.status }; });
    }
    else if (jenis === 'payroll') {
      var pers = D.all('Periode_Payroll').filter(function (x) { var ym = x.tahun + '-' + U.pad(x.bulan); return ym >= dari && ym <= sampai; }), mp = U.peta(pers);
      var rk = D.all('Rekap_Gaji_Bulanan').filter(function (r) { return mp[r.id_periode] && lingkupK(r.id_karyawan); });
      out.grafik = { tipe: 'bar', label: bln.map(function (b) { return U.BLN[+b.slice(5) - 1]; }), seri: [{ nama: 'Gaji bersih', data: bln.map(function (b) { return rk.filter(function (r) { var x = mp[r.id_periode]; return x.tahun + '-' + U.pad(x.bulan) === b; }).reduce(function (s, r) { return s + U.num(r.gaji_bersih); }, 0); }) }, { nama: 'Biaya perusahaan (BPJS)', data: bln.map(function (b) { return rk.filter(function (r) { var x = mp[r.id_periode]; return x.tahun + '-' + U.pad(x.bulan) === b; }).reduce(function (s, r) { return s + U.num(r.bpjs_perusahaan); }, 0); }) }] };
      out.kolom = [k('periode', 'Periode'), k('nip', 'NIP'), k('nama', 'Nama'), k('departemen', 'Departemen'), k('gaji_pokok', 'Gaji Pokok', 'rupiah'), k('total_tunjangan', 'Tunjangan', 'rupiah'), k('upah_lembur', 'Lembur', 'rupiah'), k('bpjs_karyawan', 'BPJS Kary.', 'rupiah'), k('pph21', 'PPh 21', 'rupiah'), k('potongan_kasbon', 'Kasbon', 'rupiah'), k('gaji_bersih', 'Gaji Bersih', 'rupiah')];
      out.baris = rk.map(function (r) { var x = mp[r.id_periode], o = U.pilih(r, ['nip', 'nama', 'departemen', 'gaji_pokok', 'total_tunjangan', 'upah_lembur', 'bpjs_karyawan', 'pph21', 'potongan_kasbon', 'gaji_bersih']); o.periode = U.namaBulan(x.tahun + '-' + U.pad(x.bulan)); return o; });
    }
    else if (jenis === 'rekrutmen') {
      var low = D.all('Lowongan').filter(function (x) { return (!dep || x.departemen === dep) && U.bulanIni(x.tgl_buka || hari) <= sampai && U.bulanIni(x.tgl_tutup || hari) >= dari && (!p.status || x.status === p.status); });
      var pel = U.kelompok(D.all('Pelamar'), 'id_lowongan');
      out.grafik = { tipe: 'bar', label: CC.TAHAP_REK, seri: [{ nama: 'Pelamar mencapai tahap', data: CC.TAHAP_REK.map(function (t, i) { return low.reduce(function (s, x) { return s + (pel[x.id] || []).filter(function (y) { return U.num(y.tahap_maks) >= i; }).length; }, 0); }) }] };
      out.kolom = [k('judul', 'Lowongan'), k('departemen', 'Departemen'), k('status', 'Status', 'status'), k('kebutuhan', 'Kebutuhan', 'angka'), k('pelamar', 'Pelamar', 'angka'), k('tes', 'Tes', 'angka'), k('wawancara', 'Wawancara', 'angka'), k('offering', 'Offering', 'angka'), k('diterima', 'Diterima', 'angka'), k('ditolak', 'Ditolak', 'angka')];
      out.baris = low.map(function (x) { var pp = pel[x.id] || [], c = function (i) { return pp.filter(function (y) { return U.num(y.tahap_maks) >= i && y.status_tahap !== 'Ditolak' || U.num(y.tahap_maks) >= i; }).length; }; return { judul: x.judul, departemen: x.departemen, status: x.status, kebutuhan: x.jumlah_kebutuhan, pelamar: pp.length, tes: c(1), wawancara: c(2), offering: c(3), diterima: pp.filter(function (y) { return y.status_tahap === 'Diterima'; }).length, ditolak: pp.filter(function (y) { return y.status_tahap === 'Ditolak'; }).length }; });
    }
    if (p.q) { var q = String(p.q).toLowerCase(); out.baris = out.baris.filter(function (r) { return JSON.stringify(r).toLowerCase().indexOf(q) > -1; }); }
    out.daftar = CC.LAPORAN.filter(function (x) { return !x.hr || CC.isHR(ctx); });
    return out;
  };
  aksi('lap.data', 'SA HR MGR', function (ctx, p) { return CC.dataLaporan(ctx, p); });

  /* HTML berkop untuk PDF (dipakai server: HTML → PDF; demo: jendela cetak) */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  CC.fmtSel = function (v, tipe) {
    if (v === null || v === undefined || v === '') return '-';
    if (tipe === 'rupiah') return U.rupiah(v); if (tipe === 'persen') return v + '%'; if (tipe === 'tgl') return U.tglIndo(v); return String(v);
  };
  CC.htmlLaporan = function (res, pencetak) {
    var w = CC.env.waktu(), nama = CC.set('NAMA_PERUSAHAAN'), alamat = CC.set('ALAMAT_PERUSAHAAN'), logo = CC.set('LOGO_URL');
    var per = U.namaBulan(res.dari) + (res.sampai !== res.dari ? ' – ' + U.namaBulan(res.sampai) : '');
    var h = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#1F2D3D;margin:24px}' +
      '.kop{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0E7C86;padding-bottom:10px;margin-bottom:14px}.kop img{height:42px}.kop h1{font-size:16px;margin:0}.kop p{margin:2px 0 0;color:#6B7A8C}' +
      'h2{font-size:14px;margin:0 0 4px}.meta{color:#6B7A8C;margin-bottom:10px}table{width:100%;border-collapse:collapse}th{background:#E3F4F5;color:#0B2B40;text-align:left;padding:5px;border:1px solid #cfdfe3;font-size:9px}td{padding:4px 5px;border:1px solid #e3e9ee;font-size:9px}tr:nth-child(even) td{background:#F7F9FB}.r{text-align:right}.kaki{margin-top:14px;color:#6B7A8C;font-size:9px}</style></head><body>';
    h += '<div class="kop">' + (logo ? '<img src="' + esc(logo) + '">' : '') + '<div><h1>' + esc(nama) + '</h1><p>' + esc(alamat) + '</p></div></div>';
    h += '<h2>' + esc(res.judul) + '</h2><div class="meta">Periode: ' + esc(per) + (res.departemen ? ' · Departemen: ' + esc(res.departemen) : '') + ' · Jumlah baris: ' + res.baris.length + '</div>';
    h += '<table><thead><tr><th>No</th>' + res.kolom.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>';
    h += res.baris.slice(0, 3000).map(function (r, i) { return '<tr><td>' + (i + 1) + '</td>' + res.kolom.map(function (c) { var num = c.tipe === 'angka' || c.tipe === 'rupiah' || c.tipe === 'persen' || c.tipe === 'gap'; return '<td' + (num ? ' class="r"' : '') + '>' + esc(CC.fmtSel(r[c.k], c.tipe)) + '</td>'; }).join('') + '</tr>'; }).join('');
    h += '</tbody></table><div class="kaki">Dicetak oleh ' + esc(pencetak) + ' pada ' + esc(U.tglIndo(w.tgl) + ' ' + w.jam) + ' · HR-Core</div></body></html>';
    return h;
  };
  aksi('lap.pdf', 'SA HR MGR', function (ctx, p) {
    var res = CC.dataLaporan(ctx, p), html = CC.htmlLaporan(res, ctx.u.nama + ' (' + ctx.u.email + ')');
    CC.audit(ctx, 'CETAK_LAPORAN', 'Laporan', res.jenis, '', res.baris.length + ' baris');
    var f = CC.env.pdfDariHtml(html, 'Laporan_' + res.jenis + '_' + res.sampai + '.pdf'); f.html = f.base64 ? undefined : html; return f;
  });
}]);
