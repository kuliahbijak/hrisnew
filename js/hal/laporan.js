/* HR-Core · Laporan & Analitik: 9 jenis laporan, filter periode/departemen/status, grafik + tabel, unduh Excel & PDF berkop */
var LAP_JENIS = [['absensi', 'Rekap Absensi'], ['cuti', 'Rekap Cuti & Lembur'], ['karyawan', 'Daftar & Mutasi Karyawan'], ['kontrak', 'Kontrak Berakhir'], ['kompetensi', 'Gap Kompetensi'], ['training', 'Realisasi Training', 1], ['kinerja', 'Rekap Penilaian Kinerja'], ['payroll', 'Rekap Payroll', 1], ['rekrutmen', 'Rekrutmen per Lowongan']];
var LAP_STATUS = { absensi: ['Hadir', 'Terlambat', 'Absen', 'Cuti'], cuti: ['Menunggu Atasan', 'Menunggu HR', 'Disetujui', 'Ditolak', 'Dibatalkan'], karyawan: ['Tetap', 'Kontrak', 'Probation', 'Magang'], kontrak: ['Kontrak', 'Probation', 'Magang'], kompetensi: [['Gap', 'Ada gap'], ['Tercapai', 'Target tercapai']], kinerja: ['Self-Review', 'Review Manager', 'Review HR', 'Final'], rekrutmen: ['Buka', 'Tutup'] };
var LAP_RENTANG = [['6', '6 bulan terakhir'], ['3', '3 bulan terakhir'], ['12', '12 bulan terakhir'], ['ytd', 'Tahun berjalan'], ['1', 'Bulan ini'], ['kustom', 'Kustom…']];
Router.daftar('laporan', {
  judul: 'Laporan', kerangka: 'dash',
  param: function (q) {
    var s = HST.laporan || {}, sampai = s.sampai || F.ym(), r = s.rentang || '6', dari = s.dari;
    if (r !== 'kustom') { sampai = F.ym(); dari = r === 'ytd' ? sampai.slice(0, 4) + '-01' : F.tambahBulan(sampai, -(+r - 1)); }
    return { jenis: q.jenis || s.jenis || 'absensi', dari: dari || F.tambahBulan(sampai, -5), sampai: sampai, departemen: s.dept || '', status: s.status || '' };
  },
  muat: function (q) { return [['lap.data', this.param(q)]]; },
  render: function (ctx) {
    var self = this, st = ctx.st, prm = this.param(ctx.q), hr = Sesi.isHR(), jenis = LAP_JENIS.filter(function (j) { return hr || !j[2]; });
    if (!jenis.some(function (j) { return j[0] === prm.jenis; })) { prm.jenis = 'absensi'; Router.setQ({ jenis: '' }); }
    st.jenis = prm.jenis;
    return Q('lap.data', prm).then(function (d) {
      if (ctx.basi()) return;
      var rentang = st.rentang || '6', stat = LAP_STATUS[d.jenis] || [];
      ctx.el.innerHTML = '<div class="judul-hal"><div><h2>Laporan &amp; Analitik</h2><p>Lihat statistik visual dan ekspor data terfilter ke Excel atau PDF.</p></div></div>' +
        '<div class="lap-tata"><div class="kartu lap-menu"><h3>Jenis Laporan</h3><nav>' + jenis.map(function (j) { return '<a href="#/laporan?jenis=' + j[0] + '" class="' + (j[0] === d.jenis ? 'aktif' : '') + '"><span>' + e(j[1]) + '</span>' + (j[0] === d.jenis ? ikon('chevron-right', 's') : '') + '</a>'; }).join('') + '</nav><select class="isian lap-pilih" id="lapPilih">' + jenis.map(function (j) { return '<option value="' + j[0] + '"' + (j[0] === d.jenis ? ' selected' : '') + '>' + e(j[1]) + '</option>'; }).join('') + '</select></div>' +
        '<div class="tumpuk" style="min-width:0"><div class="kartu tipis"><div class="saring lap-saring"><div class="medan"><label>Periode</label>' + UI.pilihan('rentang', LAP_RENTANG, rentang) + '</div>' + (rentang === 'kustom' ? '<div class="medan"><label>Dari</label><input class="isian" type="month" id="lapDari" value="' + e(d.dari) + '"></div><div class="medan"><label>Sampai</label><input class="isian" type="month" id="lapSampai" value="' + e(d.sampai) + '"></div>' : '') +
        '<div class="medan"><label>Departemen</label>' + UI.pilihan('dept', (Sesi.boot.master.departemen || []).map(function (x) { return x.nama; }), st.dept, 'Semua Departemen') + '</div>' + (stat.length ? '<div class="medan"><label>Status</label>' + UI.pilihan('status', stat, st.status, 'Semua Status') + '</div>' : '') +
        '<div class="baris lap-unduh"><button class="btn dua garis-hijau" id="lapXls">' + ikon('excel', 's') + ' Unduh Excel</button><button class="btn dua garis-merah" id="lapPdf">' + ikon('pdf', 's') + ' Unduh PDF</button></div></div></div>' +
        (d.grafik ? '<div class="kartu"><div class="kartu-kepala wrap"><div><h3>' + e(Lap.judulGrafik(d)) + '</h3><p>' + F.bulan(d.dari) + ' – ' + F.bulan(d.sampai) + (d.departemen ? ' · ' + e(d.departemen) : '') + '</p></div></div>' + (d.grafik.label.length ? Grafik.batang(d.grafik.label, d.grafik.seri.map(function (s, i) { return { nama: s.nama, data: s.data, warna: ['#0E7C86', '#F5A524', '#7C5CD6', '#2F80ED'][i] }; }), { persen: /%/.test(d.grafik.seri[0].nama), rp: d.jenis === 'payroll' || d.jenis === 'training', legenda: true, tinggi: 240, lebar: window.innerWidth < 720 ? 380 : 640 }) : UI.kosong('Tidak ada data grafik', '', 'chart')) + '</div>' : '') +
        '<div class="kartu"><div class="kartu-kepala wrap"><div><h3>Data Terfilter: ' + e(d.judul) + '</h3><p>' + F.angka(d.baris.length) + ' baris</p></div><div class="cari" style="flex:0 1 280px"><span>' + ikon('search', 's') + '</span><input class="isian" id="qLap" placeholder="Cari di tabel…"></div></div><div id="tblLap"></div>' + '</div></div></div>';
      var gambar = function () { $('#tblLap', ctx.el).innerHTML = Tabel.gambar({ id: 'tl_' + d.jenis, baris: d.baris.map(function (b, i) { b.id = b.id || 'r' + i; return b; }), per: 12, satuan: 'data', cari: d.kolom.map(function (c) { return c.k; }), tanpaKaki: false, kolom: d.kolom.map(function (c, i) { return { k: c.k, l: c.label, utama: i === 0 || (d.jenis === 'absensi' && i === 1 && false), cls: ({ angka: 'c', rupiah: 'ka mono', persen: 'c' })[c.tipe] || '', nilai: c.tipe === 'angka' || c.tipe === 'rupiah' || c.tipe === 'persen' || c.tipe === 'gap' ? function (r) { return +r[c.k] || 0; } : null, f: function (r) { return Lap.sel(r[c.k], c.tipe, c.k); } }; }) }, st); };
      gambar(); Tabel.pasang(ctx, 'tl_' + d.jenis, gambar); Tabel.cari(ctx, 'tl_' + d.jenis, $('#qLap', ctx.el), gambar);
      var ulang = function () { Router.tampilkan({ diam: true }); };
      ctx.on('[data-saring="rentang"]', 'change', function (x, s) { st.rentang = s.value; if (s.value === 'kustom') { st.dari = d.dari; st.sampai = d.sampai; } ulang(); });
      ctx.on('[data-saring="dept"]', 'change', function (x, s) { st.dept = s.value; ulang(); });
      ctx.on('[data-saring="status"]', 'change', function (x, s) { st.status = s.value; ulang(); });
      $('#lapPilih', ctx.el).onchange = function (x) { st.status = ''; Router.ke('#/laporan?jenis=' + x.target.value); };
      ctx.on('.lap-menu nav a', 'click', function () { st.status = ''; });
      var dr = $('#lapDari', ctx.el), sp = $('#lapSampai', ctx.el);
      if (dr) dr.onchange = function () { st.dari = dr.value; ulang(); }; if (sp) sp.onchange = function () { st.sampai = sp.value; ulang(); };
      $('#lapXls', ctx.el).onclick = function () { Berkas.xlsx([{ nama: d.judul.slice(0, 28), kolom: d.kolom.map(function (c) { return c.label; }), baris: d.baris.map(function (r) { return d.kolom.map(function (c) { var v = r[c.k]; return v == null ? '' : v; }); }) }], 'Laporan_' + d.jenis + '_' + d.dari + '_' + d.sampai); };
      $('#lapPdf', ctx.el).onclick = function (x) { var b = x.currentTarget; b.classList.add('sibuk'); Q('lap.pdf', prm, { paksa: true }).then(function (f) { b.classList.remove('sibuk'); if (f.base64) Berkas.unduhBase64(f); else Berkas.cetakHtml(f.html); }, function (er) { b.classList.remove('sibuk'); UI.galat(er); }); };
    });
  }
});
var Lap = {
  judulGrafik: function (d) { return ({ absensi: 'Tren Kehadiran Bulanan', cuti: 'Pengajuan per Bulan', karyawan: 'Komposisi Karyawan', kontrak: 'Kontrak Berakhir per Bulan', kompetensi: 'Pencapaian Target per Kompetensi', training: 'Realisasi vs Anggaran Training', kinerja: 'Sebaran Predikat Kinerja', payroll: 'Tren Biaya Payroll', rekrutmen: 'Corong Rekrutmen' })[d.jenis] || d.judul; },
  sel: function (v, tipe, k) {
    if (v === null || v === undefined || v === '') return '<span class="redup">-</span>';
    if (tipe === 'tgl') return F.tgl(v);
    if (tipe === 'rupiah') return F.rp(v);
    if (tipe === 'persen') return '<span class="lencana w-' + (+v >= 90 ? 'hijau' : +v >= 75 ? 'kuning' : 'merah') + '">' + F.persen(v) + '</span>';
    if (tipe === 'status') return UI.status(v);
    if (tipe === 'gap') return '<b style="color:' + (+v >= 0 ? 'var(--hijau)' : +v === -1 ? '#C47F08' : 'var(--merah)') + '">' + (+v > 0 ? '+' : '') + v + '</b>';
    if (tipe === 'angka') return '<span class="mono" style="' + (k === 'terlambat' && +v ? 'color:#C47F08' : (k === 'absen' || k === 'ditolak') && +v ? 'color:var(--merah)' : '') + '">' + (Number.isInteger(+v) ? F.angka(v) : (+v).toFixed(2).replace('.', ',')) + '</span>';
    return k === 'departemen' || k === 'nama' || k === 'judul' ? '<b>' + e(v) + '</b>' : e(v);
  }
};
