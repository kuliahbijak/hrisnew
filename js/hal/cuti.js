/* HR-Core · Cuti, Izin & Lembur: pengajuan, persetujuan berjenjang (Atasan → HR), kalender tim, saldo & jenis */
var WARNA_KAT = { Cuti: '#2F80ED', Izin: '#F5A524', Sakit: '#7C5CD6', Lembur: '#0E7C86' };
Router.daftar('cuti', {
  judul: 'Cuti & Izin', kerangka: 'tabel',
  tabAwal: function () { return Sesi.peran() === 'KRY' ? 'saya' : 'semua'; },
  muat: function (q) {
    var t = q.tab || this.tabAwal(), s = HST.cuti || {}, r = [['cuti.ringkas', {}]];
    if (t === 'saya') r.push(['cuti.list', { cakupan: 'saya' }]);
    else if (t === 'persetujuan') r.push(['cuti.list', { cakupan: 'perlu' }]);
    else if (t === 'kalender') r.push(['cuti.kalender', { bulan: s.bulanKal || F.ym() }]);
    else if (t === 'saldo') r.push(['cuti.saldo', { tahun: s.tahun || new Date().getFullYear() }]);
    else r.push(['cuti.list', { cakupan: 'semua', bulan: s.bulan || '' }]);
    if (t !== 'kalender' && t !== 'saldo') r.push(['cuti.kalender', { bulan: F.ym() }]);
    return r;
  },
  render: function (ctx) {
    var peran = Sesi.peran(), punya = !!Sesi.me.id_karyawan, tab = ctx.q.tab || this.tabAwal();
    return Promise.all(this.muat(ctx.q).map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var r = h[0], s = r.saldo;
      var tabs = (punya ? [['saya', 'Pengajuan Saya']] : []).concat(peran !== 'KRY' ? [['persetujuan', 'Persetujuan', r.menungguSaya || ''], ['semua', 'Semua Pengajuan']] : []).concat([['kalender', 'Kalender Tim']]).concat(Sesi.isHR() ? [['saldo', 'Saldo & Jenis']] : []);
      var kpi = [];
      if (s) kpi.push(UI.kpi({ label: 'Sisa Cuti Tahunan', nilai: F.angka(s.sisa) + ' <small style="font-size:15px;color:var(--teks-2)">/ ' + F.angka(Number(s.jatah) + Number(s.carry_over || 0)) + ' hari</small>', sub: 'Terpakai ' + F.angka(s.terpakai) + ' hari · periode ' + s.tahun, subJenis: 'naik', warna: 'teal', ikon: 'calendar' }));
      if (punya && peran === 'KRY') kpi.push(UI.kpi({ label: 'Pengajuan Saya', nilai: F.angka(r.menungguPengajuanSaya) + ' <small style="font-size:15px;color:var(--teks-2)">menunggu</small>', sub: 'Sedang diproses penyetuju', warna: 'kuning', ikon: 'hourglass' }));
      if (peran !== 'KRY') kpi.push(UI.kpi({ label: 'Menunggu Persetujuan', nilai: F.angka(r.menungguSaya) + ' <small style="font-size:15px;color:var(--teks-2)">pengajuan</small>', sub: r.menungguSaya ? 'Perlu tinjauan segera' : 'Tidak ada antrean', subJenis: r.menungguSaya ? 'turun' : 'naik', warna: 'kuning', ikon: 'hourglass', klik: 'persetujuan' }));
      kpi.push(UI.kpi({ label: 'Disetujui Bulan Ini', nilai: F.angka(r.disetujuiBulanIni) + ' <small style="font-size:15px;color:var(--teks-2)">pengajuan</small>', tren: r.selisihBulanLalu, trenTeks: (r.selisihBulanLalu >= 0 ? '+' : '') + r.selisihBulanLalu + ' dari bulan lalu', trenJenis: 'netral', warna: 'hijau', ikon: 'check-circle' }));
      ctx.el.innerHTML = '<div class="judul-hal"><div><h2>Cuti, Izin &amp; Lembur</h2><p>Ajukan dan pantau cuti, izin, sakit, serta lembur dengan persetujuan berjenjang.</p></div>' + (punya ? '<button class="btn" id="btnAjukan">' + ikon('plus', 's') + ' Ajukan</button>' : '') + '</div>' +
        '<div class="g' + kpi.length + ' dua-hp jarak">' + kpi.join('') + '</div>' + UI.tab(tabs, tab) + '<div id="wadah"></div>';
      var w = $('#wadah', ctx.el);
      if (tab === 'kalender') Cuti.kalender(ctx, w, h[1]);
      else if (tab === 'saldo') Cuti.saldo(ctx, w, h[1]);
      else { w.innerHTML = '<div class="g21 cuti-tata"><div id="wadahDaftar" style="min-width:0"></div><div id="wadahTim"></div></div>'; Cuti.daftar(ctx, $('#wadahDaftar', ctx.el), h[1], tab); Cuti.timMingguIni(ctx, $('#wadahTim', ctx.el), h[2] || []); }
      ctx.on('[data-tab]', 'click', function (x, b) { Router.setQ({ tab: b.dataset.tab }); Router.tampilkan({ diam: true }); });
      ctx.on('[data-klik="persetujuan"]', 'click', function () { Router.setQ({ tab: 'persetujuan' }); Router.tampilkan({ diam: true }); });
      if (punya) $('#btnAjukan', ctx.el).onclick = function () { Cuti.ajukan(s); };
      if (ctx.q.ajukan && punya) { Router.setQ({ ajukan: '' }); ctx.nanti.push(function () { Cuti.ajukan(s, ctx.q.jenis); }); }
    });
  }
});
var Cuti = {
  hariKerja: function (a, b) { if (!a || !b || b < a) return 0; var n = 0, d = new Date(a + 'T00:00:00'), z = new Date(b + 'T00:00:00'); while (d <= z && n < 400) { var w = d.getDay(); if (w && w < 6) n++; d.setDate(d.getDate() + 1); } return n; },
  ajukan: function (saldo, kat) {
    var jenis = (Sesi.boot.master.jenisCuti || []), pilihAwal = kat ? (jenis.filter(function (j) { return j.kategori === kat; })[0] || {}).id : '';
    UI.modalForm({ judul: 'Ajukan Cuti / Izin / Lembur', sub: saldo ? 'Sisa cuti tahunan Anda: ' + saldo.sisa + ' hari' : '', ukuran: 'lebar', tombol: 'Kirim Pengajuan', kompres: 1600, data: { id_jenis: pilihAwal, tgl_mulai: F.hariIni() },
      bidang: [{ k: 'id_jenis', label: 'Jenis pengajuan', tipe: 'select', opsi: jenis.map(function (j) { return [j.id, j.nama + ' (' + j.kategori + ')']; }), wajib: true, penuh: true },
        { k: 'tgl_mulai', label: 'Tanggal mulai', tipe: 'date', wajib: true }, { k: 'tgl_selesai', label: 'Tanggal selesai', tipe: 'date' },
        { k: 'jam_mulai', label: 'Jam mulai lembur', tipe: 'time' }, { k: 'jam_selesai', label: 'Jam selesai lembur', tipe: 'time' },
        { k: 'alasan', label: 'Alasan / keterangan', tipe: 'textarea', wajib: true, penuh: true }, { k: 'lampiran', label: 'Lampiran (surat dokter / dokumen pendukung)', tipe: 'file', penuh: true }],
      bawah: '<div class="info-kotak" id="infoDurasi"></div>',
      siap: function (m) {
        var f = function (n) { return $('[name=' + n + ']', m.el); }, medan = function (n) { return $('[data-medan="' + n + '"]', m.el); };
        var ubah = function () {
          var j = jenis.filter(function (x) { return x.id === f('id_jenis').value; })[0] || {}, lb = j.kategori === 'Lembur';
          medan('tgl_selesai').hidden = lb; medan('jam_mulai').hidden = !lb; medan('jam_selesai').hidden = !lb;
          medan('lampiran').hidden = !(j.butuh_lampiran === 'Ya' || j.butuh_lampiran === true);
          $('label', medan('tgl_mulai')).firstChild.textContent = lb ? 'Tanggal lembur ' : 'Tanggal mulai ';
          if (!lb && (!f('tgl_selesai').value || f('tgl_selesai').value < f('tgl_mulai').value)) f('tgl_selesai').value = f('tgl_mulai').value;
          var info = $('#infoDurasi', m.el), n = Cuti.hariKerja(f('tgl_mulai').value, f('tgl_selesai').value);
          if (!j.id) info.innerHTML = 'Pilih jenis pengajuan terlebih dahulu.';
          else if (lb) { var a = f('jam_mulai').value, b = f('jam_selesai').value, mn = 0; if (a && b) { var p = a.split(':'), q = b.split(':'); mn = (+q[0] * 60 + +q[1]) - (+p[0] * 60 + +p[1]); if (mn <= 0) mn += 1440; } info.innerHTML = 'Durasi lembur: <b>' + (mn ? (Math.round(mn / 60 * 100) / 100) + ' jam' : '-') + '</b>. Perhitungan upah mengikuti Kepmenakertrans 102/2004.'; }
          else info.innerHTML = 'Perkiraan durasi: <b>' + n + ' hari kerja</b>' + (j.potong_saldo === 'Ya' && saldo ? ' · sisa saldo setelah disetujui ±' + Math.max(0, saldo.sisa - n) + ' hari' : '') + '. Hari libur nasional dihitung ulang oleh sistem.' + (j.butuh_lampiran === 'Ya' ? ' Lampiran ' + (Number(j.batas_hari_lampiran) ? 'wajib bila lebih dari ' + j.batas_hari_lampiran + ' hari.' : 'wajib.') : '');
        };
        ['id_jenis', 'tgl_mulai', 'tgl_selesai', 'jam_mulai', 'jam_selesai'].forEach(function (n) { f(n).addEventListener('change', ubah); f(n).addEventListener('input', ubah); });
        ubah();
      },
      kirim: function (v) { var b = v._berkas.lampiran; delete v._berkas; delete v.lampiran; if (b) { v.lampiran = b.base64; v.mime = b.mime; v.nama_file = b.nama_file; } return T('cuti.ajukan', v); } });
  },
  daftar: function (ctx, w, rows, tab) {
    var st = ctx.st, saya = tab === 'saya', perlu = tab === 'persetujuan', hr = Sesi.isHR(), id = 'tc_' + tab;
    w.innerHTML = '<div class="kartu tipis jarak"><div class="saring"><div class="cari"><span>' + ikon('search', 's') + '</span><input class="isian" id="qCuti" placeholder="' + (saya ? 'Cari jenis / alasan…' : 'Cari nama karyawan…') + '"></div>' + UI.pilihan('kat', ['Cuti', 'Izin', 'Sakit', 'Lembur'], st.kat, 'Semua Kategori') + (perlu ? '' : UI.pilihan('stat', ['Menunggu', 'Disetujui', 'Ditolak', 'Dibatalkan'], st.stat, 'Semua Status')) + (tab === 'semua' ? UI.pilihan('blnCuti', [0, 1, 2, 3, 4, 5, -1].map(function (n) { var b = F.tambahBulan(F.ym(), -n); return [b, F.bulan(b)]; }), st.bulan, 'Semua bulan') + '<button class="ikon-btn" id="eksporCuti" title="Unduh Excel" style="flex:0 0 auto;border:1px solid var(--garis-2)">' + ikon('excel', 's') + '</button>' : '') + '</div></div><div class="kartu nol" id="tblC"></div>';
    var data = function () { return rows.filter(function (r) { return (!st.kat || r.kategori === st.kat) && (!st.stat || (st.stat === 'Menunggu' ? /^Menunggu/.test(r.status) : r.status === st.stat)); }); };
    var tglTeks = function (r) {
      if (r.kategori === 'Lembur') return '<b class="kecil">' + F.tgl(r.tgl_mulai) + '</b><small class="redup" style="display:block">' + e(r.jam_mulai) + '–' + e(r.jam_selesai) + ' · ' + r.durasi_jam_lembur + ' jam</small>';
      var a = r.tgl_mulai, z = r.tgl_selesai, t = a === z ? F.tgl(a) : a.slice(0, 7) === z.slice(0, 7) ? +a.slice(8) + '–' + F.tgl(z) : F.tglP(a) + ' – ' + F.tgl(z);
      return '<b class="kecil" style="white-space:nowrap">' + t + '</b><small class="redup" style="display:block">' + r.durasi_hari + ' hari kerja</small>';
    };
    var gambar = function () {
      $('#tblC', ctx.el).innerHTML = Tabel.gambar({ id: id, baris: data(), per: 12, satuan: 'pengajuan', cari: ['nama', 'jenis', 'alasan', 'departemen'], klikBaris: true, kosong: perlu ? 'Tidak ada pengajuan yang menunggu Anda' : 'Belum ada pengajuan',
        kolom: (saya ? [] : [{ k: 'nama', l: 'Karyawan', utama: true, f: function (r) { return UI.orang(r.nama, r.jabatan + ' · ' + r.departemen, r.foto_url); } }]).concat([
          { k: 'jenis', l: 'Jenis', utama: saya, f: function (r) { return '<span class="baris"><i class="dot" style="background:' + (WARNA_KAT[r.kategori] || '#5B6B7B') + '"></i><b>' + e(r.jenis) + '</b></span>'; } },
          { k: 'tgl_mulai', l: 'Tanggal & Durasi', f: tglTeks },
          { k: 'alasan', l: 'Alasan', f: function (r) { return '<span class="potong redup kecil" style="max-width:170px;display:block" title="' + e(r.alasan) + '">' + (r.lampiran_url ? ikon('file', 's') + ' ' : '') + e(r.alasan) + '</span>'; } },
          { k: 'status', l: 'Status', f: function (r) { return UI.status(r.status); } }]),
        aksi: function (r) { return r.bisaPutus ? '<button class="btn hijau kecil" data-setuju="' + e(r.id) + '">' + ikon('check', 's') + ' Setujui</button> <button class="btn dua kecil" data-tolak="' + e(r.id) + '">Tolak</button>' : r.bisaBatal ? '<button class="btn teks kecil" data-batal="' + e(r.id) + '">Batalkan</button>' : hr && r.status === 'Disetujui' ? '<button class="btn teks kecil" data-batalhr="' + e(r.id) + '">Batalkan</button>' : '<button class="btn teks kecil" data-lihat="' + e(r.id) + '">Detail</button>'; } }, st);
    };
    gambar(); Tabel.pasang(ctx, id, gambar); Tabel.cari(ctx, id, $('#qCuti', ctx.el), gambar);
    ctx.on('[data-saring="kat"]', 'change', function (x, s) { st.kat = s.value; gambar(); });
    ctx.on('[data-saring="stat"]', 'change', function (x, s) { st.stat = s.value; gambar(); });
    ctx.on('[data-saring="blnCuti"]', 'change', function (x, b) { st.bulan = b.value; Router.tampilkan({ diam: true }); });
    var ek = $('#eksporCuti', ctx.el); if (ek) ek.onclick = function () { Berkas.xlsx([{ nama: 'Pengajuan', kolom: ['Nama', 'Departemen', 'Jenis', 'Kategori', 'Mulai', 'Selesai', 'Durasi Hari', 'Jam Lembur', 'Alasan', 'Status', 'Penyetuju 1', 'Penyetuju 2', 'Catatan'], baris: data().map(function (r) { return [r.nama, r.departemen, r.jenis, r.kategori, r.tgl_mulai, r.tgl_selesai, r.durasi_hari, r.durasi_jam_lembur, r.alasan, r.status, r.id_approver_1, r.id_approver_2, r.catatan_penolakan]; }) }], 'Pengajuan_Cuti' + (st.bulan ? '_' + st.bulan : '')); };
    var cari = function (idr) { return rows.filter(function (r) { return r.id === idr; })[0]; };
    ctx.on('[data-setuju]', 'click', function (x, b) { x.stopPropagation(); var r = cari(b.dataset.setuju); b.disabled = true; T('cuti.putus', { id: r.id, setuju: true }).catch(function (er) { b.disabled = false; UI.galat(er); }); });
    ctx.on('[data-tolak]', 'click', function (x, b) { x.stopPropagation(); var r = cari(b.dataset.tolak); UI.konfirmasi('Tolak pengajuan?', e(r.nama + ' · ' + r.jenis + ' ' + F.tgl(r.tgl_mulai)), { alasan: 'Alasan penolakan (dikirim ke karyawan)', bahaya: true, tombol: 'Tolak' }).then(function (a) { if (a) T('cuti.putus', { id: r.id, setuju: false, catatan: a }).catch(UI.galat); }); });
    ctx.on('[data-batal]', 'click', function (x, b) { x.stopPropagation(); UI.konfirmasi('Batalkan pengajuan?', 'Pengajuan yang masih menunggu akan dibatalkan.', { tombol: 'Batalkan', bahaya: true }).then(function (ok) { if (ok) T('cuti.batal', { id: b.dataset.batal }).catch(UI.galat); }); });
    ctx.on('[data-batalhr]', 'click', function (x, b) { x.stopPropagation(); UI.konfirmasi('Batalkan pengajuan yang sudah disetujui?', 'Saldo cuti dan catatan absensi akan dikembalikan.', { alasan: 'Alasan pembatalan', bahaya: true, tombol: 'Batalkan' }).then(function (a) { if (a) T('cuti.batal', { id: b.dataset.batalhr, catatan: a }).catch(UI.galat); }); });
    ctx.on('#tblC tbody tr[data-id]', 'click', function (x, tr) { if (x.target.closest('button,a')) return; var r = cari(tr.dataset.id); if (r) Cuti.detail(r); });
  },
  detail: function (r) {
    var langkah = [['Diajukan', r.created_at, true], ['Persetujuan Atasan', r.tgl_approver_1, !!r.tgl_approver_1, r.id_approver_1], ['Persetujuan HR', r.tgl_approver_2, !!r.tgl_approver_2, r.id_approver_2]];
    var isi = '<div class="tumpuk">' + UI.orang(r.nama || Sesi.me.nama, (r.jabatan || '') + (r.departemen ? ' · ' + r.departemen : ''), r.foto_url) +
      '<dl class="dl">' + [['Jenis', e(r.jenis) + ' (' + e(r.kategori) + ')'], ['Tanggal', r.kategori === 'Lembur' ? F.tgl(r.tgl_mulai) + ', ' + e(r.jam_mulai) + '–' + e(r.jam_selesai) : F.tgl(r.tgl_mulai) + (r.tgl_selesai !== r.tgl_mulai ? ' s.d. ' + F.tgl(r.tgl_selesai) : '')], ['Durasi', r.kategori === 'Lembur' ? r.durasi_jam_lembur + ' jam' : r.durasi_hari + ' hari kerja'], ['Alasan', e(r.alasan)], ['Status', UI.status(r.status)]].concat(r.catatan_penolakan ? [['Catatan', e(r.catatan_penolakan)]] : []).concat(r.lampiran_url ? [['Lampiran', '<a href="' + e(r.lampiran_url) + '" target="_blank" rel="noopener">' + ikon('file', 's') + ' Lihat lampiran</a>']] : []).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>' +
      '<div class="langkah tegak">' + langkah.map(function (l) { var tolak = r.status === 'Ditolak' && !l[2] && langkah.filter(function (y) { return y[2]; }).length === langkah.indexOf(l); return '<div class="lk ' + (l[2] ? 'selesai' : tolak ? 'gagal' : '') + '"><i>' + (l[2] ? ikon('check', 's') : '') + '</i><div><b>' + l[0] + '</b><small class="redup" style="display:block">' + (l[2] ? F.waktu(l[1]) + (l[3] ? ' · ' + e(l[3]) : '') : tolak ? 'Ditolak' : r.status === 'Dibatalkan' ? 'Dibatalkan' : 'Menunggu') + '</small></div></div>'; }).join('') + '</div></div>';
    UI.modal({ judul: 'Detail Pengajuan', ukuran: 'sempit', isi: isi });
  },
  timMingguIni: function (ctx, w, rows) {
    var d = new Date(), sen = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7), ymd = function (x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }, a = ymd(sen), z = ymd(new Date(sen.getFullYear(), sen.getMonth(), sen.getDate() + 6));
    var ini = rows.filter(function (r) { return r.tgl_mulai <= z && r.tgl_selesai >= a; }).sort(function (x, y) { return x.tgl_mulai < y.tgl_mulai ? -1 : 1; });
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h3>Kalender Cuti Tim</h3><p>Anggota yang sedang cuti minggu ini</p></div><span class="lencana w-teal">' + F.tglP(a) + ' – ' + F.tglP(z) + '</span></div><div class="tumpuk">' + (ini.length ? ini.map(function (r) { return '<div class="baris antara tim-cuti"><div class="isi-penuh" style="min-width:0">' + UI.orang(r.nama, (r.departemen || '') + ' • ' + r.jenis, r.foto_url) + '</div><span class="lencana w-' + (/^Menunggu/.test(r.status) ? 'kuning' : 'biru') + '">' + (r.tgl_mulai === r.tgl_selesai ? F.tglP(r.tgl_mulai) : String(+r.tgl_mulai.slice(8)) + '–' + F.tglP(r.tgl_selesai)) + '</span></div>'; }).join('') : UI.kosong('Tidak ada yang cuti minggu ini', '', 'calendar')) + '</div><a class="btn teks kecil" href="#/cuti?tab=kalender" style="margin-top:8px">Lihat kalender lengkap ›</a></div>';
  },
  kalender: function (ctx, w, rows) {
    var st = ctx.st, bln = st.bulanKal || F.ym(), awal = new Date(bln + '-01T00:00:00'), h1 = (awal.getDay() + 6) % 7, jml = new Date(awal.getFullYear(), awal.getMonth() + 1, 0).getDate(), hi = F.hariIni();
    var sel = ''; for (var i = 0; i < h1; i++) sel += '<div class="hr kosong"></div>';
    for (var d = 1; d <= jml; d++) {
      var t = bln + '-' + String(d).padStart(2, '0'), dw = (h1 + d - 1) % 7, ada = rows.filter(function (r) { return r.tgl_mulai <= t && r.tgl_selesai >= t; });
      sel += '<div class="hr isi' + (t === hi ? ' ini' : '') + (dw >= 5 ? ' libur' : '') + '"><span>' + d + '</span>' + ada.slice(0, 3).map(function (r) { return '<em title="' + e(r.nama + ' · ' + r.jenis + ' (' + r.status + ')') + '" style="--w:' + (WARNA_KAT[r.kategori] || '#5B6B7B') + (/^Menunggu/.test(r.status) ? ';opacity:.55' : '') + '">' + e(String(r.nama).split(' ')[0]) + '</em>'; }).join('') + (ada.length > 3 ? '<small class="redup">+' + (ada.length - 3) + ' lagi</small>' : '') + '</div>';
    }
    w.innerHTML = '<div class="g21"><div class="kartu"><div class="kartu-kepala wrap"><div><h3>' + F.bulan(bln) + '</h3><p>Cuti/izin tim yang disetujui (pudar = masih menunggu).</p></div><div class="baris"><button class="ikon-btn" data-geser="-1" aria-label="Bulan sebelumnya">' + ikon('chevron-left') + '</button><button class="btn dua kecil" data-geser="0">Bulan ini</button><button class="ikon-btn" data-geser="1" aria-label="Bulan berikutnya">' + ikon('chevron-right') + '</button></div></div><div class="kalender lebar">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<div class="nh">' + x + '</div>'; }).join('') + sel + '</div>' +
      '<div class="baris wrap kecil" style="gap:14px;margin-top:12px">' + Object.keys(WARNA_KAT).filter(function (k) { return k !== 'Lembur'; }).map(function (k) { return '<span class="baris"><i class="dot" style="background:' + WARNA_KAT[k] + '"></i>' + k + '</span>'; }).join('') + '</div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Daftar Bulan Ini</h3><span class="lencana w-teal">' + rows.length + '</span></div><div class="daftar-baris">' + (rows.length ? U_urut(rows).map(function (r) { return '<div class="baris antara"><div class="isi-penuh">' + UI.orang(r.nama, r.jenis + ' · ' + F.tglP(r.tgl_mulai) + (r.tgl_selesai !== r.tgl_mulai ? ' – ' + F.tglP(r.tgl_selesai) : ''), r.foto_url) + '</div>' + UI.status(r.status) + '</div>'; }).join('') : UI.kosong('Tidak ada cuti bulan ini', '', 'calendar')) + '</div></div></div>';
    ctx.on('[data-geser]', 'click', function (x, b) { var n = +b.dataset.geser; st.bulanKal = n ? F.tambahBulan(bln, n) : F.ym(); Router.tampilkan({ diam: true }); });
    function U_urut(a) { return a.slice().sort(function (x, y) { return x.tgl_mulai < y.tgl_mulai ? -1 : 1; }); }
  },
  saldo: function (ctx, w, rows) {
    var st = ctx.st, th = +(st.tahun || new Date().getFullYear()), jenis = Sesi.boot.master.jenisCuti || [];
    w.innerHTML = '<div class="g21"><div><div class="kartu tipis jarak"><div class="saring"><select class="isian" id="thSaldo" style="flex:0 1 140px">' + [th - 1, th, th + 1].map(function (y) { return '<option' + (y === th ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select><div class="cari"><span>' + ikon('search', 's') + '</span><input class="isian" id="qSaldo" placeholder="Cari karyawan…"></div><button class="btn dua" id="eksporSaldo" style="flex:0 0 auto">' + ikon('excel', 's') + ' Excel</button></div></div><div class="kartu nol" id="tblS"></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><div><h3>Jenis Pengajuan</h3><p>Kategori, jatah, dan aturan lampiran.</p></div><button class="btn kecil" data-jenis="">' + ikon('plus', 's') + ' Jenis</button></div><div class="daftar-baris">' + jenis.map(function (j) { return '<div class="baris antara"><div><span class="baris"><i class="dot" style="background:' + (WARNA_KAT[j.kategori] || '#5B6B7B') + '"></i><b>' + e(j.nama) + '</b></span><div class="redup kecil">' + e(j.kategori) + (Number(j.jatah_default) ? ' · jatah ' + j.jatah_default + ' hari' : '') + (j.potong_saldo === 'Ya' ? ' · potong saldo' : '') + (j.butuh_lampiran === 'Ya' ? ' · lampiran' + (Number(j.batas_hari_lampiran) ? ' > ' + j.batas_hari_lampiran + ' hari' : '') : '') + '</div></div><button class="ikon-btn" data-jenis="' + e(j.id) + '">' + ikon('edit', 's') + '</button></div>'; }).join('') + '</div></div></div>';
    var gambar = function () { $('#tblS', ctx.el).innerHTML = Tabel.gambar({ id: 'ts', idKey: 'id_karyawan', baris: rows, per: 15, satuan: 'karyawan', cari: ['nama', 'nip', 'departemen'], urutAwal: 'nama', kolom: [{ k: 'nama', l: 'Karyawan', utama: true, f: function (r) { return '<b>' + e(r.nama) + '</b><small class="redup" style="display:block">' + e(r.nip + ' · ' + r.departemen) + '</small>'; } }, { k: 'jatah', l: 'Jatah', cls: 'c' }, { k: 'carry_over', l: 'Carry-over', cls: 'c', f: function (r) { return r.carry_over || 0; } }, { k: 'terpakai', l: 'Terpakai', cls: 'c' }, { k: 'sisa', l: 'Sisa', cls: 'c', f: function (r) { return r.sisa === '' ? '<span class="redup">belum dibuat</span>' : '<b class="mono" style="color:' + (r.sisa <= 2 ? 'var(--merah)' : 'var(--teal)') + '">' + r.sisa + '</b>'; } }], aksi: function (r) { return '<button class="ikon-btn" data-saldo="' + e(r.id_karyawan) + '" title="Ubah saldo">' + ikon('edit', 's') + '</button>'; } }, st); };
    gambar(); Tabel.pasang(ctx, 'ts', gambar); Tabel.cari(ctx, 'ts', $('#qSaldo', ctx.el), gambar);
    $('#thSaldo', ctx.el).onchange = function (x) { st.tahun = x.target.value; Router.tampilkan({ diam: true }); };
    $('#eksporSaldo', ctx.el).onclick = function () { Berkas.xlsx([{ nama: 'Saldo ' + th, kolom: ['NIP', 'Nama', 'Departemen', 'Tahun', 'Jatah', 'Carry-over', 'Terpakai', 'Sisa'], baris: rows.map(function (r) { return [r.nip, r.nama, r.departemen, r.tahun, r.jatah, r.carry_over, r.terpakai, r.sisa]; }) }], 'Saldo_Cuti_' + th); };
    ctx.on('[data-saldo]', 'click', function (x, b) { var r = rows.filter(function (y) { return y.id_karyawan === b.dataset.saldo; })[0]; UI.modalForm({ judul: 'Ubah Saldo Cuti', sub: r.nama + ' · ' + th, ukuran: 'sempit', data: r, bidang: [{ k: 'jatah', label: 'Jatah (hari)', tipe: 'number', min: 0, wajib: true }, { k: 'carry_over', label: 'Carry-over (hari)', tipe: 'number', min: 0 }], atas: '<p class="redup kecil" style="margin-top:0">Terpakai ' + r.terpakai + ' hari. Sisa dihitung ulang otomatis. Perubahan tercatat di Audit Log.</p>', kirim: function (v) { return T('cuti.saldoSimpan', { id_karyawan: r.id_karyawan, tahun: th, jatah: v.jatah, carry_over: v.carry_over }); } }); });
    ctx.on('[data-jenis]', 'click', function (x, b) { var d = jenis.filter(function (j) { return j.id === b.dataset.jenis; })[0] || { kategori: 'Cuti', potong_saldo: 'Tidak', butuh_lampiran: 'Tidak' }; UI.modalForm({ judul: d.id ? 'Ubah Jenis' : 'Tambah Jenis Pengajuan', ukuran: 'sempit', data: d, bidang: [{ k: 'id', tipe: 'hidden' }, { k: 'nama', label: 'Nama', wajib: true, penuh: true }, { k: 'kategori', label: 'Kategori', tipe: 'select', opsi: ['Cuti', 'Izin', 'Sakit', 'Lembur'], kosong: false }, { k: 'jatah_default', label: 'Jatah default (hari)', tipe: 'number', min: 0 }, { k: 'potong_saldo', label: 'Potong saldo tahunan', tipe: 'select', opsi: ['Ya', 'Tidak'], kosong: false }, { k: 'butuh_lampiran', label: 'Wajib lampiran', tipe: 'select', opsi: ['Ya', 'Tidak'], kosong: false }, { k: 'batas_hari_lampiran', label: 'Lampiran wajib bila lebih dari (hari)', tipe: 'number', min: 0, bantu: '0 = selalu wajib' }, { k: 'aktif', label: 'Status', tipe: 'select', opsi: [['Ya', 'Aktif'], ['Tidak', 'Nonaktif']], kosong: false }], kirim: function (v) { delete v._berkas; return T('cuti.jenisSimpan', v).then(function () { return API.panggil('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); }); }); } }); });
  }
};
