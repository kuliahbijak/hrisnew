/* =====================================================================
 * HR-Core · Logika Pengumuman & Kebijakan: pengumuman bertanggal tayang,
 * kalender hari libur (acuan cuti & absensi), pustaka SOP berversi,
 * konfirmasi baca kebijakan penting.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['90-info', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;

  aksi('info.data', 'SA HR MGR KRY', function (ctx, p) {
    var hari = CC.env.waktu().tgl, hr = CC.isHR(ctx), tahun = String(p.tahun || hari.slice(0, 4));
    var baca = {}; D.tail('Konfirmasi_Baca', 5000).forEach(function (r) { if (r.email === ctx.u.email) baca[r.id_kebijakan] = r.waktu; });
    var nAktif = CC.karyAktif().length, nBaca = U.hitung(D.tail('Konfirmasi_Baca', 5000), 'id_kebijakan');
    return {
      pengumuman: U.urut(D.all('Pengumuman').filter(function (a) { return hr || ((!a.tgl_terbit || a.tgl_terbit <= hari) && (!a.tgl_berakhir || a.tgl_berakhir >= hari)); }), function (a) { return (U.ya(a.penting) ? '1' : '0') + (a.tgl_terbit || ''); }, true)
        .map(function (a) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); o.tayang = (!a.tgl_terbit || a.tgl_terbit <= hari) && (!a.tgl_berakhir || a.tgl_berakhir >= hari); return o; }),
      kebijakan: D.all('Pustaka_Kebijakan').map(function (k) { var o = {}; Object.keys(k).forEach(function (x) { o[x] = k[x]; }); delete o.file_id; o.ada_berkas = !!k.file_id; o.dibaca = baca[k.id] || ''; if (hr) { o.jumlahBaca = nBaca[k.id] || 0; o.totalKaryawan = nAktif; } return o; }),
      libur: U.urut(D.all('Hari_Libur').filter(function (h) { return String(h.tanggal).slice(0, 4) === tahun; }), function (h) { return h.tanggal; })
    };
  });
  aksi('info.pengumumanSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'judul', 'isi', 'kategori', 'tgl_terbit', 'tgl_berakhir', 'lampiran_url', 'penting'], 8000);
    U.wajib(d, ['judul:Judul', 'isi:Isi', 'tgl_terbit:Tanggal tayang']);
    if (d.tgl_berakhir && d.tgl_berakhir < d.tgl_terbit) U.tolak('Tanggal berakhir sebelum tanggal tayang.');
    d.kategori = d.kategori || 'Umum'; d.penting = U.ya(d.penting) ? 'Ya' : 'Tidak';
    var baru = !(d.id && D.get('Pengumuman', d.id));
    var r = baru ? D.insert(ctx, 'Pengumuman', d) : D.update(ctx, 'Pengumuman', d.id, d);
    if (baru && p.siarkan !== false && d.tgl_terbit <= CC.env.waktu().tgl) {
      var kary = CC.karyAktif();
      CC.beritahu(kary.map(function (k) { return k.email; }), 'Pengumuman: ' + d.judul, String(d.isi).slice(0, 160), '#/info');
      if (p.kirimWA) CC.notifBatch('PENGUMUMAN_BARU', kary.map(function (k) { return { penerima: { nama: k.nama, hp: k.no_hp, email: k.email }, vars: { judul: d.judul, ringkas: String(d.isi).slice(0, 300) }, refId: r.id }; }));
    }
    ctx.pesan = 'Pengumuman tersimpan.'; return r;
  }, { tulis: true });
  aksi('info.pengumumanHapus', 'SA HR', function (ctx, p) { D.remove('Pengumuman', p.id); CC.audit(ctx, 'HAPUS_PENGUMUMAN', 'Pengumuman', p.id); ctx.pesan = 'Pengumuman dihapus.'; return true; }, { tulis: true });

  aksi('info.kebijakanSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'judul', 'kategori', 'deskripsi', 'wajib_baca'], 3000);
    U.wajib(d, ['judul:Judul', 'kategori:Kategori']);
    if (['SOP', 'Peraturan', 'Panduan', 'Kebijakan'].indexOf(d.kategori) < 0) U.tolak('Kategori: SOP/Peraturan/Panduan/Kebijakan.');
    d.wajib_baca = U.ya(d.wajib_baca) ? 'Ya' : 'Tidak';
    var lama = d.id ? D.get('Pustaka_Kebijakan', d.id) : null;
    if (p.base64) {
      var b = CC.cekBerkas(p, 10), f = CC.env.simpanBerkas({ kategori: 'kebijakan', nama: b.nama, mime: p.mime, base64: p.base64 });
      d.file_id = f.id; d.file_url = f.url; d.versi = lama ? 'v' + (U.num(String(lama.versi).replace(/\D/g, '')) + 1) : 'v1';
    } else if (!lama) U.tolak('Unggah berkas dokumen (PDF).', { berkas: 'Wajib.' });
    return CC.env.kunci(function () {
      var r = lama ? D.update(ctx, 'Pustaka_Kebijakan', lama.id, d) : D.insert(ctx, 'Pustaka_Kebijakan', d);
      if (d.wajib_baca === 'Ya' && (p.base64 || !lama)) CC.beritahu(CC.karyAktif().map(function (k) { return k.email; }), 'Kebijakan wajib dibaca', d.judul + ' (' + (r.versi || 'v1') + ')', '#/info?tab=kebijakan');
      CC.audit(ctx, lama ? 'UBAH_KEBIJAKAN' : 'TAMBAH_KEBIJAKAN', 'Pengumuman', r.id, '', { judul: d.judul, versi: r.versi });
      ctx.pesan = 'Dokumen kebijakan tersimpan.'; return r;
    });
  });
  aksi('info.kebijakanHapus', 'SA HR', function (ctx, p) { D.remove('Pustaka_Kebijakan', p.id); CC.audit(ctx, 'HAPUS_KEBIJAKAN', 'Pengumuman', p.id); ctx.pesan = 'Dokumen dihapus.'; return true; }, { tulis: true });
  aksi('info.kebijakanUnduh', 'SA HR MGR KRY', function (ctx, p) {
    var k = D.get('Pustaka_Kebijakan', p.id); if (!k || !k.file_id) U.tolak('Berkas tidak tersedia.');
    var f = CC.env.bacaBerkas(k.file_id); f.nama = f.nama || (k.judul + '.pdf'); return f;
  });
  aksi('info.konfirmasi', 'SA HR MGR KRY', function (ctx, p) {
    var k = D.get('Pustaka_Kebijakan', p.id); if (!k) U.tolak('Dokumen tidak ditemukan.');
    var ada = D.tail('Konfirmasi_Baca', 5000).some(function (r) { return r.id_kebijakan === k.id && r.email === ctx.u.email; });
    if (!ada) D.append('Konfirmasi_Baca', [{ id_kebijakan: k.id, email: ctx.u.email, waktu: CC.env.waktu().ts }]);
    ctx.pesan = 'Terima kasih, konfirmasi baca tercatat.'; return true;
  }, { tulis: true });
  aksi('info.konfirmasiDaftar', 'SA HR', function (ctx, p) {
    var baca = {}; D.tail('Konfirmasi_Baca', 5000).forEach(function (r) { if (r.id_kebijakan === p.id) baca[r.email] = r.waktu; });
    return CC.karyAktif().map(function (k) { return { nama: k.nama, departemen: k.departemen, email: k.email, waktu: baca[U.email(k.email)] || '' }; });
  });

  aksi('info.liburSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'tanggal', 'keterangan', 'jenis'], 200);
    U.wajib(d, ['tanggal:Tanggal', 'keterangan:Keterangan']);
    if (!U.tglValid(d.tanggal)) U.tolak('Tanggal tidak valid.');
    if (['Nasional', 'Cuti Bersama', 'Internal'].indexOf(d.jenis || 'Nasional') < 0) U.tolak('Jenis: Nasional/Cuti Bersama/Internal.');
    d.jenis = d.jenis || 'Nasional'; d.id = d.id || d.tanggal;
    if (D.all('Hari_Libur').some(function (h) { return h.tanggal === d.tanggal && h.id !== d.id; })) U.tolak('Tanggal ini sudah terdaftar sebagai hari libur.');
    ctx.pesan = 'Hari libur tersimpan.';
    return D.get('Hari_Libur', d.id) ? D.update(ctx, 'Hari_Libur', d.id, d) : D.insert(ctx, 'Hari_Libur', d);
  }, { tulis: true });
  aksi('info.liburHapus', 'SA HR', function (ctx, p) { D.remove('Hari_Libur', p.id); ctx.pesan = 'Hari libur dihapus.'; return true; }, { tulis: true });
}]);
