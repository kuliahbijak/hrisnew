/* HR-Core · Rekrutmen & Onboarding: lowongan, papan pelamar (kanban seret-lepas / tabel), panel detail, Jadikan Karyawan, checklist onboarding */
var TAHAP = ['Administrasi', 'Tes', 'Wawancara', 'Offering', 'Diterima', 'Ditolak'];
var WARNA_TAHAP = { Administrasi: '#5B6B7B', Tes: '#2F80ED', Wawancara: '#F5A524', Offering: '#7C5CD6', Diterima: '#22A06B', Ditolak: '#E5484D' };
Router.daftar('rekrutmen', {
  judul: 'Rekrutmen', kerangka: 'tabel',
  muat: function (q) { var t = q.tab || 'pelamar'; return t === 'lowongan' ? [['rek.lowongan', {}]] : t === 'onboarding' ? [['rek.onboarding', {}]] : [['rek.pelamar', {}], ['rek.lowongan', {}]]; },
  render: function (ctx) {
    var tab = ctx.q.tab || 'pelamar', hr = Sesi.isHR(), self = this;
    return Promise.all(this.muat(ctx.q).map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = '<div class="judul-hal"><div><h2>Rekrutmen &amp; Onboarding</h2><p>Kelola alur seleksi kandidat dan proses penerimaan karyawan baru secara terpusat.</p></div><div class="baris"><a class="btn dua" href="#/karier" target="_blank">' + ikon('globe', 's') + ' Portal Karier</a>' + (hr ? '<button class="btn" id="btnLowongan">' + ikon('plus', 's') + ' Buat Lowongan</button>' : '') + '</div></div>' +
        UI.tab([['lowongan', 'Lowongan'], ['pelamar', 'Pelamar (Kanban)'], ['onboarding', 'Onboarding']], tab) + '<div id="wadah"></div>';
      var w = $('#wadah', ctx.el);
      if (tab === 'lowongan') Rek.lowongan(ctx, w, h[0]);
      else if (tab === 'onboarding') Rek.onboarding(ctx, w, h[0]);
      else Rek.pelamar(ctx, w, h[0], h[1]);
      ctx.on('[data-tab]', 'click', function (x, b) { Router.setQ({ tab: b.dataset.tab }); Router.tampilkan({ diam: true }); });
      if (hr) $('#btnLowongan', ctx.el).onclick = function () { Rek.formLowongan(); };
      if (ctx.q.baru === 'lowongan' && hr) { Router.setQ({ baru: '' }); ctx.nanti.push(function () { Rek.formLowongan(); }); }
    });
  }
});
var Rek = {
  formLowongan: function (d) {
    var m = Sesi.boot.master;
    UI.modalForm({ judul: d ? 'Ubah Lowongan' : 'Buat Lowongan', sub: 'Lowongan berstatus Buka tampil di portal karier publik.', ukuran: 'lebar', data: d || { tgl_buka: F.hariIni(), status: 'Buka', tipe: 'Full-time', jumlah_kebutuhan: 1 },
      bidang: [{ k: 'id', tipe: 'hidden' }, { k: 'judul', label: 'Judul posisi', wajib: true, penuh: true }, { k: 'departemen', label: 'Departemen', tipe: 'select', opsi: m.departemen.map(function (x) { return x.nama; }), wajib: true }, { k: 'divisi', label: 'Divisi', tipe: 'select', opsi: m.divisi.map(function (x) { return x.nama; }) }, { k: 'jabatan', label: 'Jabatan', tipe: 'select', opsi: m.jabatan.map(function (x) { return x.nama; }) }, { k: 'lokasi', label: 'Lokasi', ph: 'Jakarta Selatan · Hybrid' }, { k: 'tipe', label: 'Tipe', tipe: 'select', opsi: ['Full-time', 'Part-time', 'Kontrak', 'Magang'] }, { k: 'jumlah_kebutuhan', label: 'Jumlah kebutuhan', tipe: 'number', min: 1 }, { k: 'tgl_buka', label: 'Tanggal buka', tipe: 'date', wajib: true }, { k: 'tgl_tutup', label: 'Tanggal tutup', tipe: 'date', wajib: true }, { k: 'status', label: 'Status', tipe: 'select', opsi: ['Draft', 'Buka', 'Tutup'], kosong: false }, { k: 'deskripsi', label: 'Deskripsi pekerjaan', tipe: 'textarea', penuh: true, baris: 4 }, { k: 'kualifikasi', label: 'Kualifikasi', tipe: 'textarea', penuh: true, baris: 4 }],
      kirim: function (v) { delete v._berkas; return T('rek.lowonganSimpan', v); } });
  },
  lowongan: function (ctx, w, rows) {
    var hr = Sesi.isHR();
    w.innerHTML = rows.length ? '<div class="g3">' + rows.map(function (l) { var pt = l.perTahap || {}; return '<div class="kartu tumpuk"><div class="baris antara"><span class="lencana w-teal">' + e(l.departemen) + '</span>' + UI.status(l.status) + '</div><div><h3 style="font-size:17px">' + e(l.judul) + '</h3><div class="redup kecil" style="margin-top:4px">' + e(l.lokasi || '-') + ' · ' + e(l.tipe || '') + ' · butuh ' + e(l.jumlah_kebutuhan) + '</div></div><div class="baris wrap" style="gap:6px">' + TAHAP.map(function (t) { return pt[t] ? '<span class="lencana" style="background:' + WARNA_TAHAP[t] + '1A;color:' + WARNA_TAHAP[t] + '">' + t + ' ' + pt[t] + '</span>' : ''; }).join('') + '</div><div class="baris antara redup kecil"><span>' + ikon('users', 's') + ' ' + l.pelamar + ' pelamar</span><span>Tutup ' + F.tgl(l.tgl_tutup) + '</span></div><div class="baris"><a class="btn dua kecil isi-penuh" href="#/rekrutmen?tab=pelamar&low=' + e(l.id) + '">Lihat Pelamar</a>' + (hr ? '<button class="btn muda kecil" data-ubahlow="' + e(l.id) + '">' + ikon('edit', 's') + '</button>' : '') + '</div></div>'; }).join('') + '</div>' : '<div class="kartu">' + UI.kosong('Belum ada lowongan', 'Buat lowongan pertama untuk mulai menerima lamaran.', 'briefcase') + '</div>';
    ctx.on('[data-ubahlow]', 'click', function (x, b) { Rek.formLowongan(rows.filter(function (l) { return l.id === b.dataset.ubahlow; })[0]); });
  },
  pelamar: function (ctx, w, rows, low) {
    var st = ctx.st, hr = Sesi.isHR(); if (ctx.q.low) st.low = ctx.q.low; st.tampil = st.tampil || 'kanban';
    w.innerHTML = '<div class="saring jarak"><div class="cari"><span>' + ikon('search', 's') + '</span><input class="isian" id="qPel" placeholder="Cari nama pelamar…" value="' + e(st.q || '') + '"></div>' + UI.pilihan('low', low.map(function (l) { return [l.id, l.judul]; }), st.low, 'Semua Lowongan') + '<div style="flex:0 0 auto">' + UI.segmen([['kanban', 'Kanban'], ['tabel', 'Tabel']], st.tampil, 'tampil') + '</div></div><div class="g21" style="grid-template-columns:minmax(0,1fr) ' + (st.pilih && window.innerWidth > 1100 ? '360px' : '0') + ';gap:' + (st.pilih && window.innerWidth > 1100 ? '24px' : '0') + '"><div id="papan" style="min-width:0"></div><div id="detailP"></div></div>';
    var gambar = function () {
      var q = (st.q || '').toLowerCase(), data = rows.filter(function (r) { return (!st.low || r.id_lowongan === st.low) && (!q || r.nama.toLowerCase().indexOf(q) > -1); });
      if (st.tampil === 'tabel') { $('#papan', ctx.el).innerHTML = '<div class="kartu nol">' + Tabel.gambar({ id: 'tp', baris: data, per: 15, satuan: 'pelamar', kolom: [{ k: 'nama', l: 'Pelamar', utama: true, f: function (r) { return '<a href="#" data-pilihp="' + e(r.id) + '" style="color:inherit">' + UI.orang(r.nama, r.email) + '</a>'; } }, { k: 'lowongan', l: 'Posisi' }, { k: 'status_tahap', l: 'Tahap', f: function (r) { return '<span class="lencana" style="background:' + WARNA_TAHAP[r.status_tahap] + '1A;color:' + WARNA_TAHAP[r.status_tahap] + '">' + e(r.status_tahap) + '</span>'; } }, { k: 'skor', l: 'Skor', f: function (r) { return r.skor !== '' ? '<b>' + e(r.skor) + '</b>' : '<span class="redup">-</span>'; } }, { k: 'tgl_lamar', l: 'Melamar', f: function (r) { return F.tgl(r.tgl_lamar); } }] }, st) + '</div>'; Tabel.pasang(ctx, 'tp', gambar); return; }
      $('#papan', ctx.el).innerHTML = '<div class="kanban">' + TAHAP.map(function (t) { var kol = data.filter(function (r) { return r.status_tahap === t; }); return '<div class="kolom-k"><header><span class="baris"><i style="background:' + WARNA_TAHAP[t] + '"></i>' + t + '</span><span class="lencana w-abu">' + kol.length + '</span></header><div class="kumpulan" data-tahap="' + t + '">' + kol.map(function (r) { return '<div class="kartu-p' + (st.pilih === r.id ? ' pilih' : '') + '" draggable="' + (hr ? 'true' : 'false') + '" data-pilihp="' + e(r.id) + '">' + UI.orang(r.nama, r.lowongan, '', 's') + '<div class="baris antara">' + (r.skor !== '' ? '<span class="lencana w-teal">Skor ' + e(r.skor) + '</span>' : '<span></span>') + '<small class="redup">' + F.relatif(r.updated_at || r.tgl_lamar) + '</small></div></div>'; }).join('') + '</div></div>'; }).join('') + '</div>';
    };
    gambar();
    if (st.pilih) Rek.detail(ctx, st.pilih, rows);
    $('#qPel', ctx.el).oninput = debounce(function (x) { st.q = x.target.value; gambar(); }, 200);
    ctx.on('[data-saring="low"]', 'change', function (x, s) { st.low = s.value; Router.setQ({ low: s.value }); gambar(); });
    ctx.on('[data-segmen="tampil"] button', 'click', function (x, b) { st.tampil = b.dataset.nilai; Router.tampilkan({ diam: true }); });
    ctx.on('[data-pilihp]', 'click', function (x, c) { x.preventDefault(); st.pilih = c.dataset.pilihp; if (window.innerWidth <= 1100) Rek.detail(ctx, st.pilih, rows, true); else Router.tampilkan({ diam: true }); });
    if (hr) {          /* seret-lepas antar kolom */
      var seret = null;
      ctx.el.addEventListener('dragstart', function (x) { var c = x.target.closest('.kartu-p'); if (c) { seret = c.dataset.pilihp; x.dataTransfer.effectAllowed = 'move'; } });
      ctx.el.addEventListener('dragover', function (x) { var k = x.target.closest('.kumpulan'); if (k && seret) { x.preventDefault(); $$('.kumpulan.over', ctx.el).forEach(function (y) { y.classList.remove('over'); }); k.classList.add('over'); } });
      ctx.el.addEventListener('drop', function (x) { var k = x.target.closest('.kumpulan'); $$('.kumpulan.over', ctx.el).forEach(function (y) { y.classList.remove('over'); }); if (!k || !seret) return; x.preventDefault(); var r = rows.filter(function (y) { return y.id === seret; })[0], ke = k.dataset.tahap; seret = null; if (!r || r.status_tahap === ke) return; Rek.pindah(r, ke); });
    }
  },
  pindah: function (r, ke) {
    var lanjut = function (catatan) { T('rek.pindah', { id: r.id, tahap: ke, catatan: catatan || '' }).catch(UI.galat); };
    if (ke === 'Ditolak') UI.konfirmasi('Tolak ' + r.nama + '?', 'Pelamar akan menerima email pemberitahuan (bila notifikasi aktif).', { alasan: 'Catatan internal', tombol: 'Tolak', bahaya: true }).then(function (a) { if (a) lanjut(a); });
    else if (ke === 'Diterima') UI.toast('Gunakan tombol "Jadikan Karyawan" di panel detail untuk menerima pelamar.', 'galat');
    else lanjut();
  },
  detail: function (ctx, id, rows, laci) {
    var tempat = laci ? null : $('#detailP', ctx.el), hr = Sesi.isHR();
    Q('rek.pelamarDetail', { id: id }).then(function (p) {
      if (ctx.basi()) return;
      var wawancara = p.tahap.filter(function (t) { return t.catatan; })[0];
      var isi = '<div class="tumpuk" style="gap:16px">' + '<div class="baris antara" style="align-items:flex-start">' + UI.orang(p.nama, p.lowongan.judul, '', '') + '<button class="ikon-btn" data-tutupdetail>' + ikon('x', 's') + '</button></div><div class="baris wrap"><span class="lencana" style="background:' + WARNA_TAHAP[p.status_tahap] + '1A;color:' + WARNA_TAHAP[p.status_tahap] + '">' + e(p.status_tahap) + '</span>' + (p.skor !== '' ? '<span class="lencana w-teal">Skor ' + e(p.skor) + '</span>' : '') + '<span class="lencana w-abu mono">' + e(p.kode_pelacakan) + '</span></div><hr class="pemisah" style="margin:0">' +
        '<div><b>Profil Singkat</b><div class="g2 redup kecil" style="gap:8px;margin-top:10px"><span class="baris">' + ikon('mail', 's') + e(p.email) + '</span><span class="baris">' + ikon('phone', 's') + e(p.no_hp) + '</span><span class="baris">' + ikon('map-pin', 's') + e(p.domisili || '-') + '</span><span class="baris">' + ikon('briefcase', 's') + e(p.pengalaman || '-') + '</span><span class="baris" style="grid-column:1/-1">' + ikon('school', 's') + e(p.pendidikan) + '</span></div></div>' +
        '<div><div class="baris antara"><b>Pratinjau CV</b></div><div class="baris antara" style="background:var(--isian);border:1px solid var(--garis);border-radius:10px;padding:12px;margin-top:8px"><div class="baris">' + '<span class="ikon-b w-teal" style="width:36px;height:36px;border-radius:8px;display:grid;place-items:center">' + ikon('file-text', 's') + '</span><div><b class="kecil">CV_' + e(String(p.nama).replace(/\s+/g, '_')) + '.pdf</b><div class="redup kecil">Dilamar ' + F.tgl(p.tgl_lamar) + '</div></div></div><button class="ikon-btn" data-cv="' + e(p.id) + '">' + ikon('download', 's') + '</button></div></div>' +
        '<div><b>Catatan Wawancara</b>' + (wawancara ? '<div style="background:var(--isian);border-radius:10px;padding:12px;margin-top:8px"><i class="redup">"' + e(wawancara.catatan) + '"</i><div class="kecil" style="margin-top:6px">— ' + e(wawancara.id_penilai) + ', ' + F.tgl(wawancara.tanggal) + (wawancara.skor !== '' ? ' · skor ' + e(wawancara.skor) : '') + '</div></div>' : '<p class="redup kecil">Belum ada catatan.</p>') + '</div>' +
        '<div class="tumpuk" style="gap:8px">' + (hr && !p.id_karyawan && ['Offering', 'Diterima'].indexOf(p.status_tahap) > -1 ? '<button class="btn penuh" data-jadikan>' + ikon('user-plus', 's') + ' Jadikan Karyawan</button>' : '') + (p.id_karyawan ? '<a class="btn dua penuh" href="#/karyawan/' + e(p.id_karyawan) + '">' + ikon('user-check', 's') + ' Lihat Profil Karyawan</a>' : '') +
        (hr && !p.id_karyawan ? '<div class="baris"><select class="isian" id="keTahap">' + TAHAP.filter(function (t) { return t !== p.status_tahap && t !== 'Diterima'; }).map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select><button class="btn muda" data-pindahke>Pindahkan</button></div>' : '') +
        '<button class="btn muda penuh" data-nilai>' + ikon('star', 's') + ' Isi Penilaian / Jadwalkan Wawancara</button></div>' +
        '<div><b>Riwayat Tahap</b><div class="daftar-baris kecil" style="margin-top:6px">' + p.tahap.map(function (t) { return '<div class="baris antara"><span>' + e(t.hasil || t.tahap) + '</span><span class="redup">' + F.tgl(t.tanggal) + '</span></div>'; }).join('') + '</div></div></div>';
      var wadah;
      if (laci) wadah = UI.laci({ judul: 'Detail Pelamar', isi: isi }).el; else { tempat.innerHTML = '<div class="kartu" style="position:sticky;top:96px">' + isi + '</div>'; wadah = tempat; }
      wadah.onclick = function (x) {
        if (x.target.closest('[data-tutupdetail]')) { if (laci) { x.target.closest('.laci') && $('[data-tutup]', wadah).click(); } else { ctx.st.pilih = ''; Router.tampilkan({ diam: true }); } return; }
        if (x.target.closest('[data-cv]')) API.panggil('rek.cvUnduh', { id: p.id }).then(function (f) { if (f.base64) Berkas.unduhBase64(f); else Berkas.cetakHtml(f.html); }, UI.galat);
        if (x.target.closest('[data-pindahke]')) Rek.pindah(p, $('#keTahap', wadah).value);
        if (x.target.closest('[data-nilai]')) UI.modalForm({ judul: 'Penilaian Pelamar', sub: p.nama, ukuran: 'sempit', data: { tahap: p.status_tahap }, bidang: [{ k: 'tahap', label: 'Tahap', tipe: 'select', opsi: TAHAP.slice(0, 4), kosong: false, penuh: true }, { k: 'skor', label: 'Skor (0–100)', tipe: 'number', min: 0, max: 100, wajib: true, penuh: true }, { k: 'hasil', label: 'Hasil', tipe: 'select', opsi: ['Dinilai', 'Lulus', 'Tidak Lulus', 'Dijadwalkan'], penuh: true }, { k: 'catatan', label: 'Catatan pewawancara / jadwal', tipe: 'textarea', wajib: true, penuh: true }], kirim: function (v) { v.id_pelamar = p.id; delete v._berkas; return T('rek.nilai', v); } });
        if (x.target.closest('[data-jadikan]')) Rek.formJadikan(p);
      };
    }, UI.galat);
  },
  formJadikan: function (p) {
    Q('kary.list', {}).then(function (semua) {
      var m = Sesi.boot.master;
      UI.modalForm({ judul: 'Jadikan Karyawan', sub: p.nama + ' — data pelamar disalin otomatis.', ukuran: 'lebar', tombol: 'Jadikan Karyawan', data: { departemen: p.lowongan.departemen, divisi: p.lowongan.divisi, jabatan: p.lowongan.jabatan, status_kepegawaian: 'Probation', tgl_masuk: F.hariIni() },
        bidang: [{ k: 'tgl_masuk', label: 'Tanggal mulai bekerja', tipe: 'date', wajib: true }, { k: 'status_kepegawaian', label: 'Status', tipe: 'select', opsi: Kary.STATUS, kosong: false }, { k: 'departemen', label: 'Departemen', tipe: 'select', opsi: m.departemen.map(function (x) { return x.nama; }) }, { k: 'divisi', label: 'Divisi', tipe: 'select', opsi: m.divisi.map(function (x) { return x.nama; }) }, { k: 'jabatan', label: 'Jabatan', tipe: 'select', opsi: m.jabatan.map(function (x) { return x.nama; }) }, { k: 'level', label: 'Level', tipe: 'select', opsi: m.level.map(function (x) { return x.nama; }) }, { k: 'id_atasan', label: 'Atasan', tipe: 'select', opsi: semua.map(function (k) { return [k.id, k.nama]; }) }, { k: 'tgl_kontrak_berakhir', label: 'Kontrak berakhir (bila kontrak)', tipe: 'date' }, { k: 'jenis_kelamin', label: 'Jenis kelamin', tipe: 'select', opsi: ['Laki-laki', 'Perempuan'] }],
        atas: '<div class="catatan info" style="margin-bottom:14px">' + ikon('info', 's') + '<span>Sistem membuat data karyawan, NIP, akun login, saldo cuti, dan checklist onboarding sekaligus.</span></div>',
        kirim: function (v) { v.id_pelamar = p.id; delete v._berkas; return T('rek.jadikanKaryawan', v); } });
    });
  },
  onboarding: function (ctx, w, rows) {
    var hr = Sesi.isHR();
    w.innerHTML = rows.length ? '<div class="g2">' + rows.map(function (o) { return '<div class="kartu"><div class="baris antara">' + UI.orang(o.nama, o.jabatan + ' · mulai ' + F.tgl(o.tgl_masuk), o.foto_url) + UI.status(o.selesai === o.total ? 'Onboarded' : 'Proses', o.selesai === o.total ? 'hijau' : 'kuning') + '</div><div class="progres" style="margin:14px 0 6px"><i style="width:' + Math.round(o.selesai / Math.max(1, o.total) * 100) + '%"></i></div><div class="redup kecil">' + o.selesai + ' dari ' + o.total + ' item selesai</div><div class="daftar-baris" style="margin-top:8px">' + o.item.map(function (c) { return '<label class="baris antara" style="cursor:pointer"><span class="baris"><input type="checkbox" data-onb="' + e(c.id) + '"' + (c.status === 'Selesai' ? ' checked' : '') + '> ' + e(c.item) + '</span><small class="redup">' + e(c.pic) + (c.tgl_selesai ? ' · ' + F.tglP(c.tgl_selesai) : '') + '</small></label>'; }).join('') + '</div>' + (hr ? '<button class="tautan" data-tambahonb="' + e(o.id_karyawan) + '" style="margin-top:10px">+ Tambah item</button>' : '') + '</div>'; }).join('') + '</div>' : '<div class="kartu">' + UI.kosong('Belum ada onboarding', 'Checklist dibuat otomatis saat pelamar dijadikan karyawan.', 'clipboard') + '</div>';
    ctx.on('[data-onb]', 'change', function (x, c) { T('rek.onboardingUbah', { id: c.dataset.onb, status: c.checked ? 'Selesai' : 'Belum' }, { senyap: true }).catch(function (er) { c.checked = !c.checked; UI.galat(er); }); });
    ctx.on('[data-tambahonb]', 'click', function (x, b) { UI.modalForm({ judul: 'Tambah Item Onboarding', ukuran: 'sempit', bidang: [{ k: 'item', label: 'Item', wajib: true, penuh: true }, { k: 'pic', label: 'Penanggung jawab', tipe: 'select', opsi: ['HR', 'IT', 'GA', 'Atasan', 'Finance'], penuh: true }], kirim: function (v) { v.id_karyawan = b.dataset.tambahonb; delete v._berkas; return T('rek.onboardingTambah', v); } }); });
  }
};
