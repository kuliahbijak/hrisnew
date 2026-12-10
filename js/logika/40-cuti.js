/* =====================================================================
 * HR-Core · Logika Cuti, Izin & Lembur: pengajuan, hitung durasi hari
 * kerja, validasi saldo & tumpang tindih, persetujuan berjenjang
 * (Atasan → HR), pembatalan, saldo tahunan + carry-over, kalender tim,
 * eskalasi pengingat. Cuti disetujui otomatis masuk Absensi.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['40-cuti', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  var MENUNGGU = { 'Menunggu Atasan': 1, 'Menunggu HR': 1 };
  var STATUS_ABS_DARI = { Cuti: 'Cuti', Izin: 'Izin', Sakit: 'Sakit' };

  CC.saldoKary = function (ctx, idk, tahun) {
    var s = D.get('Saldo_Cuti', idk + '_' + tahun);
    if (!s) { var k = D.get('Data_Karyawan', idk); CC.saldoAwal(ctx, idk, tahun, k && k.tgl_masuk); s = D.get('Saldo_Cuti', idk + '_' + tahun); }
    return s;
  };
  function lengkapi(r, pk, ctx) {
    var k = pk[r.id_karyawan] || {}, o = {};
    Object.keys(r).forEach(function (x) { o[x] = r[x]; });
    o.nama = k.nama; o.jabatan = k.jabatan; o.departemen = k.departemen; o.foto_url = k.foto_url;
    o.bisaPutus = bisaPutus(ctx, r, k); o.bisaBatal = r.id_karyawan === ctx.u.id_karyawan && !!MENUNGGU[r.status];
    return o;
  }
  function bisaPutus(ctx, r, k) {
    if (r.id_karyawan === ctx.u.id_karyawan && !CC.isSA(ctx)) return false;
    if (r.status === 'Menunggu Atasan') return (k && k.id_atasan === ctx.u.id_karyawan && !!ctx.u.id_karyawan) || CC.isHR(ctx);
    if (r.status === 'Menunggu HR') return CC.isHR(ctx);
    return false;
  }
  function tumpang(a1, a2, b1, b2) { return a1 <= b2 && b1 <= a2; }

  /* ---------------- RINGKASAN ---------------- */
  aksi('cuti.ringkas', 'SA HR MGR KRY', function (ctx) {
    var w = CC.env.waktu(), tahun = Number(w.tgl.slice(0, 4)), bln = U.bulanIni(w.tgl), pk = CC.petaKary();
    var saldo = ctx.u.id_karyawan ? CC.saldoKary(ctx, ctx.u.id_karyawan, tahun) : null;
    var semua = D.all('Pengajuan');
    var perlu = semua.filter(function (r) { return bisaPutus(ctx, r, pk[r.id_karyawan]); });
    var lingkup = CC.saring(ctx, semua);
    var disetujuiBln = lingkup.filter(function (r) { return r.status === 'Disetujui' && U.bulanIni(r.tgl_approver_2 || r.tgl_mulai) === bln; }).length;
    var disetujuiLalu = lingkup.filter(function (r) { return r.status === 'Disetujui' && U.bulanIni(r.tgl_approver_2 || r.tgl_mulai) === U.tambahBulan(bln, -1); }).length;
    return {
      saldo: saldo ? U.pilih(saldo, ['tahun', 'jatah', 'terpakai', 'sisa', 'carry_over']) : null,
      menungguSaya: perlu.length, menungguPengajuanSaya: semua.filter(function (r) { return r.id_karyawan === ctx.u.id_karyawan && MENUNGGU[r.status]; }).length,
      disetujuiBulanIni: disetujuiBln, selisihBulanLalu: disetujuiBln - disetujuiLalu
    };
  });

  /* ---------------- DAFTAR ---------------- */
  aksi('cuti.list', 'SA HR MGR KRY', function (ctx, p) {
    var pk = CC.petaKary(), cakupan = p.cakupan || (ctx.u.role === 'KRY' ? 'saya' : 'semua');
    var rows = D.all('Pengajuan');
    if (cakupan === 'saya') rows = rows.filter(function (r) { return r.id_karyawan === ctx.u.id_karyawan; });
    else if (cakupan === 'perlu') rows = rows.filter(function (r) { return bisaPutus(ctx, r, pk[r.id_karyawan]); });
    else rows = CC.saring(ctx, rows);
    if (p.status) rows = rows.filter(function (r) { return p.status === 'Menunggu' ? MENUNGGU[r.status] : r.status === p.status; });
    if (p.kategori) rows = rows.filter(function (r) { return r.kategori === p.kategori; });
    if (p.bulan) rows = rows.filter(function (r) { return U.bulanIni(r.tgl_mulai) === p.bulan || U.bulanIni(r.tgl_selesai) === p.bulan; });
    return U.urut(rows, function (r) { return r.created_at || ''; }, true).slice(0, 500).map(function (r) { return lengkapi(r, pk, ctx); });
  });

  /* ---------------- AJUKAN ---------------- */
  CC.durasiCuti = function (idk, dari, sampai) { return CC.jumlahHariKerja(idk, dari, sampai); };
  aksi('cuti.ajukan', 'SA HR MGR KRY', function (ctx, p) {
    var idk = ctx.u.id_karyawan; if (!idk) U.tolak('Akun ini tidak terhubung ke data karyawan.');
    var k = D.get('Data_Karyawan', idk), j = D.get('Master_Jenis_Cuti', p.id_jenis);
    if (!j || j.aktif === 'Tidak') U.tolak('Pilih jenis pengajuan.', { id_jenis: 'Pilih jenis.' });
    var lembur = j.kategori === 'Lembur', hari = CC.env.waktu().tgl;
    U.wajib(p, ['tgl_mulai:Tanggal', 'alasan:Alasan']);
    if (!U.tglValid(p.tgl_mulai)) U.tolak('Tanggal mulai tidak valid.', { tgl_mulai: 'Format salah.' });
    var d = { jenis: j.nama, id_jenis: j.id, kategori: j.kategori, id_karyawan: idk, tgl_mulai: p.tgl_mulai, tgl_selesai: lembur ? p.tgl_mulai : (p.tgl_selesai || p.tgl_mulai), alasan: U.str(p.alasan, 500), durasi_hari: 0, jam_mulai: '', jam_selesai: '', durasi_jam_lembur: 0, lampiran_url: '', tahun: Number(p.tgl_mulai.slice(0, 4)), catatan_penolakan: '', id_approver_1: '', tgl_approver_1: '', id_approver_2: '', tgl_approver_2: '', eskalasi: 0 };
    if (!U.tglValid(d.tgl_selesai)) U.tolak('Tanggal selesai tidak valid.', { tgl_selesai: 'Format salah.' });
    if (d.tgl_selesai < d.tgl_mulai) U.tolak('Tanggal selesai tidak boleh sebelum tanggal mulai.', { tgl_selesai: 'Sebelum tanggal mulai.' });
    if (U.selisihHari(d.tgl_mulai, d.tgl_selesai) > 90) U.tolak('Rentang pengajuan maksimal 90 hari.');
    var milik = D.all('Pengajuan').filter(function (r) { return r.id_karyawan === idk && (MENUNGGU[r.status] || r.status === 'Disetujui'); });
    if (lembur) {
      U.wajib(p, ['jam_mulai:Jam mulai', 'jam_selesai:Jam selesai']);
      if (!U.jamValid(p.jam_mulai) || !U.jamValid(p.jam_selesai)) U.tolak('Format jam harus HH:mm.');
      var mnt = U.menit(p.jam_selesai) - U.menit(p.jam_mulai); if (mnt <= 0) mnt += 1440;
      d.jam_mulai = p.jam_mulai; d.jam_selesai = p.jam_selesai; d.durasi_jam_lembur = Math.round(mnt / 60 * 100) / 100;
      var maksH = U.num(CC.set('LEMBUR_MAKS_HARI'), 4), maksM = U.num(CC.set('LEMBUR_MAKS_MINGGU'), 18);
      var shift = CC.shiftKary(idk, d.tgl_mulai), kerja = CC.hariKerja(d.tgl_mulai, shift);
      if (kerja && d.durasi_jam_lembur > maksH) U.tolak('Lembur di hari kerja maksimal ' + maksH + ' jam per hari.', { jam_selesai: 'Melebihi ' + maksH + ' jam.' });
      var senin = U.tambahHari(d.tgl_mulai, -((U.hari(d.tgl_mulai) + 6) % 7)), minggu = U.tambahHari(senin, 6);
      var jamMinggu = milik.filter(function (r) { return r.kategori === 'Lembur' && r.tgl_mulai >= senin && r.tgl_mulai <= minggu; }).reduce(function (s, r) { return s + U.num(r.durasi_jam_lembur); }, 0);
      if (jamMinggu + d.durasi_jam_lembur > maksM) U.tolak('Total lembur minggu ini akan menjadi ' + (jamMinggu + d.durasi_jam_lembur) + ' jam (batas ' + maksM + ' jam).');
      if (milik.some(function (r) { return r.kategori === 'Lembur' && r.tgl_mulai === d.tgl_mulai && tumpang(r.jam_mulai, r.jam_selesai, d.jam_mulai, d.jam_selesai); })) U.tolak('Sudah ada pengajuan lembur pada jam yang sama.');
    } else {
      if (milik.some(function (r) { return r.kategori !== 'Lembur' && tumpang(r.tgl_mulai, r.tgl_selesai, d.tgl_mulai, d.tgl_selesai); })) U.tolak('Tanggal bertumpang tindih dengan pengajuan Anda yang lain.', { tgl_mulai: 'Bentrok dengan pengajuan lain.' });
      d.durasi_hari = CC.durasiCuti(idk, d.tgl_mulai, d.tgl_selesai);
      if (d.durasi_hari < 1) U.tolak('Rentang tanggal tidak berisi hari kerja (akhir pekan/libur).');
      if (U.ya(j.potong_saldo)) {
        if (d.tgl_mulai.slice(0, 4) !== d.tgl_selesai.slice(0, 4)) U.tolak('Cuti yang memotong saldo tidak boleh melewati pergantian tahun. Pisahkan menjadi dua pengajuan.');
        var s = CC.saldoKary(ctx, idk, d.tahun), tertahan = milik.filter(function (r) { return MENUNGGU[r.status] && r.id_jenis === j.id && Number(r.tahun) === d.tahun; }).reduce(function (a, r) { return a + U.num(r.durasi_hari); }, 0);
        if (U.num(s.sisa) - tertahan < d.durasi_hari) U.tolak('Sisa cuti tidak cukup: tersisa ' + U.num(s.sisa) + ' hari' + (tertahan ? ' (' + tertahan + ' hari sedang diajukan)' : '') + ', diajukan ' + d.durasi_hari + ' hari.');
      }
      var perluLampiran = U.ya(j.butuh_lampiran) && (!U.num(j.batas_hari_lampiran) || d.durasi_hari > U.num(j.batas_hari_lampiran));
      if (perluLampiran && !p.lampiran) U.tolak(j.kategori === 'Sakit' ? 'Sakit lebih dari ' + U.num(j.batas_hari_lampiran) + ' hari wajib melampirkan surat dokter.' : 'Jenis ini wajib melampirkan dokumen pendukung.', { lampiran: 'Wajib diunggah.' });
    }
    if (p.lampiran) {
      var b = CC.cekBerkas({ base64: p.lampiran, mime: p.mime, nama_file: p.nama_file }, 5);
      d.lampiran_url = CC.env.simpanBerkas({ kategori: 'cuti', karyawan: k, nama: d.tgl_mulai + '_' + k.nip + '_' + b.nama, mime: p.mime, base64: p.lampiran }).url;
    }
    var atasan = k.id_atasan ? D.get('Data_Karyawan', k.id_atasan) : null;
    if (atasan && atasan.status_aktif === 'Tidak') atasan = null;
    return CC.env.kunci(function () {
      d.status = atasan ? 'Menunggu Atasan' : 'Menunggu HR';
      var r = D.insert(ctx, 'Pengajuan', d);
      var ringkas = k.nama + ' mengajukan ' + j.nama + (lembur ? ' ' + d.durasi_jam_lembur + ' jam (' + U.tglIndo(d.tgl_mulai) + ')' : ' ' + d.durasi_hari + ' hari (' + U.tglIndo(d.tgl_mulai) + (d.tgl_selesai !== d.tgl_mulai ? ' – ' + U.tglIndo(d.tgl_selesai) : '') + ')');
      if (atasan) { CC.beritahu(atasan.email, 'Persetujuan menunggu', ringkas, '#/cuti?tab=persetujuan'); CC.notif('PENGAJUAN_MASUK', { nama: atasan.nama, hp: atasan.no_hp, email: atasan.email }, { pemohon: k.nama, ringkas: ringkas }, r.id); }
      else CC.beritahu('HR', 'Persetujuan menunggu', ringkas, '#/cuti?tab=persetujuan');
      ctx.pesan = 'Pengajuan terkirim ke ' + (atasan ? atasan.nama : 'HR') + '.';
      return lengkapi(r, CC.petaKary(), ctx);
    });
  });

  /* ---------------- PERSETUJUAN BERJENJANG ---------------- */
  CC.terapkanCuti = function (ctx, r) {
    var st = STATUS_ABS_DARI[r.kategori]; if (!st) return;
    var j = D.get('Master_Jenis_Cuti', r.id_jenis);
    if (j && U.ya(j.potong_saldo)) {
      var s = CC.saldoKary(ctx, r.id_karyawan, Number(r.tahun) || Number(r.tgl_mulai.slice(0, 4)));
      D.update(ctx, 'Saldo_Cuti', s.id, { terpakai: U.num(s.terpakai) + U.num(r.durasi_hari), sisa: U.num(s.sisa) - U.num(r.durasi_hari) });
    }
    U.rentang(r.tgl_mulai, r.tgl_selesai).forEach(function (t) {
      if (!CC.hariKerja(t, CC.shiftKary(r.id_karyawan, t))) return;
      var ada = CC.absPada(r.id_karyawan, t);
      if (ada && ada.jam_masuk) return;               // sudah hadir: jangan ditimpa
      CC.tulisAbs(ctx, r.id_karyawan, t, { status: st, sumber: 'Cuti', alasan_koreksi: r.jenis });
    });
  };
  function batalkanEfek(ctx, r) {
    var j = D.get('Master_Jenis_Cuti', r.id_jenis);
    if (j && U.ya(j.potong_saldo)) { var s = CC.saldoKary(ctx, r.id_karyawan, Number(r.tahun)); D.update(ctx, 'Saldo_Cuti', s.id, { terpakai: Math.max(0, U.num(s.terpakai) - U.num(r.durasi_hari)), sisa: U.num(s.sisa) + U.num(r.durasi_hari) }); }
    U.rentang(r.tgl_mulai, r.tgl_selesai).forEach(function (t) { var a = CC.absPada(r.id_karyawan, t); if (a && a.sumber === 'Cuti') D.remove(CC.tabAbs(t), a.id); });
  }
  aksi('cuti.putus', 'SA HR MGR', function (ctx, p) {
    var r = D.get('Pengajuan', p.id); if (!r) U.tolak('Pengajuan tidak ditemukan.');
    var k = D.get('Data_Karyawan', r.id_karyawan) || {};
    if (!bisaPutus(ctx, r, k)) throw U.galat('FORBIDDEN', MENUNGGU[r.status] ? 'Anda bukan penyetuju pengajuan ini.' : 'Pengajuan sudah diputus.');
    if (!p.setuju) U.wajib(p, ['catatan:Alasan penolakan']);
    var ts = CC.env.waktu().ts, patch = {}, akhir = false;
    if (!p.setuju) { patch = { status: 'Ditolak', catatan_penolakan: U.str(p.catatan, 300) }; if (r.status === 'Menunggu Atasan') { patch.id_approver_1 = ctx.u.email; patch.tgl_approver_1 = ts; } else { patch.id_approver_2 = ctx.u.email; patch.tgl_approver_2 = ts; } }
    else if (r.status === 'Menunggu Atasan' && !CC.isHR(ctx)) { patch = { status: 'Menunggu HR', id_approver_1: ctx.u.email, tgl_approver_1: ts }; }
    else { patch = { status: 'Disetujui', id_approver_2: ctx.u.email, tgl_approver_2: ts }; if (r.status === 'Menunggu Atasan') { patch.id_approver_1 = ctx.u.email; patch.tgl_approver_1 = ts; } akhir = true; }
    D.update(ctx, 'Pengajuan', r.id, patch);
    if (akhir) CC.terapkanCuti(ctx, D.get('Pengajuan', r.id));
    var label = r.jenis + ' ' + U.tglIndo(r.tgl_mulai);
    if (patch.status === 'Menunggu HR') CC.beritahu('HR', 'Persetujuan HR menunggu', k.nama + ': ' + label + ' disetujui atasan.', '#/cuti?tab=persetujuan');
    CC.beritahu(k.email, label + ': ' + patch.status, patch.status === 'Ditolak' ? 'Alasan: ' + patch.catatan_penolakan : (akhir ? 'Pengajuan Anda disetujui.' : 'Disetujui atasan, menunggu HR.'), '#/cuti');
    if (patch.status !== 'Menunggu HR') CC.notif('PENGAJUAN_DIPUTUS', { nama: k.nama, hp: k.no_hp, email: k.email }, { jenis: r.jenis, tanggal: U.tglIndo(r.tgl_mulai), status: patch.status, catatan: patch.catatan_penolakan ? 'Alasan: ' + patch.catatan_penolakan : '' }, r.id);
    CC.audit(ctx, p.setuju ? 'SETUJUI_PENGAJUAN' : 'TOLAK_PENGAJUAN', 'Cuti', r.id, { status: r.status }, { status: patch.status });
    ctx.pesan = patch.status === 'Ditolak' ? 'Pengajuan ditolak.' : (akhir ? 'Pengajuan disetujui.' : 'Disetujui, diteruskan ke HR.');
    return lengkapi(D.get('Pengajuan', r.id), CC.petaKary(), ctx);
  }, { tulis: true });

  aksi('cuti.batal', 'SA HR MGR KRY', function (ctx, p) {
    var r = D.get('Pengajuan', p.id); if (!r) U.tolak('Pengajuan tidak ditemukan.');
    var pemilik = r.id_karyawan === ctx.u.id_karyawan;
    if (pemilik && MENUNGGU[r.status]) { D.update(ctx, 'Pengajuan', r.id, { status: 'Dibatalkan' }); ctx.pesan = 'Pengajuan dibatalkan.'; return true; }
    if (CC.isHR(ctx) && r.status === 'Disetujui') {      // pembatalan setelah disetujui: hanya HR, efek dikembalikan
      U.wajib(p, ['catatan:Alasan pembatalan']);
      batalkanEfek(ctx, r); D.update(ctx, 'Pengajuan', r.id, { status: 'Dibatalkan', catatan_penolakan: U.str(p.catatan, 300) });
      CC.audit(ctx, 'BATALKAN_PENGAJUAN', 'Cuti', r.id, { status: 'Disetujui' }, { status: 'Dibatalkan', alasan: p.catatan });
      CC.beritahu(CC.emailKary(r.id_karyawan), r.jenis + ' dibatalkan HR', 'Alasan: ' + p.catatan, '#/cuti');
      ctx.pesan = 'Pengajuan dibatalkan dan saldo dikembalikan.'; return true;
    }
    U.tolak(pemilik ? 'Pengajuan yang sudah diputus tidak dapat dibatalkan. Hubungi HR.' : 'Anda tidak dapat membatalkan pengajuan ini.');
  }, { tulis: true });

  /* ---------------- KALENDER CUTI TIM ---------------- */
  aksi('cuti.kalender', 'SA HR MGR KRY', function (ctx, p) {
    var bln = p.bulan || U.bulanIni(CC.env.waktu().tgl), a = bln + '-01', z = U.akhirBulan(bln), pk = CC.petaKary(), ids = null;
    if (ctx.u.role === 'KRY') { var me = pk[ctx.u.id_karyawan] || {}; ids = {}; Object.keys(pk).forEach(function (i) { if (i === me.id || (me.id_atasan && pk[i].id_atasan === me.id_atasan) || (me.departemen && pk[i].departemen === me.departemen)) ids[i] = 1; }); }
    else ids = CC.lingkup(ctx);
    return D.all('Pengajuan').filter(function (r) { return r.kategori !== 'Lembur' && (r.status === 'Disetujui' || MENUNGGU[r.status]) && tumpang(r.tgl_mulai, r.tgl_selesai, a, z) && (!ids || ids[r.id_karyawan]); })
      .map(function (r) { var k = pk[r.id_karyawan] || {}; return { id: r.id, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, jenis: r.jenis, kategori: r.kategori, tgl_mulai: r.tgl_mulai, tgl_selesai: r.tgl_selesai, status: r.status }; });
  });

  /* ---------------- SALDO (HR) ---------------- */
  aksi('cuti.saldo', 'SA HR', function (ctx, p) {
    var tahun = Number(p.tahun) || Number(CC.env.waktu().tgl.slice(0, 4)), pk = CC.petaKary();
    return CC.karyAktif().map(function (k) { var s = D.get('Saldo_Cuti', k.id + '_' + tahun) || {}; return { id_karyawan: k.id, nama: k.nama, nip: k.nip, departemen: k.departemen, tahun: tahun, jatah: s.jatah === undefined ? '' : s.jatah, terpakai: s.terpakai || 0, sisa: s.sisa === undefined ? '' : s.sisa, carry_over: s.carry_over || 0, ada: !!s.id }; });
  });
  aksi('cuti.saldoSimpan', 'SA HR', function (ctx, p) {
    var tahun = Number(p.tahun), k = D.get('Data_Karyawan', p.id_karyawan); if (!k || !tahun) U.tolak('Data tidak lengkap.');
    var s = CC.saldoKary(ctx, k.id, tahun), jatah = U.num(p.jatah, U.num(s.jatah)), carry = U.num(p.carry_over, U.num(s.carry_over));
    var baru = { jatah: jatah, carry_over: carry, sisa: jatah + carry - U.num(s.terpakai) };
    D.update(ctx, 'Saldo_Cuti', s.id, baru);
    CC.audit(ctx, 'UBAH_SALDO_CUTI', 'Cuti', s.id, U.pilih(s, ['jatah', 'carry_over', 'sisa']), baru);
    ctx.pesan = 'Saldo ' + k.nama + ' diperbarui.'; return true;
  }, { tulis: true });
  aksi('cuti.jenisSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'nama', 'kategori', 'jatah_default', 'potong_saldo', 'butuh_lampiran', 'batas_hari_lampiran', 'aktif'], 80);
    U.wajib(d, ['nama:Nama', 'kategori:Kategori']);
    if (['Cuti', 'Izin', 'Sakit', 'Lembur'].indexOf(d.kategori) < 0) U.tolak('Kategori harus Cuti/Izin/Sakit/Lembur.');
    d.aktif = d.aktif || 'Ya'; ctx.pesan = 'Jenis pengajuan tersimpan.';
    return d.id && D.get('Master_Jenis_Cuti', d.id) ? D.update(ctx, 'Master_Jenis_Cuti', d.id, d) : D.insert(ctx, 'Master_Jenis_Cuti', d);
  }, { tulis: true });

  /* saldo awal tahun + carry-over (trigger tahunan, aman diulang) */
  CC.saldoTahunan = function (ctx, tahun) {
    var maks = U.num(CC.set('CUTI_CARRY_MAKS'), 0), def = U.num(CC.set('CUTI_JATAH_DEFAULT'), 12), n = 0;
    CC.karyAktif().forEach(function (k) {
      var id = k.id + '_' + tahun; if (D.get('Saldo_Cuti', id)) return;
      var lalu = D.get('Saldo_Cuti', k.id + '_' + (tahun - 1)), carry = lalu ? Math.max(0, Math.min(maks, U.num(lalu.sisa))) : 0;
      var jatah = def; if (k.tgl_masuk && k.tgl_masuk.slice(0, 4) === String(tahun)) jatah = Math.floor(def * (12 - Number(k.tgl_masuk.slice(5, 7)) + 1) / 12);
      D.insert(ctx, 'Saldo_Cuti', { id: id, id_karyawan: k.id, tahun: tahun, jatah: jatah, terpakai: 0, sisa: jatah + carry, carry_over: carry }); n++;
    });
    return n;
  };
  /* eskalasi pengingat pengajuan yang lama menunggu (trigger harian/jam) */
  CC.eskalasiCuti = function (ctx) {
    var jam = U.num(CC.set('ESKALASI_JAM'), 24), now = CC.env.now().getTime(), pk = CC.petaKary(), n = 0;
    D.all('Pengajuan').forEach(function (r) {
      if (!MENUNGGU[r.status] || !r.created_at) return;
      var umur = (now - new Date(String(r.created_at).replace(' ', 'T')).getTime()) / 3600000, ke = U.num(r.eskalasi);
      if (umur < jam * (ke + 1)) return;
      var k = pk[r.id_karyawan] || {}, at = pk[k.id_atasan];
      var pesan = 'Pengajuan ' + r.jenis + ' ' + (k.nama || '') + ' menunggu ' + Math.floor(umur) + ' jam.';
      if (r.status === 'Menunggu Atasan' && at) CC.beritahu(at.email, 'Pengingat persetujuan', pesan, '#/cuti?tab=persetujuan');
      if (r.status === 'Menunggu HR' || ke >= 1) CC.beritahu('HR', 'Eskalasi persetujuan', pesan, '#/cuti?tab=persetujuan');
      D.update(ctx, 'Pengajuan', r.id, { eskalasi: ke + 1 }); n++;
    });
    return n;
  };
}]);
