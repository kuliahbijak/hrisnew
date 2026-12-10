/* =====================================================================
 * HR-Core · Logika Sistem: login, boot, dashboard, pencarian global,
 * notifikasi dalam aplikasi, pengaturan, struktur organisasi, akun, audit.
 * ===================================================================== */
var CC = (typeof CC === 'object' && CC) ? CC : {};
(CC._modul = CC._modul || []).push(['10-sistem', function (CC) {
  'use strict';
  var U = CC.u, D = CC.db, aksi = CC.aksi;

  function akunDariEmail(email) { email = U.email(email); return D.one('Akun_Pengguna', function (a) { return U.email(a.email) === email; }); }
  CC.akunDariEmail = akunDariEmail;
  CC.userDariAkun = function (a) {
    var k = a.id_karyawan ? D.get('Data_Karyawan', a.id_karyawan) : null;
    return { id: a.id, email: U.email(a.email), role: a.peran || 'KRY', id_karyawan: a.id_karyawan || '', nama: (k && k.nama) || a.nama || a.email };
  };
  function profil(u) {
    var k = u.id_karyawan ? D.get('Data_Karyawan', u.id_karyawan) : null;
    return { email: u.email, nama: (k && k.nama) || u.nama, role: u.role, peranLabel: CC.PERAN[u.role] || u.role, id_karyawan: u.id_karyawan || '', foto_url: k ? k.foto_url : '', jabatan: k ? k.jabatan : (u.darurat ? 'Akses Darurat' : ''), departemen: k ? k.departemen : '', darurat: !!u.darurat };
  }

  /* ---------------- LOGIN ---------------- */
  aksi('auth.login', null, function (ctx, p) {
    var m = p.metode || 'email', akun, email;
    if (m === 'darurat') return CC.env.loginDarurat(U.str(p.username), String(p.sandi || ''));
    if (m === 'google') {
      if (!U.ya(CC.set('LOGIN_GOOGLE_AKTIF'))) U.tolak('Login Google dinonaktifkan oleh admin.');
      email = CC.env.verifikasiGoogle(String(p.idToken || '')).email;
      akun = akunDariEmail(email);
      if (!akun) throw U.galat('AUTH_DENIED', 'Akun ' + email + ' belum terdaftar di HR-Core. Hubungi HR Admin.');
    } else {
      if (!U.ya(CC.set('LOGIN_EMAIL_AKTIF'))) U.tolak('Login email dinonaktifkan. Gunakan Masuk dengan Google.');
      email = U.email(p.email);
      if (!U.emailValid(email)) U.tolak('Format email tidak valid.', { email: 'Format email tidak valid.' });
      var kk = 'lg_' + email;
      if (CC.env.hitung(kk, 0) >= 5) throw U.galat('LOCKED', 'Terlalu banyak percobaan gagal. Coba lagi 15 menit lagi.');
      akun = akunDariEmail(email);
      if (!akun || !akun.sandi_hash || !CC.env.cekSandi(String(p.sandi || ''), akun.sandi_salt, akun.sandi_hash)) {
        var n = CC.env.hitung(kk, 1, 900);
        CC.audit({ u: { email: email } }, 'LOGIN_GAGAL', 'Keamanan', '', '', 'Percobaan ke-' + n);
        throw U.galat('AUTH_DENIED', 'Email atau kata sandi salah.' + (n >= 3 ? ' Sisa percobaan: ' + Math.max(0, 5 - n) + '.' : ''));
      }
      CC.env.hitung(kk, -1);
    }
    if (akun.status_aktif === 'Tidak') throw U.galat('AUTH_DENIED', 'Akun Anda dinonaktifkan. Hubungi HR Admin.');
    var u = CC.userDariAkun(akun);
    D.update({ u: u }, 'Akun_Pengguna', akun.id, { terakhir_login: CC.env.waktu().ts });
    CC.audit({ u: u }, 'LOGIN', 'Keamanan', akun.id, '', m);
    return { token: CC.env.buatToken(u), me: profil(u) };
  }, { publik: true });

  aksi('auth.gantiSandi', 'SA HR MGR KRY', function (ctx, p) {
    if (ctx.u.darurat) U.tolak('Akses darurat diganti dari Pengaturan → Keamanan.');
    var a = akunDariEmail(ctx.u.email), baru = String(p.baru || '');
    if (a.sandi_hash && !CC.env.cekSandi(String(p.lama || ''), a.sandi_salt, a.sandi_hash)) U.tolak('Kata sandi lama salah.', { lama: 'Kata sandi lama salah.' });
    if (baru.length < 8 || !/\d/.test(baru) || !/[A-Za-z]/.test(baru)) U.tolak('Sandi baru minimal 8 karakter, berisi huruf dan angka.', { baru: 'Minimal 8 karakter, huruf + angka.' });
    var salt = CC.env.uuid();
    D.update(ctx, 'Akun_Pengguna', a.id, { sandi_salt: salt, sandi_hash: CC.env.hashSandi(baru, salt) });
    CC.audit(ctx, 'GANTI_SANDI', 'Keamanan', a.id);
    ctx.pesan = 'Kata sandi diperbarui.';
    return true;
  }, { tulis: true });

  /* ---------------- BOOT: satu panggilan untuk seluruh kerangka ---------------- */
  function hitungPersetujuan(ctx) {
    var n = 0;
    if (ctx.u.role === 'MGR' || CC.isHR(ctx)) {
      var tim = {}; CC.timDari(ctx.u.id_karyawan).forEach(function (i) { tim[i] = 1; });
      D.all('Pengajuan').forEach(function (r) {
        if (r.status === 'Menunggu Atasan' && tim[r.id_karyawan]) n++;
        if (r.status === 'Menunggu HR' && CC.isHR(ctx)) n++;
      });
      D.all('Peserta_Training').forEach(function (r) { if (r.status === 'Diajukan' && tim[r.id_karyawan]) n++; });
    }
    if (CC.isHR(ctx)) D.all('Perubahan_Data').forEach(function (r) { if (r.status === 'Menunggu') n++; });
    return n;
  }
  CC.notifBelum = function (email) { return D.tail('Notifikasi', 1500).filter(function (n) { return n.id_penerima === email && !n.dibaca; }).length; };
  CC.master = function () {
    var st = D.all('Master_Struktur').filter(function (s) { return s.aktif !== 'Tidak'; });
    var ambil = function (t) { return U.urut(st.filter(function (s) { return s.tipe === t; }), function (s) { return U.num(s.urutan) * 1000 + 0; }).map(function (s) { return { id: s.id, nama: s.nama, induk: s.induk }; }); };
    return {
      divisi: ambil('divisi'), departemen: ambil('departemen'), jabatan: ambil('jabatan'), level: ambil('level'),
      jenisCuti: D.all('Master_Jenis_Cuti').filter(function (j) { return j.aktif !== 'Tidak'; }).map(function (j) { return U.pilih(j, ['id', 'nama', 'kategori', 'jatah_default', 'potong_saldo', 'butuh_lampiran', 'batas_hari_lampiran']); }),
      shift: D.all('Jadwal_Shift').filter(function (s) { return s.aktif !== 'Tidak'; }).map(function (s) { return U.pilih(s, ['id', 'nama_shift', 'jam_masuk', 'jam_pulang', 'toleransi_menit', 'hari_kerja']); }),
      lokasi: D.all('Lokasi_Kantor').filter(function (s) { return s.aktif !== 'Tidak'; }).map(function (s) { return U.pilih(s, ['id', 'nama', 'lat', 'lng', 'radius_meter']); })
    };
  };
  aksi('auth.boot', 'SA HR MGR KRY', function (ctx) {
    return {
      me: profil(ctx.u), menu: CC.menuUntuk(ctx.u.role),
      badge: { persetujuan: hitungPersetujuan(ctx), notif: CC.notifBelum(ctx.u.email) },
      branding: { nama: CC.set('NAMA_PERUSAHAAN'), logo: CC.set('LOGO_URL'), alamat: CC.set('ALAMAT_PERUSAHAAN'), zona: CC.set('ZONA') },
      setelan: { gps: U.ya(CC.set('GPS_WAJIB')), selfie: U.ya(CC.set('SELFIE_AKTIF')), selfieWajib: U.ya(CC.set('SELFIE_WAJIB')), lemburMaksHari: U.num(CC.set('LEMBUR_MAKS_HARI')), sakitBatas: U.num(CC.set('SAKIT_BATAS_TANPA_SURAT')) },
      master: CC.master(), versi: CC.VERSI, hariIni: CC.env.waktu().tgl
    };
  });

  /* ---------------- NOTIFIKASI DALAM APLIKASI ---------------- */
  aksi('notif.inapp', 'SA HR MGR KRY', function (ctx) {
    var semua = D.tail('Notifikasi', 1500).filter(function (n) { return n.id_penerima === ctx.u.email; });
    return { belum: semua.filter(function (n) { return !n.dibaca; }).length, daftar: semua.slice(-40).reverse(), persetujuan: hitungPersetujuan(ctx) };
  });
  aksi('notif.baca', 'SA HR MGR KRY', function (ctx, p) {
    var semua = D.tail('Notifikasi', 1500).filter(function (n) { return n.id_penerima === ctx.u.email && !n.dibaca && (p.semua || n.id === p.id); });
    var ts = CC.env.waktu().ts;
    semua.forEach(function (n) { D.updateLog('Notifikasi', n, { dibaca: ts }); });
    return { dibaca: semua.length };
  }, { tulis: true });

  /* ---------------- DASHBOARD ---------------- */
  var HADIR = { Hadir: 1, Terlambat: 1 }, CUTIST = { Cuti: 1, Izin: 1, Sakit: 1 };
  function absenRentang(dari, sampai) {
    var out = [], bln = U.bulanIni(dari), akhir = U.bulanIni(sampai), n = 0;
    while (bln <= akhir && n < 14) { D.all(CC.tabAbs(bln + '-01')).forEach(function (r) { if (r.tanggal >= dari && r.tanggal <= sampai) out.push(r); }); bln = U.tambahBulan(bln, 1); n++; }
    return out;
  }
  CC.absenRentang = absenRentang;
  function onboardStatus(idk) {
    var c = D.all('Checklist_Onboarding').filter(function (x) { return x.id_karyawan === idk; });
    if (!c.length) return 'Onboarded';
    return c.every(function (x) { return x.status === 'Selesai'; }) ? 'Onboarded' : 'Proses';
  }
  aksi('dash.data', 'SA HR MGR KRY', function (ctx, p) {
    var w = CC.env.waktu(), hari = w.tgl, l = CC.lingkup(ctx), role = ctx.u.role;
    var kary = CC.karyAktif().filter(function (k) { return !l || l[k.id]; });
    var out = { peran: role, hariIni: hari };
    var pengumuman = D.all('Pengumuman').filter(function (a) { return (!a.tgl_terbit || a.tgl_terbit <= hari) && (!a.tgl_berakhir || a.tgl_berakhir >= hari); });
    out.pengumuman = U.urut(pengumuman, function (a) { return (U.ya(a.penting) ? '1' : '0') + a.tgl_terbit; }, true).slice(0, 4).map(function (a) { return U.pilih(a, ['id', 'judul', 'kategori', 'tgl_terbit', 'penting']); });

    if (role === 'KRY') { out.pribadi = CC.ringkasPribadi(ctx); return out; }

    /* KPI */
    var bulanLalu = U.akhirBulan(U.tambahBulan(U.bulanIni(hari), -1));
    var totalLalu = D.all('Data_Karyawan').filter(function (k) { return (!l || l[k.id]) && k.tgl_masuk && k.tgl_masuk <= bulanLalu && (k.status_aktif !== 'Tidak' || (k.tgl_keluar && k.tgl_keluar > bulanLalu)); }).length;
    var kemarin = U.tambahHari(hari, -1);
    var absHari = absenRentang(kemarin, hari).filter(function (r) { return !l || l[r.id_karyawan]; });
    var hadirPada = function (t) { var rr = absHari.filter(function (r) { return r.tanggal === t; }); var h = rr.filter(function (r) { return HADIR[r.status]; }).length; var c = rr.filter(function (r) { return CUTIST[r.status]; }).length; var basis = Math.max(1, kary.length - c); return { hadir: h, persen: U.persen(h, basis) }; };
    var hi = hadirPada(hari), kmr = hadirPada(kemarin);
    var pend = D.all('Pengajuan').filter(function (r) { return (r.status === 'Menunggu Atasan' || r.status === 'Menunggu HR') && (!l || l[r.id_karyawan]); });
    var low = D.all('Lowongan').filter(function (x) { return x.status === 'Buka'; });
    out.kpi = {
      total: kary.length, totalDelta: totalLalu ? U.persen(kary.length - totalLalu, totalLalu) : 0,
      hadirPersen: hi.persen, hadirJumlah: hi.hadir, hadirDelta: Math.round((hi.persen - kmr.persen) * 10) / 10,
      pending: pend.length, pendingHR: pend.filter(function (r) { return r.status === 'Menunggu HR'; }).length, pendingAtasan: pend.filter(function (r) { return r.status === 'Menunggu Atasan'; }).length,
      lowongan: low.length, lowonganBaru: low.filter(function (x) { return U.bulanIni(x.tgl_buka || '') === U.bulanIni(hari); }).length
    };

    /* karyawan terbaru */
    out.terbaru = U.urut(kary, function (k) { return k.tgl_masuk || ''; }, true).slice(0, 5).map(function (k) { var r = CC.ringkasKary(k); r.onboard = onboardStatus(k.id); return r; });

    /* ringkasan kehadiran */
    var per = p.periode || 'hari', dari = hari;
    if (per === 'minggu') dari = U.tambahHari(hari, -((U.hari(hari) + 6) % 7));
    if (per === 'bulan') dari = U.awalBulan(U.bulanIni(hari));
    var senin = U.tambahHari(hari, -((U.hari(hari) + 6) % 7));
    var absP = absenRentang(dari < senin ? dari : senin, U.tambahHari(senin, 6)).filter(function (r) { return !l || l[r.id_karyawan]; });
    var dlm = absP.filter(function (r) { return r.tanggal >= dari && r.tanggal <= hari; });
    var cnt = { Hadir: 0, Terlambat: 0, Absen: 0, Cuti: 0 };
    dlm.forEach(function (r) { if (r.status === 'Hadir') cnt.Hadir++; else if (r.status === 'Terlambat') cnt.Terlambat++; else if (r.status === 'Alpa') cnt.Absen++; else if (CUTIST[r.status]) cnt.Cuti++; });
    if (per === 'hari') cnt.Absen = Math.max(cnt.Absen, kary.length - cnt.Hadir - cnt.Terlambat - cnt.Cuti);
    var mingguan = [];
    for (var i = 0; i < 7; i++) {
      var t = U.tambahHari(senin, i), rr = absP.filter(function (r) { return r.tanggal === t; });
      var h = rr.filter(function (r) { return HADIR[r.status]; }).length, c = rr.filter(function (r) { return CUTIST[r.status]; }).length;
      mingguan.push({ tgl: t, label: U.HARI[U.hari(t)].slice(0, 3), persen: t > hari ? 0 : U.persen(h, Math.max(1, kary.length - c)), hariIni: t === hari, nanti: t > hari });
    }
    out.kehadiran = { periode: per, jumlah: cnt, mingguan: mingguan };

    /* funnel rekrutmen */
    var tahap = CC.TAHAP_REK, pel = D.all('Pelamar');
    out.funnel = tahap.slice(0, 5).map(function (nm, i) { return { tahap: i === 0 ? 'Lamaran' : nm, jumlah: pel.filter(function (x) { return U.num(x.tahap_maks) >= i; }).length }; });
    out.funnel.forEach(function (f, i) { f.konversi = i === 0 ? 100 : U.persen(f.jumlah, out.funnel[i - 1].jumlah); });

    /* distribusi departemen */
    var dep = U.hitung(kary, function (k) { return k.departemen || 'Lainnya'; });
    out.departemen = U.urut(Object.keys(dep).map(function (k) { return { nama: k, jumlah: dep[k], persen: U.persen(dep[k], kary.length) }; }), function (x) { return x.jumlah; }, true);

    /* ringkasan payroll (HR saja) */
    if (CC.isHR(ctx)) out.payroll = CC.ringkasPayroll(p.bulanPayroll);

    /* kinerja */
    var adaPn = U.hitung(D.all('Penilaian'), 'id_periode');
    var periode = U.urut(D.all('Periode_Penilaian').filter(function (x) { return x.status !== 'Arsip'; }), function (x) { return (adaPn[x.id] ? '1' : '0') + x.tgl_mulai; }, true)[0];
    if (periode) {
      var pn = D.all('Penilaian').filter(function (x) { return x.id_periode === periode.id && (!l || l[x.id_karyawan]); });
      var pk = CC.petaKary();
      var sel = pn.filter(function (x) { return x.status === 'Final'; }).length, mnt = pn.filter(function (x) { return x.status === 'Self-Review'; }).length;
      out.kinerja = {
        periode: periode.nama, total: pn.length, selesai: sel, menunggu: mnt, berjalan: pn.length - sel - mnt, persen: U.persen(sel, pn.length),
        terbaru: U.urut(pn, function (x) { return x.updated_at || ''; }, true).slice(0, 3).map(function (x) { var k = pk[x.id_karyawan] || {}; return { id: x.id, nama: k.nama, jabatan: k.jabatan, foto_url: k.foto_url, status: x.status, tgl: String(x.updated_at || '').slice(0, 10) }; })
      };
    }

    /* pengingat */
    out.pengingat = CC.pengingat(ctx, kary);
    return out;
  });

  CC.pengingat = function (ctx, kary) {
    var hari = CC.env.waktu().tgl, lim = U.str(CC.set('PENGINGAT_KONTRAK_HARI')).split(',').map(Number), maks = Math.max.apply(null, lim.concat([30]));
    var batasS = U.num(CC.set('PENGINGAT_SERTIFIKAT_HARI'), 30), l = CC.lingkup(ctx);
    var kontrak = kary.filter(function (k) { return k.tgl_kontrak_berakhir && k.tgl_kontrak_berakhir >= hari && U.selisihHari(hari, k.tgl_kontrak_berakhir) <= maks; })
      .map(function (k) { return { id: k.id, nama: k.nama, tgl: k.tgl_kontrak_berakhir, sisa: U.selisihHari(hari, k.tgl_kontrak_berakhir) }; });
    var prob = kary.filter(function (k) { return k.status_kepegawaian === 'Probation' && k.tgl_akhir_probation && k.tgl_akhir_probation >= U.tambahHari(hari, -7) && U.selisihHari(hari, k.tgl_akhir_probation) <= 30; })
      .map(function (k) { return { id: k.id, nama: k.nama, tgl: k.tgl_akhir_probation, sisa: U.selisihHari(hari, k.tgl_akhir_probation) }; });
    var pk = CC.petaKary();
    var sert = D.all('Sertifikat').filter(function (s) { return s.tgl_kedaluwarsa && (!l || l[s.id_karyawan]) && U.selisihHari(hari, s.tgl_kedaluwarsa) <= batasS; })
      .map(function (s) { return { id: s.id, nama: (pk[s.id_karyawan] || {}).nama, sertifikat: s.nama_sertifikat, tgl: s.tgl_kedaluwarsa, sisa: U.selisihHari(hari, s.tgl_kedaluwarsa) }; });
    var katalog = U.peta(D.all('Katalog_Training'));
    var sesi = U.urut(D.all('Sesi_Training').filter(function (s) { return s.tgl_mulai >= hari && s.status !== 'Batal'; }), function (s) { return s.tgl_mulai; })
      .slice(0, 3).map(function (s) { return { id: s.id, judul: (katalog[s.id_training] || {}).judul, tgl: s.tgl_mulai }; });
    return { kontrak: U.urut(kontrak, function (x) { return x.tgl; }), probation: U.urut(prob, function (x) { return x.tgl; }), sertifikat: U.urut(sert, function (x) { return x.tgl; }), training: sesi };
  };

  /* ---------------- PENCARIAN GLOBAL (Ctrl/⌘+K) ---------------- */
  aksi('cari.global', 'SA HR MGR KRY', function (ctx, p) {
    var q = U.str(p.q).toLowerCase(); if (q.length < 2) return { karyawan: [], departemen: [] };
    var l = CC.lingkup(ctx);
    var kary = D.all('Data_Karyawan').filter(function (k) { return (!l || l[k.id]) && (String(k.nama).toLowerCase().indexOf(q) > -1 || String(k.nip).toLowerCase().indexOf(q) > -1 || String(k.email).toLowerCase().indexOf(q) > -1); }).slice(0, 8).map(CC.ringkasKary);
    var dep = {}; CC.karyAktif().forEach(function (k) { if (k.departemen && k.departemen.toLowerCase().indexOf(q) > -1 && (!l || l[k.id])) dep[k.departemen] = (dep[k.departemen] || 0) + 1; });
    return { karyawan: kary, departemen: Object.keys(dep).map(function (d) { return { nama: d, jumlah: dep[d] }; }) };
  });

  /* ---------------- PENGATURAN UMUM ---------------- */
  var KUNCI_PRIBADI = { NIP_URUT: 1, NOTIF_MATRIKS: 1 };
  aksi('set.umum', 'SA HR', function () {
    var o = {}; Object.keys(CC.SETELAN_DEFAULT).forEach(function (k) { if (!KUNCI_PRIBADI[k]) o[k] = CC.set(k); });
    return { setelan: o, rahasia: CC.env.statusRahasia ? CC.env.statusRahasia() : {} };
  });
  aksi('set.umumSimpan', 'SA HR', function (ctx, p) {
    var data = p.setelan || {}, ubah = {};
    Object.keys(data).forEach(function (k) {
      if (!(k in CC.SETELAN_DEFAULT) || KUNCI_PRIBADI[k]) return;
      var v = U.str(data[k], 3000);
      if (CC.set(k) !== v) { ubah[k] = { dari: CC.set(k), ke: v }; CC.setSimpan(ctx, k, v); }
    });
    if (Object.keys(ubah).length) CC.audit(ctx, 'UBAH_PENGATURAN', 'Pengaturan', '', '', Object.keys(ubah).join(', '));
    ctx.pesan = Object.keys(ubah).length ? 'Pengaturan tersimpan.' : 'Tidak ada perubahan.';
    return { diubah: Object.keys(ubah) };
  }, { tulis: true });

  /* ---------------- STRUKTUR ORGANISASI ---------------- */
  aksi('set.struktur', 'SA HR MGR KRY', function () { return D.all('Master_Struktur'); });
  aksi('set.strukturSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'tipe', 'nama', 'induk', 'urutan', 'aktif'], 120);
    U.wajib(d, ['tipe:Tipe', 'nama:Nama']);
    if (['divisi', 'departemen', 'jabatan', 'level'].indexOf(d.tipe) < 0) U.tolak('Tipe tidak dikenal.');
    var dup = D.one('Master_Struktur', function (s) { return s.tipe === d.tipe && s.nama.toLowerCase() === d.nama.toLowerCase() && s.id !== d.id; });
    if (dup) U.tolak(d.tipe + ' "' + d.nama + '" sudah ada.', { nama: 'Nama sudah dipakai.' });
    d.aktif = d.aktif || 'Ya';
    var r = d.id && D.get('Master_Struktur', d.id) ? D.update(ctx, 'Master_Struktur', d.id, d) : D.insert(ctx, 'Master_Struktur', d);
    ctx.pesan = 'Struktur tersimpan.'; return r;
  }, { tulis: true });
  aksi('set.strukturHapus', 'SA HR', function (ctx, p) {
    var s = D.get('Master_Struktur', p.id); if (!s) U.tolak('Data tidak ditemukan.');
    var dipakai = D.all('Data_Karyawan').some(function (k) { return k[s.tipe] === s.nama && k.status_aktif !== 'Tidak'; });
    if (dipakai) { D.update(ctx, 'Master_Struktur', s.id, { aktif: 'Tidak' }); ctx.pesan = 'Masih dipakai karyawan aktif — dinonaktifkan, tidak dihapus.'; }
    else { D.remove('Master_Struktur', s.id); ctx.pesan = 'Dihapus.'; }
    CC.audit(ctx, 'HAPUS_STRUKTUR', 'Pengaturan', s.id, s, '');
    return true;
  }, { tulis: true });

  /* ---------------- AKUN & PERAN (RBAC) ---------------- */
  function akunPublik(a) { return { id: a.id, email: a.email, id_karyawan: a.id_karyawan, nama: a.nama, peran: a.peran, status_aktif: a.status_aktif, terakhir_login: a.terakhir_login, punyaSandi: !!a.sandi_hash }; }
  aksi('set.akun', 'SA HR', function () {
    var pk = CC.petaKary();
    return D.all('Akun_Pengguna').map(function (a) { var r = akunPublik(a); var k = pk[a.id_karyawan]; if (k) { r.nama = k.nama; r.jabatan = k.jabatan; r.foto_url = k.foto_url; } return r; });
  });
  CC.buatAkun = function (ctx, email, idk, nama, peran) {
    email = U.email(email); if (!U.emailValid(email) || akunDariEmail(email)) return null;
    return D.insert(ctx, 'Akun_Pengguna', { email: email, id_karyawan: idk || '', nama: nama || '', peran: peran || 'KRY', status_aktif: 'Ya', terakhir_login: '', sandi_hash: '', sandi_salt: '' });
  };
  aksi('set.akunSimpan', 'SA HR', function (ctx, p) {
    var d = U.bersih(p, ['id', 'email', 'id_karyawan', 'nama', 'peran', 'status_aktif'], 200);
    d.email = U.email(d.email);
    if (!U.emailValid(d.email)) U.tolak('Email tidak valid.', { email: 'Email tidak valid.' });
    if (!CC.PERAN[d.peran]) U.tolak('Peran tidak dikenal.');
    var lama = d.id ? D.get('Akun_Pengguna', d.id) : null;
    if ((d.peran === 'SA' || (lama && lama.peran === 'SA')) && !CC.isSA(ctx)) throw U.galat('FORBIDDEN', 'Hanya Superadmin yang dapat memberi/mengubah peran Superadmin.');
    var dup = akunDariEmail(d.email); if (dup && (!lama || dup.id !== lama.id)) U.tolak('Email sudah terdaftar.', { email: 'Sudah terdaftar.' });
    if (lama && lama.email === ctx.u.email && d.status_aktif === 'Tidak') U.tolak('Anda tidak dapat menonaktifkan akun sendiri.');
    var r;
    if (lama) { r = D.update(ctx, 'Akun_Pengguna', lama.id, d); if (lama.peran !== d.peran || lama.status_aktif !== d.status_aktif) CC.env.cabutSesi && CC.env.cabutSesi(lama.email); }
    else { d.status_aktif = d.status_aktif || 'Ya'; d.sandi_hash = ''; d.sandi_salt = ''; r = D.insert(ctx, 'Akun_Pengguna', d); }
    CC.audit(ctx, lama ? 'UBAH_AKUN' : 'TAMBAH_AKUN', 'Pengaturan', r.id, lama ? akunPublik(lama) : '', akunPublik(r));
    if (p.sandiBaru) { var salt = CC.env.uuid(); D.update(ctx, 'Akun_Pengguna', r.id, { sandi_salt: salt, sandi_hash: CC.env.hashSandi(String(p.sandiBaru), salt) }); }
    ctx.pesan = 'Akun tersimpan.'; return akunPublik(D.get('Akun_Pengguna', r.id));
  }, { tulis: true });
  aksi('set.akunResetSandi', 'SA HR', function (ctx, p) {
    var a = D.get('Akun_Pengguna', p.id); if (!a) U.tolak('Akun tidak ditemukan.');
    if (a.peran === 'SA' && !CC.isSA(ctx)) throw U.galat('FORBIDDEN', 'Hanya Superadmin yang dapat mereset sandi Superadmin.');
    var sandi = CC.env.sandiAcak(10), salt = CC.env.uuid();
    D.update(ctx, 'Akun_Pengguna', a.id, { sandi_salt: salt, sandi_hash: CC.env.hashSandi(sandi, salt) });
    if (CC.env.cabutSesi) CC.env.cabutSesi(a.email);
    CC.audit(ctx, 'RESET_SANDI', 'Pengaturan', a.id);
    return { email: a.email, sandi: sandi };
  }, { tulis: true });

  /* ---------------- AUDIT LOG ---------------- */
  aksi('set.audit', 'SA HR', function (ctx, p) {
    var q = U.str(p.q).toLowerCase();
    var rows = D.tail('Audit_Log', 4000).filter(function (r) {
      if (p.modul && r.modul !== p.modul) return false;
      if (p.pengguna && String(r.id_pengguna).toLowerCase().indexOf(String(p.pengguna).toLowerCase()) < 0) return false;
      if (p.dari && String(r.waktu).slice(0, 10) < p.dari) return false;
      if (p.sampai && String(r.waktu).slice(0, 10) > p.sampai) return false;
      if (q && (r.aksi + ' ' + r.id_objek + ' ' + r.nilai_sesudah).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var modul = {}; rows.forEach(function (r) { modul[r.modul] = 1; });
    return { rows: rows.slice(-500).reverse(), total: rows.length, modul: Object.keys(modul) };
  });
}]);
