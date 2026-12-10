/* HR-Core · Halaman Dashboard (isi menyesuaikan peran: HR seluruh perusahaan, Manager tim, Karyawan pribadi) */
Router.daftar('dashboard', {
  judul: 'Dashboard', kerangka: 'dash',
  muat: function () { var s = HST.dashboard || {}; return [['dash.data', { periode: s.periode || 'hari', bulanPayroll: s.bulan || '' }]]; },
  render: function (ctx) {
    return Q.apply(null, this.muat()[0]).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = d.peran === 'KRY' ? Dash.pribadi(d) : Dash.organisasi(d, ctx);
      ctx.on('[data-saring="periode"]', 'change', function (x, s) { ctx.st.periode = s.value; Router.tampilkan({ diam: true }); });
      ctx.on('[data-saring="bulanPayroll"]', 'change', function (x, s) { ctx.st.bulan = s.value; Router.tampilkan({ diam: true }); });
      ctx.on('[data-klik]', 'click', function (x, k) { location.hash = k.dataset.klik; });
    });
  }
});
var Dash = {
  organisasi: function (d, ctx) {
    var k = d.kpi, hr = Sesi.isHR(), kh = d.kehadiran, j = kh.jumlah, totalH = j.Hadir + j.Terlambat + j.Absen + j.Cuti;
    var html = '<div class="g4 dua-hp jarak">' +
      UI.kpi({ label: hr ? 'Total Karyawan' : 'Anggota Tim', nilai: F.angka(k.total), ikon: 'users', warna: 'teal', tren: k.totalDelta, trenTeks: (k.totalDelta >= 0 ? '+' : '') + F.persen(k.totalDelta) + ' dari bulan lalu', klik: '#/karyawan' }) +
      UI.kpi({ label: 'Kehadiran Hari Ini', nilai: F.persen(k.hadirPersen), ikon: 'calendar-check', warna: 'teal', tren: k.hadirDelta, trenTeks: (k.hadirDelta >= 0 ? '+' : '') + F.persen(k.hadirDelta) + ' dari kemarin', klik: '#/absensi?tab=harian' }) +
      UI.kpi({ label: 'Pengajuan Menunggu', nilai: F.angka(k.pending), ikon: 'clipboard', warna: 'kuning', sub: hr ? k.pendingHR + ' menunggu persetujuan HR' : k.pendingAtasan + ' menunggu persetujuan Anda', subJenis: 'netral', klik: '#/cuti?tab=persetujuan' }) +
      UI.kpi({ label: 'Lowongan Terbuka', nilai: F.angka(k.lowongan), ikon: 'briefcase', warna: 'ungu', sub: k.lowonganBaru + ' dibuka bulan ini', subJenis: 'naik', klik: '#/rekrutmen' }) + '</div>';
    /* baris 2 */
    html += '<div class="g3 jarak">';
    html += '<div class="kartu"><div class="kartu-kepala"><h3>Karyawan Terbaru</h3><a href="#/karyawan" class="tautan">Lihat semua</a></div><div class="daftar-baris">' + (d.terbaru.length ? d.terbaru.map(function (x) { return '<a href="#/karyawan/' + e(x.id) + '" class="baris antara" style="color:inherit">' + UI.orang(x.nama, x.jabatan, x.foto_url) + '<div class="r" style="flex-shrink:0">' + UI.status(x.onboard, x.onboard === 'Onboarded' ? 'hijau' : 'kuning') + '<div class="redup kecil" style="margin-top:4px">' + F.tgl(x.tgl_masuk) + '</div></div></a>'; }).join('') : UI.kosong('Belum ada karyawan')) + '</div></div>';
    var dh = [{ label: 'Hadir', nilai: j.Hadir, warna: '#22A06B' }, { label: 'Terlambat', nilai: j.Terlambat, warna: '#F5A524' }, { label: 'Absen', nilai: j.Absen, warna: '#E5484D' }, { label: 'Cuti', nilai: j.Cuti, warna: '#B7C3CF' }];
    html += '<div class="kartu"><div class="kartu-kepala"><h3>Ringkasan Kehadiran</h3>' + UI.pilihan('periode', [['hari', 'Hari ini'], ['minggu', 'Minggu ini'], ['bulan', 'Bulan ini']], kh.periode, '', 'mini') + '</div>' +
      '<div class="baris" style="gap:20px;align-items:center;flex-wrap:wrap;justify-content:center">' + Grafik.donat(dh, { ukuran: 160, tengah: F.persen(totalH ? (j.Hadir + j.Terlambat) / totalH * 100 : 0), sub: 'Hadir', label: 'Ringkasan kehadiran' }) + '<div class="isi-penuh" style="min-width:170px">' + Grafik.legenda(dh) + '</div></div>' +
      '<div style="margin-top:18px"><div class="redup kecil" style="margin-bottom:8px">Minggu Ini</div>' + Grafik.mingguan(kh.mingguan) + '</div></div>';
    html += '<div class="kartu"><div class="kartu-kepala"><h3>Pipeline Rekrutmen</h3><a href="#/rekrutmen?tab=pelamar" class="tautan">Lihat semua</a></div>' + (d.funnel[0] && d.funnel[0].jumlah ? Grafik.corong(d.funnel) : UI.kosong('Belum ada pelamar', 'Buat lowongan untuk mulai menerima lamaran.', 'user-search')) + '</div>';
    html += '</div>';
    /* baris 3 */
    html += '<div class="g3 jarak">';
    var dp = d.departemen.slice(0, 6).map(function (x, i) { return { label: x.nama, nilai: x.jumlah, warna: WARNA[i] }; });
    if (d.departemen.length > 6) dp.push({ label: 'Lainnya', nilai: d.departemen.slice(6).reduce(function (s, x) { return s + x.jumlah; }, 0), warna: '#B7C3CF' });
    html += '<div class="kartu"><div class="kartu-kepala"><h3>Distribusi Departemen</h3>' + (Sesi.boot.menu.some(function (m) { return m.id === 'laporan'; }) ? '<a href="#/laporan?jenis=karyawan" class="tautan">Lihat laporan</a>' : '') + '</div><div class="baris" style="gap:20px;flex-wrap:wrap;justify-content:center">' + Grafik.donat(dp, { ukuran: 170, tengah: F.angka(k.total), sub: 'Karyawan', tebal: 22 }) + '<div class="isi-penuh" style="min-width:170px">' + Grafik.legenda(dp) + '</div></div></div>';
    if (d.payroll) {
      var p = d.payroll;
      html += '<div class="kartu"><div class="kartu-kepala"><h3>Ringkasan Payroll</h3>' + (p.pilihan && p.pilihan.length ? UI.pilihan('bulanPayroll', p.pilihan.map(function (x) { return [x.bulan, x.label]; }), p.bulan, '', 'mini') : '') + '</div>' +
        (p.ada ? '<div class="baris antara" style="align-items:flex-start"><div><div class="redup kecil">Total Biaya Payroll · ' + e(p.label) + ' ' + UI.status(p.status) + '</div><div class="mono" style="font-size:28px;font-weight:700;letter-spacing:-.02em;margin:6px 0">' + F.rp(p.total) + '</div>' + (p.delta != null ? '<div class="tren ' + (p.delta >= 0 ? 'naik' : 'turun') + '">' + ikon(p.delta >= 0 ? 'arrow-up' : 'arrow-down', 's') + (p.delta >= 0 ? '+' : '') + F.persen(p.delta) + ' dari ' + e(p.labelLalu) + '</div>' : '') + '</div><div class="ikon-b w-teal" style="width:52px;height:52px;border-radius:12px;display:grid;place-items:center">' + ikon('wallet', 'l') + '</div></div><hr class="pemisah">' +
          Grafik.legenda(p.rincian.map(function (r, i) { return { label: r.nama, nilai: r.nilai, warna: ['#0E7C86', '#22A06B', '#F5A524', '#E5484D'][i] }; }), { rp: true }) + '<a class="btn penuh" href="#/payroll" style="margin-top:18px">Lihat Laporan Payroll</a>'
          : UI.kosong('Belum ada periode payroll', 'Buat periode di menu Penggajian.', 'wallet')) + '</div>';
    }
    var kn = d.kinerja;
    html += '<div class="kartu"><div class="kartu-kepala"><h3>Penilaian Kinerja</h3><a href="#/kinerja" class="tautan">Lihat semua</a></div>' + (kn ? '<div class="baris" style="gap:20px;flex-wrap:wrap">' + Grafik.donat([{ label: 'Selesai', nilai: kn.selesai, warna: '#22A06B' }, { label: 'Berlangsung', nilai: kn.berjalan, warna: '#F5A524' }, { label: 'Menunggu', nilai: kn.menunggu, warna: '#E5484D' }], { ukuran: 120, tebal: 14, tengah: F.persen(kn.persen), sub: 'Selesai' }) + '<div class="isi-penuh" style="min-width:150px">' + Grafik.legenda([{ label: 'Selesai', nilai: kn.selesai, warna: '#22A06B' }, { label: 'Berlangsung', nilai: kn.berjalan, warna: '#F5A524' }, { label: 'Menunggu', nilai: kn.menunggu, warna: '#E5484D' }], { tanpaPersen: true }) + '</div></div><hr class="pemisah"><div class="redup kecil" style="margin-bottom:4px">Review Terbaru · ' + e(kn.periode) + '</div><div class="daftar-baris">' + kn.terbaru.map(function (x) { return '<div class="baris antara">' + UI.orang(x.nama, x.jabatan, x.foto_url, 's') + '<div class="r">' + UI.status(x.status === 'Final' ? 'Selesai' : x.status === 'Self-Review' ? 'Menunggu' : 'Berlangsung') + '<div class="redup kecil" style="margin-top:4px">' + F.tgl(x.tgl) + '</div></div></div>'; }).join('') + '</div>' : UI.kosong('Belum ada periode penilaian', '', 'trend')) + '</div>';
    html += '</div>';
    /* pengingat */
    var pg = d.pengingat;
    html += '<div class="kartu jarak"><div class="baris wrap" style="gap:16px"><div class="baris" style="min-width:240px"><span class="ikon-b w-teal" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">' + ikon('bell') + '</span><div><b>Pengingat</b><div class="redup kecil">Tindak lanjut penting</div></div></div><div class="baris wrap isi-penuh" style="gap:10px">' +
      '<a class="lencana w-merah" style="padding:8px 14px" href="#/laporan?jenis=kontrak" title="' + e(pg.kontrak.map(function (x) { return x.nama + ' (' + x.sisa + ' hari)'; }).join(', ')) + '">' + ikon('file-text', 's') + pg.kontrak.length + ' Kontrak Habis</a>' +
      '<a class="lencana w-kuning" style="padding:8px 14px" href="#/kinerja" title="' + e(pg.probation.map(function (x) { return x.nama; }).join(', ')) + '">' + ikon('hourglass', 's') + pg.probation.length + ' Probation Berakhir</a>' +
      '<a class="lencana w-ungu" style="padding:8px 14px" href="#/training?tab=sertifikat" title="' + e(pg.sertifikat.map(function (x) { return x.nama + ': ' + x.sertifikat; }).join(', ')) + '">' + ikon('award', 's') + pg.sertifikat.length + ' Sertifikat Kedaluwarsa</a>' +
      (pg.training[0] ? '<a class="lencana w-teal" style="padding:8px 14px" href="#/training?tab=jadwal">' + ikon('school', 's') + 'Training Terdekat: ' + F.tglP(pg.training[0].tgl) + '</a>' : '') + '</div></div></div>';
    if (d.pengumuman.length) html += Dash.pengumuman(d.pengumuman);
    return html;
  },
  pengumuman: function (list) { return '<div class="kartu"><div class="kartu-kepala"><h3>Pengumuman</h3><a href="#/info" class="tautan">Semua pengumuman</a></div><div class="daftar-baris">' + list.map(function (a) { return '<a href="#/info" class="baris antara" style="color:inherit"><div class="baris">' + '<span class="ikon-b ' + (a.penting === 'Ya' ? 'w-merah' : 'w-teal') + '" style="width:38px;height:38px;border-radius:10px;display:grid;place-items:center">' + ikon('megaphone', 's') + '</span><div><b>' + e(a.judul) + '</b><div class="redup kecil">' + e(a.kategori) + ' · ' + F.tgl(a.tgl_terbit) + '</div></div></div>' + (a.penting === 'Ya' ? UI.status('Penting', 'merah') : '') + '</a>'; }).join('') + '</div></div>'; },
  pribadi: function (d) {
    var p = d.pribadi || {}; if (p.tanpaKaryawan) return '<div class="kartu">' + UI.kosong('Akun belum terhubung ke data karyawan', 'Hubungi HR Admin.', 'user') + '</div>';
    var a = p.absen || {}, sudahMasuk = !!a.jam_masuk, sudahPulang = !!a.jam_pulang;
    var html = '<div class="kartu jarak" style="background:linear-gradient(120deg,#0E7C86,#0B5560);color:#fff"><div class="baris antara wrap" style="gap:16px"><div><div style="opacity:.8">' + e(p.shift.nama_shift) + ' · ' + e(p.shift.jam_masuk) + '–' + e(p.shift.jam_pulang) + '</div><h3 style="font-size:22px;margin-top:6px">' + (!p.hariKerja ? 'Hari ini libur 🎉' : sudahPulang ? 'Sudah clock-out pukul ' + e(a.jam_pulang) : sudahMasuk ? 'Clock-in pukul ' + e(a.jam_masuk) + (a.status === 'Terlambat' ? ' (terlambat)' : '') : a.status ? 'Status hari ini: ' + e(a.status) : 'Anda belum absen hari ini') + '</h3></div>' +
      (p.hariKerja && !sudahPulang && !(a.status && !a.jam_masuk) ? '<a class="btn" href="#/absensi" style="background:#fff;color:var(--teal)">' + ikon('fingerprint') + (sudahMasuk ? 'Clock-out' : 'Clock-in Sekarang') + '</a>' : '') + '</div></div>';
    html += '<div class="g4 dua-hp jarak">' + UI.kpi({ label: 'Kehadiran Bulan Ini', nilai: F.persen(p.bulan.persen), ikon: 'calendar-check', sub: p.bulan.hadir + ' hadir · ' + p.bulan.terlambat + ' terlambat', klik: '#/absensi' }) +
      UI.kpi({ label: 'Sisa Cuti Tahunan', nilai: (p.saldo ? p.saldo.sisa : 0) + ' <span style="font-size:16px">hari</span>', ikon: 'calendar', warna: 'biru', sub: p.saldo ? 'dari ' + (Number(p.saldo.jatah) + Number(p.saldo.carry_over || 0)) + ' hari' : '', klik: '#/cuti' }) +
      UI.kpi({ label: 'Pengajuan Menunggu', nilai: p.menunggu, ikon: 'clipboard', warna: 'kuning', sub: 'cuti/izin/lembur', klik: '#/cuti' }) +
      UI.kpi({ label: 'Skor Kompetensi', nilai: String(p.kompetensi).replace('.', ',') + ' <span style="font-size:16px">/ 5</span>', ikon: 'target', warna: 'ungu', sub: 'terhadap target jabatan', klik: '#/training?tab=gap' }) + '</div>';
    html += '<div class="g3 jarak"><div class="kartu"><div class="kartu-kepala"><h3>Training Mendatang</h3><a class="tautan" href="#/training?tab=katalog">Katalog</a></div>' + (p.training.length ? '<div class="daftar-baris">' + p.training.map(function (t) { return '<div><b>' + e(t.judul) + '</b><div class="baris antara"><span class="redup kecil">' + F.tgl(t.tgl_mulai) + ' · ' + e(t.lokasi || '') + '</span>' + UI.status(t.status) + '</div></div>'; }).join('') + '</div>' : UI.kosong('Belum ada training terjadwal', 'Lihat katalog untuk mendaftar.', 'school')) + '</div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Slip Gaji Terbaru</h3><a class="tautan" href="#/slip">Semua slip</a></div>' + (p.slip ? '<div class="redup">' + e(p.slip.periode) + '</div><div class="mono" style="font-size:28px;font-weight:700;margin:8px 0 16px">' + F.rp(p.slip.gaji_bersih) + '</div><a class="btn dua penuh" href="#/slip/' + e(p.slip.id) + '">' + ikon('eye', 's') + ' Lihat Slip</a>' : UI.kosong('Belum ada slip terbit', '', 'wallet')) + '</div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Penilaian Kinerja</h3><a class="tautan" href="#/kinerja">Buka</a></div>' + (p.penilaian ? '<div class="redup">' + e(p.penilaian.periode) + '</div><div style="margin:10px 0 16px">' + UI.status(p.penilaian.status) + '</div>' + (p.penilaian.status === 'Self-Review' ? '<a class="btn penuh" href="#/kinerja">Isi Self-Review</a>' : '<p class="redup kecil" style="margin:0">Penilaian sedang diproses atasan/HR.</p>') : UI.kosong('Tidak ada penilaian aktif', '', 'trend')) + '</div></div>';
    if (d.pengumuman.length) html += Dash.pengumuman(d.pengumuman);
    return html;
  }
};
