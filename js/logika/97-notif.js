/* =====================================================================
 * HR-Core · Logika Notifikasi WA (Fonnte) + Email + CRM Kontak
 * Bagian murni: matriks event, antrean (AntrianNotif), blast per batch,
 * CRM (sinkron, daftar, KPI, opt-out, impor, gabung). Pengiriman
 * sesungguhnya (UrlFetch Fonnte, MailApp) ada di Notifikasi.gs (server).
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['97-notif', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;
  var TTD = '\n— HR {perusahaan}';
  CC.NOTIF_EVENTS = {
    PENGAJUAN_MASUK: { label: 'Pengajuan cuti/izin/lembur masuk (ke atasan)', wa: true, email: true, subjek: 'Persetujuan menunggu: {pemohon}', pesan: 'Halo {nama},\n{ringkas}\nMohon tinjau di aplikasi: {link}' + TTD },
    PENGAJUAN_DIPUTUS: { label: 'Pengajuan disetujui/ditolak (ke karyawan)', wa: true, email: true, subjek: '{jenis} {tanggal}: {status}', pesan: 'Halo {nama},\nPengajuan *{jenis}* tanggal {tanggal} berstatus *{status}*.\n{catatan}' + TTD },
    LAMARAN_MASUK: { label: 'Lamaran diterima sistem (ke pelamar)', wa: true, email: true, subjek: 'Lamaran {posisi} diterima', pesan: 'Halo {nama},\nTerima kasih telah melamar posisi *{posisi}*.\nKode pelacakan Anda: *{kode}*\nCek status lamaran di portal karier kami.' + TTD },
    LAMARAN_TAHAP: { label: 'Pelamar lanjut ke tahap berikutnya', wa: true, email: true, subjek: 'Update lamaran {posisi}', pesan: 'Halo {nama},\nSelamat, lamaran Anda untuk *{posisi}* lanjut ke tahap *{tahap}*. Tim kami akan menghubungi Anda untuk jadwal berikutnya.\nKode: {kode}' + TTD },
    LAMARAN_DITOLAK: { label: 'Pelamar tidak lolos', wa: false, email: true, subjek: 'Hasil seleksi {posisi}', pesan: 'Halo {nama},\nTerima kasih atas minat Anda pada posisi *{posisi}*. Setelah pertimbangan, kami belum dapat melanjutkan lamaran Anda. Semoga sukses selalu.' + TTD },
    LAMARAN_DITERIMA: { label: 'Pelamar diterima', wa: true, email: true, subjek: 'Selamat bergabung, {nama}!', pesan: 'Halo {nama},\nSelamat! Anda diterima sebagai *{posisi}*. Tanggal mulai bekerja: {tgl_masuk}.' + TTD },
    SLIP_TERBIT: { label: 'Slip gaji terbit (WA; slip PDF dikirim email terpisah)', wa: true, email: false, subjek: 'Slip gaji {periode}', pesan: 'Halo {nama},\nSlip gaji *{periode}* sudah terbit. Lihat di menu Slip Gaji: {link}' + TTD },
    KONTRAK_HABIS: { label: 'Pengingat kontrak akan berakhir (ke HR & atasan)', wa: true, email: true, subjek: 'Kontrak {karyawan} berakhir {tanggal}', pesan: 'Halo {nama},\nKontrak *{karyawan}* berakhir {tanggal} ({sisa} hari lagi). Mohon tindak lanjut perpanjangan/pengangkatan.' + TTD },
    PROBATION_BERAKHIR: { label: 'Pengingat probation berakhir', wa: true, email: true, subjek: 'Probation {karyawan} berakhir {tanggal}', pesan: 'Halo {nama},\nMasa probation *{karyawan}* berakhir {tanggal}. Mohon lakukan penilaian probation.' + TTD },
    SERTIFIKAT_KEDALUWARSA: { label: 'Sertifikat akan kedaluwarsa', wa: true, email: true, subjek: 'Sertifikat {sertifikat} akan kedaluwarsa', pesan: 'Halo {nama},\nSertifikat *{sertifikat}* berlaku sampai {tanggal} ({sisa} hari lagi). Mohon perpanjang dan unggah yang baru.' + TTD },
    TRAINING_DITUGASKAN: { label: 'Ditugaskan mengikuti training', wa: true, email: true, subjek: 'Penugasan training: {judul}', pesan: 'Halo {nama},\nAnda ditugaskan mengikuti *{judul}* pada {tanggal} di {lokasi}.' + TTD },
    PENILAIAN_DIMULAI: { label: 'Periode penilaian kinerja dimulai', wa: true, email: true, subjek: 'Penilaian kinerja {periode}', pesan: 'Halo {nama},\nPenilaian kinerja *{periode}* telah dimulai. Silakan isi self-review sebelum {batas}: {link}' + TTD },
    PENGUMUMAN_BARU: { label: 'Pengumuman baru (bila dipilih kirim WA)', wa: true, email: false, subjek: '{judul}', pesan: '📢 *{judul}*\n{ringkas}' + TTD },
    ABSEN_ALPA: { label: 'Tercatat alpa (tidak absen)', wa: false, email: false, subjek: 'Absensi {tanggal}', pesan: 'Halo {nama},\nAnda tercatat *tidak hadir* pada {tanggal}. Bila keliru, hubungi HR.' + TTD }
  };
  CC.SUMBER_KONTAK = {
    karyawan: { tabel: 'Data_Karyawan', nama: 'nama', email: 'email', hp: 'no_hp', segmen: 'Karyawan', status: 'status_aktif', info: ['nip', 'departemen', 'jabatan'] },
    pelamar: { tabel: 'Pelamar', nama: 'nama', email: 'email', hp: 'no_hp', segmen: 'Pelamar', status: 'status_tahap', info: ['kode_pelacakan'] },
    darurat: { tabel: 'Kontak_Darurat', nama: 'nama', email: '', hp: 'no_hp', segmen: 'Kontak Darurat', info: ['hubungan'] }
  };
  function isi(tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? '' : String(v[k]); }); }
  CC.isiTemplate = isi;

  CC.matriksNotif = function () {
    var simpan = U.json(CC.set('NOTIF_MATRIKS'), {}) || {}, out = {};
    Object.keys(CC.NOTIF_EVENTS).forEach(function (k) {
      var d = CC.NOTIF_EVENTS[k], s = simpan[k] || {};
      out[k] = { kode: k, label: d.label, wa: s.wa !== undefined ? !!s.wa : d.wa, email: s.email !== undefined ? !!s.email : d.email, subjek: s.subjek || d.subjek, pesan: s.pesan || d.pesan, subjekDefault: d.subjek, pesanDefault: d.pesan };
    });
    return out;
  };
  CC.waAktif = function () { return U.ya(CC.set('NOTIF_WA_AKTIF')) && CC.env.adaRahasia('FONNTE_TOKEN'); };
  CC.emailAktif = function () { return U.ya(CC.set('NOTIF_EMAIL_AKTIF')); };
  function baris(kanal, tujuan, nama, subjek, pesan, event, ref, blast) {
    return { kanal: kanal, tujuan: tujuan, nama_penerima: nama || '', subjek: subjek || '', pesan: pesan, event: event || '', ref_id: ref || '', blast_id: blast || '', status: 'Antri', percobaan: 0, respon: '', dibuat: CC.env.waktu().ts, dikirim: '' };
  }
  /* satu-satunya pintu notifikasi otomatis — tidak pernah menggagalkan transaksi utama */
  CC.notif = function (event, penerima, vars, refId) { return CC.notifBatch(event, [{ penerima: penerima, vars: vars, refId: refId }]); };
  CC.notifBatch = function (event, daftar) {
    try {
      var waOn = CC.waAktif(), emOn = CC.emailAktif(); if (!waOn && !emOn) return 0;
      var m = CC.matriksNotif()[event]; if (!m || (!m.wa && !m.email)) return 0;
      var dasar = { perusahaan: CC.set('NAMA_PERUSAHAAN'), link: CC.set('APP_URL') }, rows = [];
      var opt = {}; D.all('CRM_Kontak').forEach(function (c) { if (c.opt_out === 'Ya' && event === 'PENGUMUMAN_BARU') opt[U.hp08(c.no_wa)] = 1; });
      (daftar || []).forEach(function (d) {
        var p = d.penerima || {}, v = {}; Object.keys(dasar).forEach(function (k) { v[k] = dasar[k]; }); v.nama = p.nama || 'Bapak/Ibu'; Object.keys(d.vars || {}).forEach(function (k) { v[k] = d.vars[k]; });
        if (waOn && m.wa && U.hpValid(p.hp) && !opt[U.hp08(p.hp)]) rows.push(baris('WA', U.hp62(p.hp), p.nama, '', isi(m.pesan, v), event, d.refId, ''));
        if (emOn && m.email && U.emailValid(p.email)) rows.push(baris('EMAIL', U.email(p.email), p.nama, isi(m.subjek, v), isi(m.pesan, v), event, d.refId, ''));
      });
      if (!rows.length) return 0;
      D.append('AntrianNotif', rows); CC.env.adaAntrean();
      return rows.length;
    } catch (e) { if (CC.env.log) CC.env.log('notif (tidak fatal): ' + e.message); return 0; }
  };

  /* ---------------- KONFIGURASI ---------------- */
  aksi('notif.config', 'SA HR', function () {
    var r = CC.env.statusRahasia ? CC.env.statusRahasia() : {};
    var m = CC.matriksNotif();
    return { waAktif: U.ya(CC.set('NOTIF_WA_AKTIF')), emailAktif: U.ya(CC.set('NOTIF_EMAIL_AKTIF')), token: r.FONNTE_TOKEN || { ada: false, samar: '' }, batchDefault: U.num(CC.set('WA_BATCH_DEFAULT'), 20), jeda: CC.set('WA_JEDA_DETIK'), deteksiOtomatis: U.ya(CC.set('WA_DETEKSI_OTOMATIS')), namaPengirim: CC.set('EMAIL_NAMA_PENGIRIM'), appUrl: CC.set('APP_URL'), matriks: Object.keys(m).map(function (k) { return m[k]; }), sisaEmail: CC.env.sisaKuotaEmail ? CC.env.sisaKuotaEmail() : null, trigger: CC.env.statusTrigger ? CC.env.statusTrigger() : null };
  });
  aksi('notif.configSave', 'SA', function (ctx, p) {
    if (p.token !== undefined && p.token !== '') CC.env.simpanRahasia('FONNTE_TOKEN', p.token);
    if (p.waAktif && !CC.env.adaRahasia('FONNTE_TOKEN')) U.tolak('Isi token Fonnte terlebih dahulu sebelum mengaktifkan WhatsApp.', { token: 'Wajib diisi.' });
    if ([10, 20, 50].indexOf(U.num(p.batchDefault, 20)) < 0) U.tolak('Ukuran batch: 10, 20, atau 50.');
    if (p.jeda !== undefined && !/^\d{1,3}(-\d{1,3})?$/.test(String(p.jeda))) U.tolak('Jeda berupa angka detik, contoh 5 atau 3-8.');
    CC.setSimpan(ctx, 'NOTIF_WA_AKTIF', p.waAktif ? 'YA' : 'TIDAK'); CC.setSimpan(ctx, 'NOTIF_EMAIL_AKTIF', p.emailAktif ? 'YA' : 'TIDAK');
    CC.setSimpan(ctx, 'WA_BATCH_DEFAULT', U.num(p.batchDefault, 20)); if (p.jeda !== undefined) CC.setSimpan(ctx, 'WA_JEDA_DETIK', p.jeda);
    CC.setSimpan(ctx, 'WA_DETEKSI_OTOMATIS', p.deteksiOtomatis ? 'YA' : 'TIDAK');
    if (p.namaPengirim !== undefined) CC.setSimpan(ctx, 'EMAIL_NAMA_PENGIRIM', U.str(p.namaPengirim, 80));
    if (p.appUrl !== undefined) CC.setSimpan(ctx, 'APP_URL', U.str(p.appUrl, 300));
    if (p.matriks) {
      var simpan = {};
      (p.matriks || []).forEach(function (m) {
        var d = CC.NOTIF_EVENTS[m.kode]; if (!d) return; var s = {};
        if (!!m.wa !== d.wa) s.wa = !!m.wa; if (!!m.email !== d.email) s.email = !!m.email;
        if (m.pesan && m.pesan !== d.pesan) s.pesan = String(m.pesan).slice(0, 2000); if (m.subjek && m.subjek !== d.subjek) s.subjek = String(m.subjek).slice(0, 200);
        if (Object.keys(s).length) simpan[m.kode] = s;
      });
      CC.setSimpan(ctx, 'NOTIF_MATRIKS', JSON.stringify(simpan));
    }
    if (CC.env.pasangTrigger) CC.env.pasangTrigger();
    CC.audit(ctx, 'UBAH_KONFIG_NOTIF', 'Notifikasi', '', '', { wa: !!p.waAktif, email: !!p.emailAktif, token: p.token ? 'diperbarui' : 'tetap' });
    ctx.pesan = 'Konfigurasi notifikasi tersimpan.';
    return CC.A['notif.config'].fn(ctx, {});
  }, { tulis: true });

  /* ---------------- PEMANTAUAN ANTREAN ---------------- */
  aksi('notif.queue', 'SA HR', function (ctx, p) {
    var rows = D.tail('AntrianNotif', 3000).filter(function (r) { return (!p.status || r.status === p.status) && (!p.kanal || r.kanal === p.kanal) && (!p.blastId || r.blast_id === p.blastId); });
    var semua = D.tail('AntrianNotif', 3000);
    return { rows: rows.slice(-300).reverse(), ringkas: U.hitung(semua, 'status') };
  });
  aksi('notif.retry', 'SA HR', function (ctx, p) {
    var ids = p.ids ? U.peta(p.ids.map(function (i) { return { id: i }; })) : null, n = 0;
    D.tail('AntrianNotif', 3000).forEach(function (r) { if (r.status === 'Gagal' && (!ids || ids[r.id])) { D.updateLog('AntrianNotif', r, { status: 'Antri', percobaan: 0 }); n++; } });
    if (n) CC.env.adaAntrean(true);
    ctx.pesan = n + ' pesan dijadwalkan ulang.'; return n;
  }, { tulis: true });
  aksi('notif.processNow', 'SA HR', function () { return CC.env.prosesAntrean({ paksa: true }); });
  aksi('notif.kuras', 'SA HR MGR KRY', function () { return CC.env.prosesAntrean({ paksa: true, ringan: true }); });
  aksi('wa.device', 'SA', function () { return CC.env.waDevice(); });
  aksi('wa.test', 'SA', function (ctx, p) { if (!U.hpValid(p.nomor)) U.tolak('Nomor tidak valid.'); return CC.env.waTes(U.hp62(p.nomor), 'Tes WhatsApp dari HR-Core ' + CC.set('NAMA_PERUSAHAAN') + ' ✅'); });
  aksi('email.test', 'SA', function (ctx, p) { if (!U.emailValid(p.email)) U.tolak('Email tidak valid.'); return CC.env.emailTes(U.email(p.email)); });

  /* ---------------- DETEKSI NOMOR WA ---------------- */
  aksi('wa.validate', 'SA HR', function (ctx, p) {
    var nomor = (p.nomor || []).map(U.hp08).filter(U.hpValid), unik = {}; nomor.forEach(function (n) { unik[n] = 1; });
    var daftar = Object.keys(unik).slice(0, 50); if (!daftar.length) return { hasil: {} };
    var hasil = CC.env.waValidate(daftar.map(U.hp62));       // { '62812…': true/false }
    var peta = {}; Object.keys(hasil).forEach(function (k) { peta[U.hp08(k)] = hasil[k] ? 'Terdaftar' : 'Tidak Terdaftar'; });
    return CC.env.kunci(function () {
      var w = CC.env.waktu().ts;
      D.all('CRM_Kontak').forEach(function (c) { var s = peta[U.hp08(c.no_wa)]; if (s && c.status_wa !== s) D.update(ctx, 'CRM_Kontak', c.id, { status_wa: s, cek_wa: w }); });
      return { hasil: peta };
    });
  });

  /* ---------------- BLAST PER BATCH ---------------- */
  aksi('wa.audience', 'SA HR', function (ctx, p) {
    var rows = [];
    if (p.sumber === 'manual') {
      String(p.manual || '').split(/\n+/).forEach(function (ln) { var x = ln.split(/[|,;\t]/); if (x[0] && x[0].trim()) rows.push({ id: '', nama: (x[1] || '').trim(), hp: U.hp08(x[0]), status_wa: '', segmen: 'Manual', opt_out: false }); });
    } else {
      var l = CC.lingkup(ctx);
      D.all('CRM_Kontak').forEach(function (c) {
        if (U.str(c.tag).indexOf('merged→') === 0) return;
        if (p.segmen && c.segmen !== p.segmen) return;
        if (p.tag && (',' + c.tag + ',').indexOf(',' + p.tag + ',') < 0) return;
        if (p.statusWA && c.status_wa !== p.statusWA) return;
        var info = U.json(c.info, {}); if (p.departemen && info.departemen !== p.departemen) return;
        if (p.status && info.status !== p.status) return;
        rows.push({ id: c.id, nama: c.nama, hp: U.hp08(c.no_wa), status_wa: c.status_wa, segmen: c.segmen, opt_out: c.opt_out === 'Ya', departemen: info.departemen || '', jabatan: info.jabatan || '' });
      });
    }
    var seen = {};
    rows.forEach(function (r) { r.valid = U.hpValid(r.hp); r.ganda = !!(r.valid && seen[r.hp]); if (r.valid) seen[r.hp] = 1; });
    var ok = rows.filter(function (r) { return r.valid && !r.ganda && !r.opt_out; });
    return { rows: rows.slice(0, 5000), ringkas: { total: rows.length, valid: rows.filter(function (r) { return r.valid; }).length, tidakValid: rows.filter(function (r) { return !r.valid; }).length, ganda: rows.filter(function (r) { return r.ganda; }).length, optOut: rows.filter(function (r) { return r.opt_out; }).length, terdaftarWA: ok.filter(function (r) { return r.status_wa === 'Terdaftar'; }).length, tidakTerdaftarWA: ok.filter(function (r) { return r.status_wa === 'Tidak Terdaftar'; }).length, siapKirim: ok.length } };
  });
  aksi('wa.blastCreate', 'SA HR', function (ctx, p) {
    U.wajib(p, ['judul:Judul', 'pesan:Isi pesan']);
    var ukuran = U.num(p.ukuranBatch); if ([10, 20, 50].indexOf(ukuran) < 0) U.tolak('Ukuran batch: 10, 20, atau 50.');
    var jeda = String(p.jeda || CC.set('WA_JEDA_DETIK')); if (!/^\d{1,3}(-\d{1,3})?$/.test(jeda)) U.tolak('Jeda tidak valid.');
    if (!CC.env.adaRahasia('FONNTE_TOKEN')) U.tolak('Token Fonnte belum diisi (Konfigurasi).');
    var opt = {}; D.all('CRM_Kontak').forEach(function (c) { if (c.opt_out === 'Ya') opt[U.hp08(c.no_wa)] = 1; });
    var seen = {}, pen = (p.penerima || []).filter(function (r) { var h = U.hp08(r.hp); if (!U.hpValid(h) || seen[h] || opt[h]) return false; if (p.hanyaWA && r.status_wa === 'Tidak Terdaftar') return false; seen[h] = 1; return true; }).slice(0, 5000);
    if (!pen.length) U.tolak('Tidak ada penerima yang valid.');
    var id = CC.env.uuid(), dasar = { perusahaan: CC.set('NAMA_PERUSAHAAN'), link: CC.set('APP_URL') };
    var rows = pen.map(function (r) { var v = {}; Object.keys(dasar).forEach(function (k) { v[k] = dasar[k]; }); v.nama = r.nama || 'Bapak/Ibu'; v.departemen = r.departemen || ''; v.jabatan = r.jabatan || ''; return baris('WA', U.hp62(r.hp), r.nama, '', isi(String(p.pesan).slice(0, 4000), v), 'BLAST', '', id); });
    D.append('AntrianNotif', rows);
    D.insert(ctx, 'BlastWA', { id: id, judul: U.str(p.judul, 120), pesan: U.str(p.pesan, 4000), sasaran: U.str(p.sasaran, 200), total: rows.length, terkirim: 0, gagal: 0, ukuran_batch: ukuran, jeda: jeda, status: 'Berjalan', dibuat_oleh: ctx.u.email, tanggal: CC.env.waktu().ts, selesai: '' });
    CC.env.adaAntrean(true);
    CC.audit(ctx, 'BUAT_BLAST', 'Notifikasi', id, '', { judul: p.judul, penerima: rows.length });
    ctx.pesan = 'Blast dibuat: ' + rows.length + ' nomor, ' + Math.ceil(rows.length / ukuran) + ' batch.';
    return { id: id, total: rows.length };
  }, { tulis: true });
  aksi('wa.blastList', 'SA HR', function () {
    return U.urut(D.all('BlastWA'), function (b) { return b.tanggal; }, true).slice(0, 100).map(function (b) { var o = {}; Object.keys(b).forEach(function (k) { o[k] = b[k]; }); o.sisa = Math.max(0, U.num(b.total) - U.num(b.terkirim) - U.num(b.gagal)); o.persen = U.persen(U.num(b.terkirim) + U.num(b.gagal), U.num(b.total)); return o; });
  });
  aksi('wa.blastProcess', 'SA HR', function (ctx, p) { CC.env.prosesAntrean({ paksa: true, blastId: p.blastId, hanyaBlast: true }); CC.env.segarkanDB && CC.env.segarkanDB(); var b = D.get('BlastWA', p.blastId) || {}; return { id: b.id, status: b.status, total: b.total, terkirim: b.terkirim, gagal: b.gagal, sisa: Math.max(0, U.num(b.total) - U.num(b.terkirim) - U.num(b.gagal)) }; });
  aksi('wa.blastStop', 'SA HR', function (ctx, p) {
    var b = D.get('BlastWA', p.blastId); if (!b) U.tolak('Blast tidak ditemukan.');
    var n = 0; D.tail('AntrianNotif', 6000).forEach(function (r) { if (r.blast_id === b.id && r.status === 'Antri') { D.updateLog('AntrianNotif', r, { status: 'Batal' }); n++; } });
    D.update(ctx, 'BlastWA', b.id, { status: 'Dihentikan', selesai: CC.env.waktu().ts });
    CC.audit(ctx, 'HENTIKAN_BLAST', 'Notifikasi', b.id, '', n + ' dibatalkan');
    ctx.pesan = 'Blast dihentikan, ' + n + ' pesan dibatalkan.'; return n;
  }, { tulis: true });

  /* ---------------- CRM KONTAK ---------------- */
  CC.crmSync = function (ctx) {
    var lama = D.all('CRM_Kontak'), idx = {}, baru = [], ubah = 0, w = CC.env.waktu().ts;
    lama.forEach(function (k) { idx[k.sumber + ':' + k.ref_id] = k; });
    Object.keys(CC.SUMBER_KONTAK).forEach(function (kode) {
      var s = CC.SUMBER_KONTAK[kode];
      D.all(s.tabel).forEach(function (r) {
        var nama = r[s.nama], hp = U.hp08(r[s.hp]), email = s.email ? U.email(r[s.email]) : '';
        if (!nama && !hp && !email) return;
        var info = {}; (s.info || []).forEach(function (f) { info[f] = r[f]; }); if (s.status) info.status = r[s.status];
        var data = { nama: nama, email: email, no_wa: hp, segmen: s.segmen, sumber: kode, ref_id: r.id, email_valid: email ? (U.emailValid(email) ? 'Ya' : 'Tidak') : '', info: JSON.stringify(info) };
        var ada = idx[kode + ':' + r.id];
        if (!ada) { data.tag = ''; data.status_wa = ''; data.cek_wa = ''; data.opt_out = 'Tidak'; data.catatan = ''; data.jumlah_pesan = 0; data.terakhir_dihubungi = ''; baru.push(data); }
        else if (['nama', 'email', 'no_wa', 'info'].some(function (f) { return String(ada[f]) !== String(data[f]); })) {
          if (U.hp08(ada.no_wa) !== hp) { data.status_wa = ''; data.cek_wa = ''; }
          D.update(ctx, 'CRM_Kontak', ada.id, data); ubah++;
        }
      });
    });
    if (baru.length) D.insertBanyak(ctx, 'CRM_Kontak', baru);
    CC.env.setProp && CC.env.setProp('CRM_SYNC_TERAKHIR', w);
    return { ditambah: baru.length, diperbarui: ubah, total: lama.length + baru.length, waktu: w };
  };
  aksi('crm.sync', 'SA HR', function (ctx) { var r = CC.crmSync(ctx); ctx.pesan = 'Sinkron CRM: +' + r.ditambah + ' baru, ' + r.diperbarui + ' diperbarui.'; return r; }, { tulis: true });
  function duplikat(rows) { var hp = {}, em = {}; rows.forEach(function (c) { if (c.no_wa) hp[c.no_wa] = (hp[c.no_wa] || 0) + 1; if (c.email) em[c.email] = (em[c.email] || 0) + 1; }); return function (c) { return (c.no_wa && hp[c.no_wa] > 1) || (c.email && em[c.email] > 1); }; }
  function aktifCRM() { return D.all('CRM_Kontak').filter(function (c) { return U.str(c.tag).indexOf('merged→') !== 0; }); }
  aksi('crm.stats', 'SA HR', function () {
    var rows = aktifCRM(), dup = duplikat(rows), w = CC.env.waktu().tgl;
    return {
      total: rows.length, waValid: rows.filter(function (c) { return U.hpValid(c.no_wa); }).length, terdaftarWA: rows.filter(function (c) { return c.status_wa === 'Terdaftar'; }).length,
      emailValid: rows.filter(function (c) { return c.email_valid === 'Ya'; }).length, belumCek: rows.filter(function (c) { return U.hpValid(c.no_wa) && !c.status_wa; }).length,
      optOut: rows.filter(function (c) { return c.opt_out === 'Ya'; }).length, duplikat: rows.filter(dup).length,
      tidakBisa: rows.filter(function (c) { return !U.hpValid(c.no_wa) && c.email_valid !== 'Ya'; }).length,
      baru7: rows.filter(function (c) { return String(c.created_at || '').slice(0, 10) >= U.tambahHari(w, -7); }).length,
      dihubungi30: rows.filter(function (c) { return String(c.terakhir_dihubungi || '').slice(0, 10) >= U.tambahHari(w, -30); }).length,
      segmen: U.hitung(rows, 'segmen'), terakhirSync: CC.env.prop ? CC.env.prop('CRM_SYNC_TERAKHIR') : ''
    };
  });
  aksi('crm.list', 'SA HR', function (ctx, p) {
    var rows = aktifCRM(), dup = duplikat(rows), q = U.str(p.cari).toLowerCase();
    rows = rows.filter(function (c) {
      if (p.segmen && c.segmen !== p.segmen) return false; if (p.sumber && c.sumber !== p.sumber) return false;
      if (p.tag && (',' + c.tag + ',').indexOf(',' + p.tag + ',') < 0) return false;
      if (p.statusWA === 'Belum' && c.status_wa) return false; if (p.statusWA && p.statusWA !== 'Belum' && c.status_wa !== p.statusWA) return false;
      if (p.emailValid && c.email_valid !== p.emailValid) return false; if (p.optOut && c.opt_out !== p.optOut) return false;
      if (p.duplikat && !dup(c)) return false;
      if (p.masalah && U.hpValid(c.no_wa) && c.email_valid !== 'Tidak' && !dup(c)) return false;
      if (q && (c.nama + ' ' + c.email + ' ' + c.no_wa).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    rows = U.urut(rows, function (c) { return String(c.nama).toLowerCase(); });
    var per = Math.min(200, U.num(p.per, 50) || 50), hal = Math.max(1, U.num(p.halaman, 1));
    return { total: rows.length, halaman: hal, per: per, rows: rows.slice((hal - 1) * per, hal * per).map(function (c) { var o = {}; Object.keys(c).forEach(function (k) { o[k] = c[k]; }); o.duplikat = dup(c); o.info = U.json(c.info, {}); return o; }) };
  });
  aksi('crm.detail', 'SA HR', function (ctx, p) {
    var c = D.get('CRM_Kontak', p.id); if (!c) U.tolak('Kontak tidak ditemukan.');
    var hp = U.hp62(c.no_wa), em = U.email(c.email), o = {}; Object.keys(c).forEach(function (k) { o[k] = c[k]; }); o.info = U.json(c.info, {});
    o.pesan = D.tail('AntrianNotif', 5000).filter(function (r) { return (hp && r.tujuan === hp) || (em && r.tujuan === em); }).slice(-50).reverse();
    o.interaksi = D.tail('CRM_Interaksi', 5000).filter(function (r) { return r.id_kontak === c.id; }).reverse();
    return o;
  });
  aksi('crm.save', 'SA HR', function (ctx, p) {
    var c = D.get('CRM_Kontak', p.id); if (!c) U.tolak('Kontak tidak ditemukan.');
    var d = U.bersih(p, ['tag', 'catatan', 'opt_out'], 1000); if (d.opt_out) d.opt_out = d.opt_out === 'Ya' ? 'Ya' : 'Tidak';
    D.update(ctx, 'CRM_Kontak', c.id, d); ctx.pesan = 'Kontak diperbarui.'; return true;
  }, { tulis: true });
  aksi('crm.bulk', 'SA HR', function (ctx, p) {
    var ids = p.ids || [], n = 0; if (!ids.length) U.tolak('Pilih kontak.');
    ids.forEach(function (id) {
      var c = D.get('CRM_Kontak', id); if (!c) return; var tags = U.str(c.tag).split(',').filter(Boolean), patch = {};
      if (p.aksi === 'tag' && tags.indexOf(p.nilai) < 0) { tags.push(U.str(p.nilai, 40)); patch.tag = tags.join(','); }
      if (p.aksi === 'untag') patch.tag = tags.filter(function (t) { return t !== p.nilai; }).join(',');
      if (p.aksi === 'optout') patch.opt_out = 'Ya'; if (p.aksi === 'optin') patch.opt_out = 'Tidak';
      if (Object.keys(patch).length) { D.update(ctx, 'CRM_Kontak', id, patch); n++; }
    });
    CC.audit(ctx, 'CRM_BULK_' + String(p.aksi).toUpperCase(), 'CRM', '', '', n + ' kontak');
    ctx.pesan = n + ' kontak diperbarui.'; return n;
  }, { tulis: true });
  aksi('crm.interaksi', 'SA HR', function (ctx, p) {
    U.wajib(p, ['id_kontak:Kontak', 'ringkasan:Ringkasan']); if (!D.get('CRM_Kontak', p.id_kontak)) U.tolak('Kontak tidak ditemukan.');
    D.append('CRM_Interaksi', [{ id_kontak: p.id_kontak, kanal: U.str(p.kanal, 30) || 'Catatan', arah: 'Keluar', ringkasan: U.str(p.ringkasan, 1000), ref_id: '', oleh: ctx.u.email, tanggal: CC.env.waktu().ts }]);
    D.update(ctx, 'CRM_Kontak', p.id_kontak, { terakhir_dihubungi: CC.env.waktu().ts });
    ctx.pesan = 'Interaksi dicatat.'; return true;
  }, { tulis: true });
  aksi('crm.import', 'SA HR', function (ctx, p) {
    var ada = {}; D.all('CRM_Kontak').forEach(function (c) { if (c.sumber === 'manual') ada[c.ref_id] = 1; });
    var rows = (p.rows || []).slice(0, 5000).map(function (r) { var hp = U.hp08(r.wa || r.no_wa || r.hp); return { nama: U.str(r.nama, 120), email: U.email(r.email), no_wa: hp, segmen: U.str(r.segmen, 40) || 'Manual', sumber: 'manual', ref_id: hp || U.email(r.email), tag: U.str(r.tag, 120), status_wa: '', cek_wa: '', email_valid: r.email ? (U.emailValid(r.email) ? 'Ya' : 'Tidak') : '', opt_out: 'Tidak', catatan: '', jumlah_pesan: 0, terakhir_dihubungi: '', info: '{}' }; })
      .filter(function (r) { if (!r.ref_id || ada[r.ref_id]) return false; ada[r.ref_id] = 1; return true; });
    D.insertBanyak(ctx, 'CRM_Kontak', rows); CC.audit(ctx, 'CRM_IMPORT', 'CRM', '', '', rows.length + ' kontak');
    ctx.pesan = rows.length + ' kontak diimpor.'; return rows.length;
  }, { tulis: true });
  aksi('crm.merge', 'SA HR', function (ctx, p) {
    var u = D.get('CRM_Kontak', p.utama); if (!u) U.tolak('Kontak utama tidak ditemukan.');
    var tags = U.str(u.tag).split(',').filter(Boolean), jml = U.num(u.jumlah_pesan), cat = [u.catatan].filter(Boolean);
    (p.gabung || []).forEach(function (id) { var c = D.get('CRM_Kontak', id); if (!c || c.id === u.id) return; U.str(c.tag).split(',').filter(Boolean).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); jml += U.num(c.jumlah_pesan); if (c.catatan) cat.push(c.catatan); D.update(ctx, 'CRM_Kontak', c.id, { tag: 'merged→' + u.id }); });
    D.update(ctx, 'CRM_Kontak', u.id, { tag: tags.join(','), jumlah_pesan: jml, catatan: cat.join(' | ').slice(0, 1000) });
    CC.audit(ctx, 'CRM_MERGE', 'CRM', u.id, '', (p.gabung || []).length + ' digabung');
    ctx.pesan = 'Kontak digabungkan.'; return true;
  }, { tulis: true });
  aksi('crm.export', 'SA', function (ctx, p) {
    CC.audit(ctx, 'CRM_EXPORT', 'CRM', '', '', JSON.stringify(p || {}));
    return aktifCRM().map(function (c) { return { nama: c.nama, email: c.email, wa: c.no_wa, segmen: c.segmen, tag: c.tag, status_wa: c.status_wa, opt_out: c.opt_out, jumlah_pesan: c.jumlah_pesan, terakhir_dihubungi: c.terakhir_dihubungi }; });
  });
}]);
