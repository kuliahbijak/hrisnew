/* HR-Core · Penggajian: periode, proses batch, alur Draft → Terverifikasi → Final → Terbit, rincian + anomali, slip PDF, komponen, kasbon, parameter pajak/BPJS; rute "slip" untuk karyawan */
var ALUR_PAY = ['Draft', 'Terverifikasi', 'Final', 'Terbit'];
Router.daftar('payroll', {
  judul: 'Penggajian', kerangka: 'tabel',
  muat: function (q) {
    var t = q.tab || 'rincian', s = HST.payroll || {};
    if (t === 'komponen') return [['pay.komponen', {}]];
    if (t === 'kasbon') return [['pay.kasbon', {}]];
    if (t === 'parameter') return [['pay.parameter', {}]];
    return [['pay.periode', {}]].concat(s.per ? [['pay.rekap', { id: s.per }]] : []);
  },
  render: function (ctx) {
    var tab = ctx.q.tab || 'rincian', st = ctx.st;
    return Promise.all(this.muat(ctx.q).map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (tab !== 'rincian') return h;
      var per = h[0]; if (!per.length) return [per, null];
      if (!st.per || !per.some(function (p) { return p.id === st.per; })) st.per = (per.filter(function (p) { return p.ringkas && p.ringkas.karyawan; })[0] || per[0]).id;      // utamakan periode yang sudah berisi data
      return Q('pay.rekap', { id: st.per }).then(function (r) { return [per, r]; });
    }).then(function (h) {
      if (ctx.basi()) return;
      var per = tab === 'rincian' ? h[0] : null;
      ctx.el.innerHTML = '<div class="judul-hal"><div><h2>Penggajian Bulanan</h2><p>Kelola perhitungan gaji pokok, tunjangan, lembur, BPJS, serta PPh 21 karyawan secara akurat.</p></div><div class="baris">' +
        (per ? (per.length ? '<label class="pilih-ikon">' + ikon('calendar', 's') + '<select class="isian" id="pilihPer">' + per.map(function (p) { return '<option value="' + e(p.id) + '"' + (p.id === st.per ? ' selected' : '') + '>' + e(p.label) + '</option>'; }).join('') + '</select></label>' : '') + '<button class="btn dua" id="btnPerBaru">' + ikon('plus', 's') + ' Periode</button>' + (h[1] && h[1].periode.status === 'Draft' ? '<button class="btn" id="btnProses">' + ikon('play', 's') + ' Proses Payroll</button>' : '') : '') + '</div></div>' +
        UI.tab([['rincian', 'Rincian Gaji'], ['komponen', 'Komponen Gaji'], ['kasbon', 'Kasbon'], ['parameter', 'Parameter Pajak & BPJS']], tab) + '<div id="wadah"></div>';
      var w = $('#wadah', ctx.el);
      if (tab === 'komponen') Pay.komponen(ctx, w, h[0]); else if (tab === 'kasbon') Pay.kasbon(ctx, w, h[0]); else if (tab === 'parameter') Pay.parameter(ctx, w, h[0]); else Pay.rincian(ctx, w, h[1]);
      ctx.on('[data-tab]', 'click', function (x, b) { Router.setQ({ tab: b.dataset.tab, k: '' }); Router.tampilkan({ diam: true }); });
      var pp = $('#pilihPer', ctx.el); if (pp) pp.onchange = function () { st.per = pp.value; Router.tampilkan({ diam: true }); };
      var pb = $('#btnPerBaru', ctx.el); if (pb) pb.onclick = function () { Pay.periodeBaru(per); };
      var bp = $('#btnProses', ctx.el); if (bp) bp.onclick = function () { Pay.proses(h[1].periode); };
    });
  }
});
var Pay = {
  periodeBaru: function (per) {
    var ada = {}; (per || []).forEach(function (p) { ada[p.tahun + '-' + String(p.bulan).padStart(2, '0')] = 1; });
    var ym = F.ym(); while (ada[ym]) ym = F.tambahBulan(ym, 1);
    UI.modalForm({ judul: 'Buat Periode Payroll', ukuran: 'sempit', tombol: 'Buat', data: { bulan: ym }, bidang: [{ k: 'bulan', label: 'Bulan', tipe: 'month', wajib: true, penuh: true }], kirim: function (v) { var p = v.bulan.split('-'); return API.panggil('pay.periodeBuat', { tahun: +p[0], bulan: +p[1] }).then(function (r) { HST.payroll = HST.payroll || {}; HST.payroll.per = r.id; Router.muatUlang(); }); } });
  },
  /* proses batch: memanggil pay.proses berulang sampai selesai, dengan progres */
  proses: function (per) {
    var m = UI.modal({ judul: 'Memproses Payroll', sub: per.label, ukuran: 'sempit', kaki: false, isi: '<p class="redup" style="margin-top:0">Menghitung absensi, lembur, BPJS, PPh 21 TER, dan kasbon per batch. Jangan tutup halaman ini.</p><div class="progres" style="height:10px"><i id="barPay" style="width:0%"></i></div><div class="baris antara kecil" style="margin-top:8px"><span id="teksPay">Menyiapkan…</span><b class="mono" id="pctPay">0%</b></div>' });
    var jalan = function (mulai) {
      return API.panggil('pay.proses', { id: per.id, mulai: mulai }, { senyap: true, diam: true }).then(function (r) {
        $('#barPay', m.el).style.width = r.progres + '%'; $('#pctPay', m.el).textContent = r.progres + '%'; $('#teksPay', m.el).textContent = Math.min(r.mulai_berikut, r.total) + ' dari ' + r.total + ' karyawan';
        return r.selesai ? r : jalan(r.mulai_berikut);
      });
    };
    Muat.mulai();
    jalan(0).then(function (r) { Muat.selesai(); m.tutup(); UI.toast('Payroll ' + per.label + ' selesai diproses (' + r.total + ' karyawan).', 'sukses'); Router.muatUlang(); }, function (er) { Muat.selesai(); m.tutup(); UI.galat(er); Router.muatUlang(); });
  },
  /* pembuatan slip PDF: antre lalu kuras per 6 slip */
  kurasSlip: function (label) {
    var m = UI.modal({ judul: 'Menerbitkan Slip Gaji', sub: label, ukuran: 'sempit', kaki: false, isi: '<p class="redup" style="margin-top:0">Membuat PDF dari template Google Docs, menyimpan ke folder karyawan, lalu mengirim email (bila aktif).</p><div class="progres" style="height:10px"><i id="barSl" style="width:3%"></i></div><div class="baris antara kecil" style="margin-top:8px"><span id="teksSl">Memulai…</span><button class="btn teks kecil" data-tutup>Lanjut di latar</button></div>' });
    var total = 0, selesai = 0, stop = false; m.el.addEventListener('click', function (x) { if (x.target.closest('[data-tutup]')) stop = true; });
    var putar = function () {
      if (stop) return Promise.resolve();
      return API.panggil('pay.slipProses', {}, { senyap: true, diam: true }).then(function (r) {
        selesai += r.berhasil; if (!total) total = r.sisa + r.diproses; var pc = total ? Math.round((total - r.sisa) / total * 100) : 100;
        if ($('#barSl', m.el)) { $('#barSl', m.el).style.width = Math.max(3, pc) + '%'; $('#teksSl', m.el).textContent = selesai + ' slip dibuat · sisa ' + r.sisa + (r.galat.length ? ' · galat: ' + r.galat[0] : ''); }
        if (r.sisa > 0 && r.diproses > 0) return putar();
      });
    };
    putar().then(function () { m.tutup(); if (!stop) UI.toast(selesai + ' slip gaji terbit.', 'sukses'); Router.muatUlang(); }, function (er) { m.tutup(); UI.galat(er); Router.muatUlang(); });
  },
  potongan: function (r) { return (+r.bpjs_karyawan || 0) + (+r.pph21 || 0) + (+r.potongan_kasbon || 0) + (+r.potongan_terlambat || 0) + (+r.potongan_alpa || 0); },
  tunjangan: function (r) { return (+r.total_tunjangan || 0) + (+r.uang_makan || 0) + (+r.uang_transport || 0); },
  rincian: function (ctx, w, d) {
    if (!d) { w.innerHTML = '<div class="kartu">' + UI.kosong('Belum ada periode payroll', 'Klik "+ Periode" untuk membuat periode bulan ini, lalu proses payroll.', 'wallet') + '</div>'; return; }
    var p = d.periode, r = d.ringkas, rl = d.ringkasLalu, st = ctx.st, idx = ALUR_PAY.indexOf(p.status), delta = rl && rl.biaya && r.biaya ? (r.biaya - rl.biaya) / rl.biaya * 100 : null;
    var tombol = { Draft: (r.karyawan && +p.progres >= 100 ? '<button class="btn" data-status="Terverifikasi">' + ikon('check-circle', 's') + ' Verifikasi</button>' : ''), Terverifikasi: '<button class="btn dua" data-status="Draft">Kembalikan ke Draft</button><button class="btn" data-status="Final">' + ikon('lock', 's') + ' Finalkan</button>', Final: '<button class="btn" id="btnTerbit">' + ikon('pdf', 's') + ' Terbitkan Slip PDF</button>', Terbit: r.slipTerbit < r.karyawan ? '<button class="btn muda" id="btnKuras">' + ikon('refresh', 's') + ' Lanjutkan pembuatan slip (' + (r.karyawan - r.slipTerbit) + ')</button>' : '<span class="lencana w-hijau">' + ikon('check', 's') + ' ' + r.slipTerbit + ' slip terbit</span>' }[p.status];
    w.innerHTML = '<div class="kartu tipis jarak"><div class="langkah">' + ALUR_PAY.map(function (s, i) { return (i ? '<div class="garis' + (i <= idx ? ' selesai' : '') + '"></div>' : '') + '<div class="l' + (i < idx || (i === idx && s === 'Terbit') ? ' selesai' : i === idx ? ' aktif' : '') + '"><span class="no">' + (i < idx || (i === idx && s === 'Terbit') ? ikon('check', 's') : i + 1) + '</span><div><small>Tahap ' + (i + 1) + (i === idx ? ' • Aktif' : '') + '</small><b>' + s + '</b></div></div>'; }).join('') + '</div></div>' +
      (p.status === 'Draft' && +p.progres < 100 ? '<div class="info-kotak kuning jarak" style="margin-top:0">' + ikon('info', 's') + ' ' + (+p.progres ? 'Proses berhenti di ' + p.progres + '%. Klik "Proses Payroll" untuk melanjutkan dari awal.' : 'Periode masih kosong. Klik <b>Proses Payroll</b> untuk menghitung gaji seluruh karyawan aktif.') + '</div>' : '') +
      '<div class="g3 jarak">' + UI.kpi({ label: 'Total Biaya Payroll', nilai: F.rp(r.biaya), tren: delta == null ? null : delta, trenTeks: delta == null ? '' : (delta >= 0 ? '+' : '') + F.persen(delta) + ' dari ' + (rl ? 'bulan lalu' : ''), trenJenis: 'netral', warna: 'teal', ikon: 'wallet' }) + UI.kpi({ label: 'Total Karyawan Diproses', nilai: F.angka(r.karyawan), sub: (+p.progres || 0) + '% diproses' + (r.anomali ? ' · ' + r.anomali + ' anomali' : ''), subJenis: r.anomali ? 'turun' : 'naik', warna: 'teal', ikon: 'users' }) + UI.kpi({ label: 'Total Potongan', nilai: F.rp(r.potongan + r.pph), sub: 'BPJS ' + F.rpS(r.bpjsKry) + ' · PPh 21 ' + F.rpS(r.pph), warna: 'teal', ikon: 'file-text' }) + '</div>' +
      '<div class="kartu nol"><div class="kartu-kepala wrap" style="padding:20px 20px 12px"><div><h3>Rincian Gaji Karyawan</h3><p>Periode ' + e(p.label) + ' beserta deteksi anomali otomatis (perubahan &gt; batas % dari bulan lalu).</p></div><div class="baris wrap">' + (tombol || '') + '<button class="btn dua" id="eksporPay">' + ikon('excel', 's') + ' Excel</button></div></div>' +
      '<div class="saring" style="padding:0 20px 12px"><div class="cari"><span>' + ikon('search', 's') + '</span><input class="isian" id="qPay" placeholder="Cari nama, NIP, departemen…"></div><label class="baris kecil" style="flex:0 0 auto"><input type="checkbox" id="hanyaAnom"' + (st.anom ? ' checked' : '') + '> Hanya anomali</label></div><div id="tblPay"></div></div>';
    var data = function () { return d.rows.filter(function (x) { return !st.anom || x.anomali; }); };
    var gambar = function () { $('#tblPay', ctx.el).innerHTML = Tabel.gambar({ id: 'tpy', baris: data(), per: 15, satuan: 'karyawan', cari: ['nama', 'nip', 'departemen', 'jabatan'], klikBaris: true, kelasBaris: function (x) { return x.anomali ? 'anomali' : ''; },
      kolom: [{ k: 'nama', l: 'Nama / NIP', utama: true, f: function (x) { return UI.orang(x.nama, 'NIP: ' + x.nip + ' • ' + x.jabatan, x.foto_url); } }, { k: 'gaji_pokok', l: 'Gaji Pokok', cls: 'ka mono', nilai: function (x) { return +x.gaji_pokok; }, f: function (x) { return F.rp(x.gaji_pokok); } }, { k: 'tunj', l: 'Tunjangan', cls: 'ka mono', nilai: Pay.tunjangan, f: function (x) { return F.rp(Pay.tunjangan(x)); } }, { k: 'upah_lembur', l: 'Lembur', cls: 'ka mono', nilai: function (x) { return +x.upah_lembur; }, f: function (x) { return '<span style="color:' + (+x.upah_lembur ? (x.anomali ? '#C47F08' : 'inherit') : 'var(--teks-2)') + '">' + F.rp(x.upah_lembur) + '</span>' + (+x.jam_lembur ? '<small class="redup" style="display:block">' + x.jam_lembur + ' jam</small>' : ''); } }, { k: 'pot', l: 'Potongan (BPJS & PPh 21)', cls: 'ka mono', nilai: Pay.potongan, f: function (x) { return '<span style="color:var(--merah)">-' + F.rp(Pay.potongan(x)).replace('Rp ', 'Rp ') + '</span><small class="redup" style="display:block">TER ' + e(x.kategori_ter) + ' ' + String(x.tarif_ter).replace('.', ',') + '%</small>'; } }, { k: 'gaji_bersih', l: 'Gaji Bersih', cls: 'ka mono', nilai: function (x) { return +x.gaji_bersih; }, f: function (x) { return '<b>' + F.rp(x.gaji_bersih) + '</b>'; } }, { k: 'anomali', l: 'Status', f: function (x) { return x.anomali ? '<span class="lencana w-kuning" title="' + e(x.anomali) + '">' + ikon('alert', 's') + ' Anomali <small>(' + e(x.anomali.replace(' dari bulan lalu', '')) + ')</small></span>' : '<span style="color:var(--hijau);font-weight:600;font-size:13px">' + (idx >= 1 ? 'Terverifikasi' : 'Dihitung') + '</span>'; } }],
      aksi: function (x) { return (x.status_slip ? '<span title="Slip: ' + e(x.status_slip) + '">' + UI.status(x.status_slip, x.status_slip === 'Gagal' ? 'merah' : x.status_slip === 'Antri' ? 'kuning' : 'hijau') + '</span> ' : '') + '<button class="ikon-btn" data-rinci="' + e(x.id) + '" title="Rincian">' + ikon('file-text', 's') + '</button>'; } }, st); };
    gambar(); Tabel.pasang(ctx, 'tpy', gambar); Tabel.cari(ctx, 'tpy', $('#qPay', ctx.el), gambar);
    $('#hanyaAnom', ctx.el).onchange = function (x) { st.anom = x.target.checked; gambar(); };
    var cari = function (id) { return d.rows.filter(function (x) { return x.id === id; })[0]; };
    ctx.on('[data-rinci]', 'click', function (x, b) { x.stopPropagation(); Pay.detail(cari(b.dataset.rinci), p); });
    ctx.on('#tblPay tbody tr[data-id]', 'click', function (x, tr) { if (!x.target.closest('button,a')) Pay.detail(cari(tr.dataset.id), p); });
    ctx.on('[data-status]', 'click', function (x, b) {
      var s = b.dataset.status, pesan = { Terverifikasi: 'Tandai rincian ' + p.label + ' sudah diperiksa. Masih bisa dikembalikan ke Draft.', Draft: 'Kembalikan ke Draft untuk memproses ulang atau mengoreksi.', Final: '<b>Periode akan dikunci</b> dan potongan kasbon diterapkan ke saldo kasbon. Tidak bisa dikembalikan.' }[s];
      UI.konfirmasi('Ubah status ke ' + s + '?', pesan, { tombol: s === 'Final' ? 'Ya, finalkan' : 'Lanjutkan', bahaya: s === 'Final' }).then(function (ok) { if (ok) T('pay.status', { id: p.id, status: s }).catch(UI.galat); });
    });
    var bt = $('#btnTerbit', ctx.el); if (bt) bt.onclick = function () { UI.konfirmasi('Terbitkan slip gaji?', r.karyawan + ' slip PDF dibuat dari template Docs dan dikirim ke karyawan' + (Sesi.boot.setelan && Sesi.boot.setelan.SLIP_EMAIL === 'Tidak' ? '' : ' (email)') + '. Karyawan bisa melihatnya di menu Slip Gaji.', { tombol: 'Terbitkan' }).then(function (ok) { if (!ok) return; API.panggil('pay.terbit', { id: p.id }).then(function () { Pay.kurasSlip(p.label); }, UI.galat); }); };
    var bk = $('#btnKuras', ctx.el); if (bk) bk.onclick = function () { Pay.kurasSlip(p.label); };
    $('#eksporPay', ctx.el).onclick = function () {
      Q('pay.ekspor', { id: p.id }, { paksa: true }).then(function (rows) {
        Berkas.xlsx([{ nama: 'Rekap ' + p.label, kolom: ['NIP', 'Nama', 'Departemen', 'Jabatan', 'PTKP', 'Hari Kerja', 'Hadir', 'Alpa', 'Menit Terlambat', 'Jam Lembur', 'Gaji Pokok', 'Tunj. Tetap', 'Tunj. Tidak Tetap', 'Uang Makan', 'Uang Transport', 'Upah Lembur', 'Bruto', 'Pot. Terlambat', 'Pot. Alpa', 'Pot. Kasbon', 'BPJS Kes (Kry)', 'BPJS TK (Kry)', 'BPJS Kes (Prs)', 'BPJS TK (Prs)', 'Kategori TER', 'Tarif TER %', 'PPh 21', 'Gaji Bersih', 'Anomali'], baris: rows.map(function (x) { return [x.nip, x.nama, x.departemen, x.jabatan, x.status_ptkp, x.hari_kerja, x.hari_hadir, x.hari_alpa, x.menit_terlambat, x.jam_lembur, x.gaji_pokok, x.tunjangan_tetap, x.tunjangan_tidak_tetap, x.uang_makan, x.uang_transport, x.upah_lembur, x.bruto, x.potongan_terlambat, x.potongan_alpa, x.potongan_kasbon, x.bpjs_kes_kry, x.bpjs_tk_kry, x.bpjs_kes_prs, x.bpjs_tk_prs, x.kategori_ter, x.tarif_ter, x.pph21, x.gaji_bersih, x.anomali]; }) },
          { nama: 'Transfer Bank', kolom: ['Nama Rekening', 'Bank', 'No Rekening', 'Jumlah', 'Keterangan'], baris: rows.map(function (x) { return [x.nama_rekening, x.bank, x.no_rekening, x.gaji_bersih, 'Gaji ' + p.label]; }) }], 'Payroll_' + p.tahun + '_' + String(p.bulan).padStart(2, '0'));
      }, UI.galat);
    };
  },
  baris: function (l, v, cls) { return '<div class="baris antara" style="padding:6px 0;border-bottom:1px dashed var(--garis)"><span class="' + (cls || '') + '">' + l + '</span><b class="mono ' + (cls || '') + '">' + v + '</b></div>'; },
  rincianHtml: function (x) {
    var B = Pay.baris;
    return '<div class="g2" style="gap:18px"><div><h4 style="margin:0 0 6px;color:var(--hijau)">Pendapatan</h4>' + B('Gaji pokok', F.rp(x.gaji_pokok)) + B('Tunjangan tetap', F.rp(x.tunjangan_tetap)) + B('Tunjangan tidak tetap', F.rp(x.tunjangan_tidak_tetap)) + B('Uang makan', F.rp(x.uang_makan)) + B('Uang transport', F.rp(x.uang_transport)) + B('Upah lembur (' + (x.jam_lembur || 0) + ' jam)', F.rp(x.upah_lembur)) + B('<b>Bruto</b>', F.rp(x.bruto)) + '</div>' +
      '<div><h4 style="margin:0 0 6px;color:var(--merah)">Potongan</h4>' + B('BPJS Kesehatan (1%)', F.rp(x.bpjs_kes_kry)) + B('BPJS TK (JHT 2% + JP 1%)', F.rp(x.bpjs_tk_kry)) + B('PPh 21 (TER ' + e(x.kategori_ter) + ' ' + String(x.tarif_ter).replace('.', ',') + '%)', F.rp(x.pph21)) + B('Keterlambatan (' + (x.menit_terlambat || 0) + ' mnt)', F.rp(x.potongan_terlambat)) + B('Alpa (' + (x.hari_alpa || 0) + ' hari)', F.rp(x.potongan_alpa)) + B('Kasbon', F.rp(x.potongan_kasbon)) + B('<b>Total potongan</b>', F.rp(Pay.potongan(x))) + '</div></div>' +
      '<div class="info-kotak hijau baris antara" style="font-size:15px"><span>Gaji bersih diterima</span><b class="mono" style="font-size:20px">' + F.rp(x.gaji_bersih) + '</b></div>' +
      '<div class="redup kecil" style="margin-top:10px">Kehadiran: ' + (x.hari_hadir || 0) + ' dari ' + (x.hari_kerja || 0) + ' hari kerja. Ditanggung perusahaan: BPJS Kes ' + F.rp(x.bpjs_kes_prs) + ', BPJS TK ' + F.rp(x.bpjs_tk_prs) + '.</div>';
  },
  detail: function (x, p) {
    var l = UI.laci({ judul: x.nama, sub: 'NIP ' + x.nip + ' · ' + x.jabatan + ' · ' + p.label, isi: (x.anomali ? '<div class="info-kotak kuning" style="margin-top:0">' + ikon('alert', 's') + ' ' + e(x.anomali) + (x.bersih_lalu != null ? ' (bulan lalu ' + F.rp(x.bersih_lalu) + ')' : '') + '</div>' : '') + Pay.rincianHtml(x),
      kaki: (p.status === 'Draft' ? '<button class="btn dua" id="koreksiPay">' + ikon('edit', 's') + ' Koreksi</button>' : '') + (x.status_slip === 'Gagal' || x.status_slip === 'Dibuat' || x.status_slip === 'Terkirim' ? '<button class="btn dua" id="ulangSlip">' + ikon('refresh', 's') + ' Buat ulang slip</button>' : '') + '<a class="btn" href="#/slip/' + e(x.id) + '">' + ikon('eye', 's') + ' Lihat Slip</a>' });
    var k = $('#koreksiPay', l.el); if (k) k.onclick = function () { UI.modalForm({ judul: 'Koreksi Manual', sub: x.nama + ' · tercatat di Audit Log', ukuran: 'sempit', data: x, bidang: [{ k: 'tunjangan_tidak_tetap', label: 'Tunjangan tidak tetap', tipe: 'number', min: 0 }, { k: 'potongan_kasbon', label: 'Potongan kasbon', tipe: 'number', min: 0 }, { k: 'pph21', label: 'PPh 21', tipe: 'number', min: 0 }, { k: 'alasan', label: 'Alasan koreksi', tipe: 'textarea', wajib: true, penuh: true }], kirim: function (v) { delete v._berkas; v.id = x.id; return T('pay.koreksi', v).then(function () { l.tutup(); }); } }); };
    var u = $('#ulangSlip', l.el); if (u) u.onclick = function () { API.panggil('pay.slipUlang', { id: x.id }).then(function () { l.tutup(); Pay.kurasSlip(p.label); }, UI.galat); };
    $('a.btn', l.el).addEventListener('click', function () { l.tutup(); });
  },
  komponen: function (ctx, w, rows) {
    var st = ctx.st, kosong = rows.filter(function (r) { return !r.ada || !+r.gaji_pokok; }).length;
    w.innerHTML = (kosong ? '<div class="info-kotak kuning jarak" style="margin-top:0">' + ikon('alert', 's') + ' ' + kosong + ' karyawan belum memiliki komponen gaji. Payroll mereka akan ditandai anomali.</div>' : '') + '<div class="kartu tipis jarak"><div class="saring"><div class="cari"><span>' + ikon('search', 's') + '</span><input class="isian" id="qKomp" placeholder="Cari karyawan…"></div><button class="btn dua" id="imporKomp" style="flex:0 0 auto">' + ikon('upload', 's') + ' Impor Excel</button></div></div><div class="kartu nol" id="tblKomp"></div>';
    var gambar = function () { $('#tblKomp', ctx.el).innerHTML = Tabel.gambar({ id: 'tkm', idKey: 'id_karyawan', baris: rows, per: 15, satuan: 'karyawan', cari: ['nama', 'nip', 'departemen'], urutAwal: 'nama', kolom: [{ k: 'nama', l: 'Karyawan', utama: true, f: function (r) { return '<b>' + e(r.nama) + '</b><small class="redup" style="display:block">' + e(r.nip + ' · ' + r.jabatan + ' · PTKP ' + (r.status_ptkp || 'TK/0')) + '</small>'; } }, { k: 'gaji_pokok', l: 'Gaji Pokok', cls: 'ka mono', f: function (r) { return +r.gaji_pokok ? F.rp(r.gaji_pokok) : '<span class="lencana w-merah">Belum diisi</span>'; } }, { k: 'tunjangan_tetap', l: 'Tunj. Tetap', cls: 'ka mono', f: function (r) { return F.rp(r.tunjangan_tetap); } }, { k: 'tunjangan_tidak_tetap', l: 'Tunj. Tidak Tetap', cls: 'ka mono', f: function (r) { return F.rp(r.tunjangan_tidak_tetap); } }, { k: 'uang_makan_per_hari', l: 'Makan/hari', cls: 'ka mono', f: function (r) { return F.rp(r.uang_makan_per_hari); } }, { k: 'uang_transport_per_hari', l: 'Transport/hari', cls: 'ka mono', f: function (r) { return F.rp(r.uang_transport_per_hari); } }, { k: 'ikut_bpjs_kes', l: 'BPJS', f: function (r) { return (r.ikut_bpjs_kes === 'Ya' ? '<span class="lencana w-hijau">Kes</span> ' : '') + (r.ikut_bpjs_tk === 'Ya' ? '<span class="lencana w-biru">TK</span>' : ''); } }], aksi: function (r) { return '<button class="ikon-btn" data-ubahk="' + e(r.id_karyawan) + '">' + ikon('edit', 's') + '</button>'; } }, st); };
    gambar(); Tabel.pasang(ctx, 'tkm', gambar); Tabel.cari(ctx, 'tkm', $('#qKomp', ctx.el), gambar);
    var ubah = function (idk) { var r = rows.filter(function (x) { return x.id_karyawan === idk; })[0]; if (!r) return; UI.modalForm({ judul: 'Komponen Gaji', sub: r.nama + ' · ' + r.nip, data: r, bidang: [{ k: 'gaji_pokok', label: 'Gaji pokok / bulan', tipe: 'number', min: 0, wajib: true, penuh: true }, { k: 'tunjangan_tetap', label: 'Tunjangan tetap', tipe: 'number', min: 0 }, { k: 'tunjangan_tidak_tetap', label: 'Tunjangan tidak tetap', tipe: 'number', min: 0 }, { k: 'uang_makan_per_hari', label: 'Uang makan / hari hadir', tipe: 'number', min: 0 }, { k: 'uang_transport_per_hari', label: 'Uang transport / hari hadir', tipe: 'number', min: 0 }, { k: 'ikut_bpjs_kes', label: 'Ikut BPJS Kesehatan', tipe: 'select', opsi: ['Ya', 'Tidak'], kosong: false }, { k: 'ikut_bpjs_tk', label: 'Ikut BPJS Ketenagakerjaan', tipe: 'select', opsi: ['Ya', 'Tidak'], kosong: false }], kirim: function (v) { delete v._berkas; v.id_karyawan = idk; return T('pay.komponenSimpan', v); } }); };
    ctx.on('[data-ubahk]', 'click', function (x, b) { ubah(b.dataset.ubahk); });
    if (ctx.q.k) { var kk = ctx.q.k; Router.setQ({ k: '' }); ctx.nanti.push(function () { ubah(kk); }); }
    $('#imporKomp', ctx.el).onclick = function () {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.csv';
      inp.onchange = function () {
        Berkas.bacaTabel(inp.files[0]).then(function (t) {
          var h = t[0].map(function (x) { return String(x).trim().toLowerCase(); }), ix = function (n) { return h.indexOf(n); }, peta = {}; rows.forEach(function (r) { peta[String(r.nip)] = r; });
          var data = t.slice(1).filter(function (r) { return peta[String(r[ix('nip')]).trim()]; }).map(function (r) { var o = { id_karyawan: peta[String(r[ix('nip')]).trim()].id_karyawan }; ['gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'uang_makan_per_hari', 'uang_transport_per_hari', 'ikut_bpjs_kes', 'ikut_bpjs_tk'].forEach(function (f) { if (ix(f) > -1 && r[ix(f)] !== '') o[f] = r[ix(f)]; }); return o; });
          if (!data.length) return UI.toast('Tidak ada baris cocok. Kolom wajib: nip, gaji_pokok (opsional tunjangan_tetap, tunjangan_tidak_tetap, uang_makan_per_hari, uang_transport_per_hari, ikut_bpjs_kes, ikut_bpjs_tk).', 'galat');
          UI.konfirmasi('Impor komponen gaji?', data.length + ' karyawan akan diperbarui.', { tombol: 'Impor' }).then(function (ok) { if (!ok) return; var i = 0; Muat.mulai(); (function lanjut() { if (i >= data.length) { Muat.selesai(); UI.toast(data.length + ' komponen gaji diperbarui.', 'sukses'); Router.muatUlang(); return; } API.panggil('pay.komponenSimpan', data[i++], { diam: true, senyap: true }).then(lanjut, function (er) { Muat.selesai(); UI.galat(er); Router.muatUlang(); }); })(); });
        }, UI.galat);
      };
      inp.click();
    };
  },
  kasbon: function (ctx, w, rows) {
    var aktif = rows.filter(function (r) { return r.status === 'Aktif'; });
    w.innerHTML = '<div class="g3 jarak">' + UI.kpi({ label: 'Kasbon Aktif', nilai: aktif.length, warna: 'kuning', ikon: 'wallet' }) + UI.kpi({ label: 'Total Sisa', nilai: F.rpS(aktif.reduce(function (s, r) { return s + (+r.sisa || 0); }, 0)), warna: 'merah', ikon: 'chart' }) + UI.kpi({ label: 'Cicilan / Bulan', nilai: F.rpS(aktif.reduce(function (s, r) { return s + Math.min(+r.cicilan_per_bulan || 0, +r.sisa || 0); }, 0)), warna: 'teal', ikon: 'calendar' }) + '</div>' +
      '<div class="kartu nol"><div class="kartu-kepala" style="padding:20px 20px 12px"><div><h3>Daftar Kasbon / Pinjaman</h3><p>Cicilan dipotong otomatis saat payroll; saldo berkurang ketika periode difinalkan.</p></div><button class="btn kecil" data-kasbon="">' + ikon('plus', 's') + ' Kasbon</button></div>' + Tabel.gambar({ id: 'tkb', baris: rows, per: 20, satuan: 'kasbon', urutAwal: 'status', kolom: [{ k: 'nama', l: 'Karyawan', utama: true, f: function (r) { return '<b>' + e(r.nama) + '</b><small class="redup" style="display:block">' + e(r.keterangan || '') + '</small>'; } }, { k: 'tgl_mulai', l: 'Mulai', f: function (r) { return F.tgl(r.tgl_mulai); } }, { k: 'total', l: 'Total', cls: 'ka mono', f: function (r) { return F.rp(r.total); } }, { k: 'cicilan_per_bulan', l: 'Cicilan', cls: 'ka mono', f: function (r) { return F.rp(r.cicilan_per_bulan); } }, { k: 'sisa', l: 'Sisa', cls: 'ka mono', f: function (r) { return '<b>' + F.rp(r.sisa) + '</b><div class="progres" style="margin-top:4px"><i style="width:' + (r.total ? Math.round((r.total - r.sisa) / r.total * 100) : 0) + '%"></i></div>'; } }, { k: 'status', l: 'Status', f: function (r) { return UI.status(r.status); } }], aksi: function (r) { return '<button class="ikon-btn" data-kasbon="' + e(r.id) + '">' + ikon('edit', 's') + '</button>'; } }, ctx.st) + '</div>';
    Tabel.pasang(ctx, 'tkb', function () { Router.tampilkan({ diam: true }); });
    ctx.on('[data-kasbon]', 'click', function (x, b) {
      var d = rows.filter(function (r) { return r.id === b.dataset.kasbon; })[0];
      Q('kary.list', {}).then(function (ks) { UI.modalForm({ judul: d ? 'Ubah Kasbon' : 'Tambah Kasbon', data: d || { tgl_mulai: F.hariIni() }, bidang: [{ k: 'id', tipe: 'hidden' }, { k: 'id_karyawan', label: 'Karyawan', tipe: 'select', opsi: ks.filter(function (k) { return k.status_aktif !== 'Tidak'; }).map(function (k) { return [k.id, k.nama + ' · ' + k.nip]; }), wajib: true, penuh: true }, { k: 'total', label: 'Total pinjaman (Rp)', tipe: 'number', min: 1, wajib: true }, { k: 'cicilan_per_bulan', label: 'Cicilan per bulan (Rp)', tipe: 'number', min: 1, wajib: true }, { k: 'tgl_mulai', label: 'Mulai dipotong', tipe: 'date' }].concat(d ? [{ k: 'status', label: 'Status', tipe: 'select', opsi: ['Aktif', 'Lunas', 'Batal'], kosong: false }] : []).concat([{ k: 'keterangan', label: 'Keterangan', tipe: 'textarea', penuh: true }]), kirim: function (v) { delete v._berkas; return T('pay.kasbonSimpan', v); } }); }, UI.galat);
    });
  },
  parameter: function (ctx, w, rows) {
    var tabel = function (v) { try { var a = JSON.parse(v); return Array.isArray(a); } catch (e) { return false; } };
    w.innerHTML = '<div class="info-kotak kuning jarak" style="margin-top:0">' + ikon('alert', 's') + ' Nilai bawaan mengikuti PP 58/2023 (TER PPh 21), Pasal 17 UU HPP, dan tarif BPJS yang berlaku umum. <b>Verifikasi dengan konsultan pajak/HR sebelum payroll pertama</b>, terutama batas upah JP dan tarif JKK sesuai kelompok risiko. Perubahan disimpan sebagai versi baru dengan tanggal berlaku, sehingga payroll bulan lalu tetap memakai nilai lamanya.</div>' +
      '<div class="kartu nol"><div class="tabel-wrap"><table class="tbl kartu-hp"><thead><tr><th>Parameter</th><th>Nilai Berlaku</th><th>Berlaku Mulai</th><th class="aksi">Aksi</th></tr></thead><tbody>' + rows.map(function (r) { var t = tabel(r.nilai); return '<tr><td class="utama"><b class="mono">' + e(r.nama) + '</b><small class="redup" style="display:block">' + e(r.keterangan) + '</small></td><td data-l="Nilai">' + (t ? '<span class="lencana w-biru">Tabel ' + JSON.parse(r.nilai).length + ' lapis</span>' : '<b class="mono">' + (Math.abs(+r.nilai) < 1 && +r.nilai !== 0 ? F.persen(r.nilai * 100) : F.angka(r.nilai)) + '</b>') + '</td><td data-l="Berlaku">' + (r.berlaku_mulai ? F.tgl(r.berlaku_mulai) : '<span class="redup">Bawaan</span>') + (r.riwayat.length > 1 ? ' <small class="redup">(' + r.riwayat.length + ' versi)</small>' : '') + '</td><td class="aksi"><button class="ikon-btn" data-param="' + e(r.nama) + '">' + ikon('edit', 's') + '</button></td></tr>'; }).join('') + '</tbody></table></div></div>';
    ctx.on('[data-param]', 'click', function (x, b) {
      var r = rows.filter(function (y) { return y.nama === b.dataset.param; })[0], t = tabel(r.nilai);
      UI.modalForm({ judul: r.nama, sub: r.keterangan, ukuran: t ? 'lebar' : 'sempit', data: { nilai: t ? JSON.stringify(JSON.parse(r.nilai)) : r.nilai, berlaku_mulai: F.ym() + '-01' }, bidang: [{ k: 'nilai', label: t ? 'Tabel [[batas_atas, tarif %], …] — 0 = tak terbatas' : 'Nilai (desimal untuk persen, mis. 0.01 = 1%)', tipe: t ? 'textarea' : 'text', baris: 6, wajib: true, penuh: true }, { k: 'berlaku_mulai', label: 'Berlaku mulai', tipe: 'date', wajib: true }, { k: 'keterangan', label: 'Dasar aturan / catatan', ph: 'mis. PP 58/2023' }],
        bawah: r.riwayat.length ? '<div style="margin-top:14px"><small class="redup">Riwayat versi:</small>' + r.riwayat.map(function (v) { return '<div class="kecil mono" style="padding:4px 0;border-bottom:1px dashed var(--garis)">' + F.tgl(v.berlaku_mulai) + ' → ' + e(String(v.nilai).slice(0, 80)) + '</div>'; }).join('') + '</div>' : '',
        kirim: function (v) { delete v._berkas; v.nama_parameter = r.nama; return T('pay.parameterSimpan', v); } });
    });
  }
};

/* ---------------- Rute Slip Gaji (MGR/KRY) + tampilan slip (semua peran, server membatasi kepemilikan) ---------------- */
Router.daftar('slip', {
  judul: 'Slip Gaji', kerangka: 'tabel', bebas: true,
  muat: function (q, prm) { return prm && prm[0] ? [['pay.slipDetail', { id: prm[0] }]] : [['pay.slipSaya', {}]]; },
  render: function (ctx) {
    var id = ctx.prm[0];
    return Q.apply(null, this.muat(ctx.q, ctx.prm)[0]).then(function (d) {
      if (ctx.basi()) return;
      if (id) return Slip.tampil(ctx, d);
      ctx.el.innerHTML = '<div class="judul-hal"><div><h2>Slip Gaji</h2><p>Slip gaji bulanan Anda. Hanya Anda yang dapat melihat slip ini.</p></div></div>' +
        (d.length ? '<div class="g2 jarak">' + UI.kpi({ label: 'Gaji Bersih Terakhir', nilai: F.rp(d[0].gaji_bersih), sub: d[0].periode, warna: 'teal', ikon: 'wallet' }) + UI.kpi({ label: 'Total Slip Tersedia', nilai: d.length, sub: 'Sejak ' + d[d.length - 1].periode, warna: 'biru', ikon: 'file-text' }) + '</div><div class="kartu nol"><div class="daftar-baris" style="padding:8px 20px">' + d.map(function (s) { return '<a class="baris antara" href="#/slip/' + e(s.id) + '" style="color:inherit;text-decoration:none;padding:14px 0"><span class="baris"><span class="ikon-b w-teal" style="width:44px;height:44px">' + ikon('file-text') + '</span><span><b>' + e(s.periode) + '</b><small class="redup" style="display:block">' + (s.pdf ? 'PDF tersedia' : 'PDF sedang dibuat') + '</small></span></span><span class="baris"><b class="mono">' + F.rp(s.gaji_bersih) + '</b>' + ikon('chevron-right', 's') + '</span></a>'; }).join('') + '</div></div>' : '<div class="kartu">' + UI.kosong('Belum ada slip gaji', 'Slip muncul setelah HR menerbitkan payroll bulanan.', 'wallet') + '</div>');
    });
  }
});
var Slip = {
  tampil: function (ctx, x) {
    var B = Pay.baris;
    ctx.el.innerHTML = '<div class="judul-hal"><div><a href="javascript:history.back()" class="btn teks kecil" style="padding-left:0">' + ikon('chevron-left', 's') + ' Kembali</a><h2>Slip Gaji ' + e(x.periode) + '</h2></div><div class="baris"><button class="btn dua" id="cetakSlip">' + ikon('download', 's') + ' Cetak</button>' + (x.pdf ? '<button class="btn" id="unduhSlip">' + ikon('pdf', 's') + ' Unduh PDF</button>' : '') + '</div></div>' +
      '<div class="kartu slip" id="kertasSlip" style="max-width:820px;margin:auto"><div class="baris antara" style="border-bottom:2px solid var(--navy);padding-bottom:14px;margin-bottom:16px"><div class="baris">' + (x.logo ? '<img src="' + e(x.logo) + '" alt="" style="height:44px">' : '<span class="ikon-b w-teal">' + ikon('building', 'l') + '</span>') + '<div><b style="font-size:18px">' + e(x.perusahaan || 'Perusahaan') + '</b><small class="redup" style="display:block">' + e(x.alamat || '') + '</small></div></div><div style="text-align:right"><b>SLIP GAJI</b><small class="redup" style="display:block">' + e(x.periode) + '</small></div></div>' +
      '<div class="g2" style="gap:6px 24px;margin-bottom:16px">' + [['Nama', x.nama], ['NIP', x.nip], ['Jabatan', x.jabatan], ['Departemen', x.departemen], ['Status PTKP', x.status_ptkp || '-'], ['Rekening', (x.bank || '-') + ' ' + (x.no_rekening || '')]].map(function (r) { return '<div class="baris antara kecil"><span class="redup">' + r[0] + '</span><b>' + e(r[1]) + '</b></div>'; }).join('') + '</div>' + Pay.rincianHtml(x) +
      '<p class="redup kecil" style="margin:16px 0 0">Dokumen ini dibuat otomatis oleh sistem dan sah tanpa tanda tangan. Kerahasiaan slip gaji menjadi tanggung jawab penerima.</p></div>';
    $('#cetakSlip', ctx.el).onclick = function () { Berkas.cetakHtml('<html><head><title>Slip ' + e(x.nip) + ' ' + e(x.periode) + '</title><link rel="stylesheet" href="' + location.href.split('#')[0].replace(/[^\/]*$/, '') + 'css/app.css"><style>body{background:#fff;padding:24px}.kartu{box-shadow:none}</style></head><body>' + $('#kertasSlip', ctx.el).outerHTML + '</body></html>'); };
    var u = $('#unduhSlip', ctx.el); if (u) u.onclick = function () { u.classList.add('sibuk'); Q('pay.slipUnduh', { id: x.id }, { paksa: true }).then(function (f) { u.classList.remove('sibuk'); if (f.base64) Berkas.unduhBase64(f); else if (f.html) Berkas.cetakHtml(f.html); }, function (er) { u.classList.remove('sibuk'); UI.galat(er); }); };
  }
};
