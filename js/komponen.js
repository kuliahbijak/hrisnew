/* =====================================================================
 * HR-Core · Komponen UI: toast, modal, formulir, laci, tabel (cari,
 * urut, paginasi, kartu di HP), lencana status, grafik SVG buatan
 * sendiri (donat, batang, corong, radar, garis), ekspor Excel (.xlsx
 * tanpa pustaka), unduh berkas, baca Excel/CSV untuk impor.
 * ===================================================================== */
var UI = {
  toast: function (pesan, jenis) {
    var w = $('#toast'), t = document.createElement('div');
    t.className = 'toast ' + (jenis || ''); t.setAttribute('role', 'status');
    t.innerHTML = ikon(jenis === 'galat' ? 'alert' : jenis === 'sukses' ? 'check-circle' : 'info') + '<span>' + e(pesan) + '</span>';
    w.appendChild(t); setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, jenis === 'galat' ? 5200 : 3200);
  },
  galat: function (er) { UI.toast((er && er.message) || 'Terjadi kesalahan.', 'galat'); },
  modal: function (o) {
    var lapis = document.createElement('div'); lapis.className = 'lapis';
    lapis.innerHTML = '<div class="modal ' + (o.ukuran || '') + '" role="dialog" aria-modal="true"><div class="modal-kepala"><div><h3>' + e(o.judul) + '</h3>' + (o.sub ? '<p>' + e(o.sub) + '</p>' : '') + '</div><button class="ikon-btn" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' + (o.kaki !== false ? '<div class="modal-kaki">' + (o.kaki || '<button class="btn dua" data-tutup>Tutup</button>') + '</div>' : '') + '</div>';
    document.body.appendChild(lapis); document.body.style.overflow = 'hidden';
    var api = { el: lapis, isi: $('.modal-isi', lapis), tutup: function () { lapis.remove(); if (!$('.lapis') && !$('.laci')) document.body.style.overflow = ''; document.removeEventListener('keydown', esc); if (o.saatTutup) o.saatTutup(); } };
    var esc = function (x) { if (x.key === 'Escape') api.tutup(); };
    document.addEventListener('keydown', esc);
    lapis.addEventListener('click', function (x) { if (x.target === lapis || x.target.closest('[data-tutup]')) api.tutup(); });
    var f = $('input:not([type=hidden]),select,textarea', lapis); if (f && !o.tanpaFokus && window.innerWidth > 720) setTimeout(function () { f.focus(); }, 50);
    return api;
  },
  laci: function (o) {
    var tirai = document.createElement('div'), laci = document.createElement('aside');
    tirai.className = 'tirai'; tirai.style.zIndex = 60; laci.className = 'laci';
    laci.innerHTML = '<div class="modal-kepala" style="border-bottom:1px solid var(--garis);padding-bottom:16px"><div class="isi-penuh"><h3>' + e(o.judul) + '</h3>' + (o.sub ? '<p>' + e(o.sub) + '</p>' : '') + '</div><button class="ikon-btn" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-isi" style="padding-top:16px;flex:1">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="modal-kaki">' + o.kaki + '</div>' : '');
    document.body.appendChild(tirai); document.body.appendChild(laci); document.body.style.overflow = 'hidden';
    var api = { el: laci, isi: $('.modal-isi', laci), tutup: function () { laci.remove(); tirai.remove(); if (!$('.lapis')) document.body.style.overflow = ''; document.removeEventListener('keydown', esc); } };
    var esc = function (x) { if (x.key === 'Escape') api.tutup(); };
    document.addEventListener('keydown', esc); tirai.onclick = api.tutup; laci.addEventListener('click', function (x) { if (x.target.closest('[data-tutup]')) api.tutup(); });
    return api;
  },
  konfirmasi: function (judul, pesan, o) {
    o = o || {};
    return new Promise(function (ok) {
      var m = UI.modal({ judul: judul, ukuran: 'sempit', isi: '<p style="margin:0">' + pesan + '</p>' + (o.alasan ? '<div class="medan" style="margin-top:14px"><label>' + e(o.alasan) + '</label><textarea class="isian" id="kfAlasan" rows="3"></textarea></div>' : ''),
        kaki: '<button class="btn dua" data-tutup>Batal</button><button class="btn ' + (o.bahaya ? 'bahaya' : '') + '" id="kfYa">' + e(o.tombol || 'Ya, lanjutkan') + '</button>', saatTutup: function () { ok(false); } });
      $('#kfYa', m.el).onclick = function () { var a = o.alasan ? $('#kfAlasan', m.el).value.trim() : true; if (o.alasan && !a) { $('#kfAlasan', m.el).classList.add('salah'); return; } m.el.remove(); document.body.style.overflow = ''; ok(a); };
    });
  },
  /* formulir dari daftar bidang: {k, label, tipe(text|email|tel|date|time|number|select|textarea|switch|file|hidden), opsi:[[v,l]], wajib, penuh, bantu, nilai} */
  bidang: function (b, data) {
    var v = data && data[b.k] != null ? data[b.k] : (b.nilai != null ? b.nilai : ''), id = 'f_' + b.k, req = b.wajib ? ' required' : '';
    if (b.tipe === 'hidden') return '<input type="hidden" name="' + b.k + '" value="' + e(v) + '">';
    if (b.tipe === 'judul') return '<div class="penuh" style="margin-top:6px"><b>' + e(b.label) + '</b>' + (b.bantu ? '<div class="redup kecil">' + e(b.bantu) + '</div>' : '') + '</div>';
    var input;
    if (b.tipe === 'select') input = '<select class="isian" id="' + id + '" name="' + b.k + '"' + req + '>' + (b.kosong !== false ? '<option value="">' + e(b.kosong || '— Pilih —') + '</option>' : '') + (b.opsi || []).map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + e(ov) + '"' + (String(ov) === String(v) ? ' selected' : '') + '>' + e(ol) + '</option>'; }).join('') + '</select>';
    else if (b.tipe === 'textarea') input = '<textarea class="isian" id="' + id + '" name="' + b.k + '" rows="' + (b.baris || 3) + '"' + req + ' placeholder="' + e(b.ph || '') + '">' + e(v) + '</textarea>';
    else if (b.tipe === 'switch') input = '<label class="baris"><span class="switch"><input type="checkbox" id="' + id + '" name="' + b.k + '"' + (v === true || /^(ya|yes|true|1)$/i.test(String(v)) ? ' checked' : '') + '><span></span></span><span>' + e(b.teks || '') + '</span></label>';
    else if (b.tipe === 'file') input = '<label class="unggah" for="' + id + '">' + ikon('upload') + '<span class="isi-penuh"><b class="nama-berkas">Pilih berkas</b><small class="redup" style="display:block">' + e(b.bantu || 'PDF/JPG/PNG maks 5 MB') + '</small></span><input type="file" id="' + id + '" name="' + b.k + '" accept="' + e(b.accept || '.pdf,.jpg,.jpeg,.png') + '" hidden></label>';
    else input = '<input class="isian" id="' + id + '" name="' + b.k + '" type="' + (b.tipe || 'text') + '" value="' + e(v) + '"' + req + (b.ph ? ' placeholder="' + e(b.ph) + '"' : '') + (b.min != null ? ' min="' + b.min + '"' : '') + (b.max != null ? ' max="' + b.max + '"' : '') + (b.step ? ' step="' + b.step + '"' : '') + (b.ro ? ' readonly' : '') + ' autocomplete="' + (b.ac || 'off') + '">';
    return '<div class="medan' + (b.penuh ? ' penuh' : '') + '" data-medan="' + b.k + '">' + (b.tipe !== 'switch' || b.label ? '<label for="' + id + '">' + e(b.label) + (b.wajib ? ' <span style="color:var(--merah)">*</span>' : '') + '</label>' : '') + input + (b.bantu && b.tipe !== 'file' ? '<small>' + e(b.bantu) + '</small>' : '') + '</div>';
  },
  formulir: function (bidang, data) { return '<form class="formulir" novalidate>' + bidang.map(function (b) { return UI.bidang(b, data); }).join('') + '<button type="submit" hidden></button></form>'; },
  ambilForm: function (el) {
    var o = {};
    $$('[name]', el).forEach(function (i) { if (i.type === 'file') return; if (i.type === 'checkbox') o[i.name] = i.checked; else o[i.name] = typeof i.value === 'string' ? i.value.trim() : i.value; });
    return o;
  },
  tandaiSalah: function (el, er) {
    $$('.pesan-salah', el).forEach(function (x) { x.remove(); }); $$('.isian.salah', el).forEach(function (x) { x.classList.remove('salah'); });
    if (er && er.fields) Object.keys(er.fields).forEach(function (k) { if (!er.fields[k]) return; var m = $('[data-medan="' + k + '"]', el); if (!m) return; var i = $('.isian', m); if (i) i.classList.add('salah'); m.insertAdjacentHTML('beforeend', '<div class="pesan-salah">' + e(er.fields[k]) + '</div>'); });
  },
  /* modal formulir lengkap: kirim(data) → Promise; galat validasi ditandai per bidang */
  modalForm: function (o) {
    var m = UI.modal({ judul: o.judul, sub: o.sub, ukuran: o.ukuran, isi: (o.atas || '') + UI.formulir(o.bidang, o.data) + (o.bawah || ''), kaki: '<button class="btn dua" data-tutup>Batal</button><button class="btn" data-kirim>' + e(o.tombol || 'Simpan') + '</button>' });
    var berkas = {};
    $$('input[type=file]', m.el).forEach(function (inp) { inp.onchange = function () { var f = inp.files[0]; if (!f) return; Berkas.baca(f, o.maksMB || 5, o.kompres).then(function (b) { berkas[inp.name] = b; inp.closest('.unggah').querySelector('.nama-berkas').textContent = f.name + ' (' + Math.ceil(f.size / 1024) + ' KB)'; }, UI.galat); }; });
    if (o.siap) o.siap(m);
    var kirim = function () {
      var btn = $('[data-kirim]', m.el), data = UI.ambilForm(m.el); data._berkas = berkas;
      btn.classList.add('sibuk'); btn.innerHTML = 'Menyimpan…';
      Promise.resolve(o.kirim(data, m)).then(function (r) { if (r !== false) m.tutup(); }, function (er) { UI.tandaiSalah(m.el, er); UI.galat(er); }).then(function () { btn.classList.remove('sibuk'); btn.textContent = o.tombol || 'Simpan'; });
    };
    $('[data-kirim]', m.el).onclick = kirim; $('form', m.el).onsubmit = function (x) { x.preventDefault(); kirim(); };
    return m;
  },
  menuTarik: function (jangkar, isi, o) {
    $$('.menu-tarik').forEach(function (x) { x.remove(); });
    var m = document.createElement('div'); m.className = 'menu-tarik ' + ((o && o.kelas) || ''); m.innerHTML = isi; document.body.appendChild(m);
    var r = jangkar.getBoundingClientRect(), w = m.offsetWidth;
    m.style.top = (r.bottom + window.scrollY + 6) + 'px'; m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w + window.scrollX)) + 'px';
    setTimeout(function () { document.addEventListener('click', function tutup(x) { if (!m.contains(x.target) || x.target.closest('[data-tutup],a,button')) { m.remove(); document.removeEventListener('click', tutup); } }); }, 0);
    return m;
  },
  rangka: function (jenis) {
    var b = function (h, w) { return '<div class="rangka" style="height:' + h + 'px;width:' + (w || '100%') + '"></div>'; };
    var kpi = '<div class="g4 jarak">' + [1, 2, 3, 4].map(function () { return '<div class="kartu">' + b(14, '50%') + '<div style="height:12px"></div>' + b(30, '60%') + '</div>'; }).join('') + '</div>';
    var tabel = '<div class="kartu">' + b(36) + [1, 2, 3, 4, 5, 6].map(function () { return '<div style="height:14px"></div>' + b(28); }).join('') + '</div>';
    return '<div class="isi-hal"><div style="margin-bottom:24px">' + b(28, '260px') + '<div style="height:8px"></div>' + b(14, '380px') + '</div>' + (jenis === 'tabel' ? tabel : kpi + '<div class="g3">' + [1, 2, 3].map(function () { return '<div class="kartu">' + b(220) + '</div>'; }).join('') + '</div>') + '</div>';
  },
  kosong: function (judul, pesan, ik) { return '<div class="kosong">' + ikon(ik || 'clipboard') + '<b>' + e(judul) + '</b>' + (pesan ? '<div>' + e(pesan) + '</div>' : '') + '</div>'; },
  avatar: function (nama, foto, ukuran) { return '<span class="avatar ' + (ukuran || '') + '" style="' + UI.warnaNama(nama) + '">' + (foto ? '<img src="' + e(foto) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + e(F.inisial(nama)) + '</span>'; },
  warnaNama: function (n) { var p = [['#E3F4F5', '#0E7C86'], ['#EAF2FD', '#2F80ED'], ['#F0EBFB', '#7C5CD6'], ['#FDF0E5', '#C96A1B'], ['#E6F6EF', '#22A06B'], ['#FDECEC', '#C9353A']], h = 0; String(n).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) | 0; }); var w = p[Math.abs(h) % p.length]; return 'background:' + w[0] + ';color:' + w[1]; },
  orang: function (nama, sub, foto, ukuran) { return '<div class="orang">' + UI.avatar(nama, foto, ukuran) + '<div class="isi-penuh"><b class="potong">' + e(nama) + '</b>' + (sub ? '<small class="potong">' + e(sub) + '</small>' : '') + '</div></div>'; },
  WARNA_STATUS: {
    hijau: 'Disetujui Hadir Onboarded Selesai Final Terkirim Aktif Tetap Terverifikasi Terbit Diterima Buka Lunas Terdaftar Ya Dibuat Lulus Sangat_Baik Baik',
    kuning: 'Menunggu Menunggu_Atasan Menunggu_HR Terlambat Proses Berjalan Self-Review Review_Manager Probation Antri Draft Diajukan Wawancara Offering Belum Belum_Absen Cukup',
    merah: 'Ditolak Alpa Absen Gagal Dibatalkan Batal Dihentikan Tutup Tidak Tidak_Terdaftar Kedaluwarsa Kurang Sangat_Kurang Tidak_Lolos',
    biru: 'Cuti Izin Kontrak Review_HR Terverifikasi_ Tes Administrasi Dikirim Internal Libur',
    ungu: 'Magang Sakit Eksternal Lembur Promosi Asesmen'
  },
  status: function (s, warna) {
    if (!s) return '<span class="redup">-</span>';
    var k = String(s).replace(/ /g, '_'), w = warna;
    if (!w) Object.keys(UI.WARNA_STATUS).forEach(function (c) { if (!w && (' ' + UI.WARNA_STATUS[c] + ' ').indexOf(' ' + k + ' ') > -1) w = c; });
    return '<span class="lencana w-' + (w || 'abu') + '">' + e(s) + '</span>';
  },
  kpi: function (o) {
    var tr = o.tren != null ? '<div class="tren ' + (o.trenJenis || (o.tren > 0 ? 'naik' : o.tren < 0 ? 'turun' : 'netral')) + '">' + (o.tren !== '' ? ikon(o.tren >= 0 ? 'arrow-up' : 'arrow-down', 's') : '') + '<span>' + e(o.trenTeks) + '</span></div>' : (o.sub ? '<div class="tren ' + (o.subJenis || 'netral') + '">' + e(o.sub) + '</div>' : '');
    return '<div class="kartu kpi' + (o.klik ? '" style="cursor:pointer" data-klik="' + e(o.klik) : '') + '"><div class="isi-penuh"><div class="lbl">' + e(o.label) + '</div><div class="ang mono">' + o.nilai + '</div>' + tr + '</div><div class="ikon-b w-' + (o.warna || 'teal') + '">' + ikon(o.ikon || 'grid', 'l') + '</div></div>';
  },
  tab: function (daftar, aktif) { return '<div class="tab" role="tablist">' + daftar.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" class="' + (t[0] === aktif ? 'aktif' : '') + '">' + e(t[1]) + (t[2] ? ' <span class="lencana w-merah">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>'; },
  segmen: function (daftar, aktif, nama) { return '<div class="segmen" data-segmen="' + (nama || '') + '">' + daftar.map(function (t) { return '<button data-nilai="' + e(t[0]) + '" class="' + (String(t[0]) === String(aktif) ? 'aktif' : '') + '">' + e(t[1]) + '</button>'; }).join('') + '</div>'; },
  pilihan: function (nama, opsi, nilai, kosong, kelas) { return '<select class="isian ' + (kelas || '') + '" data-saring="' + nama + '">' + (kosong ? '<option value="">' + e(kosong) + '</option>' : '') + opsi.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + e(v) + '"' + (String(v) === String(nilai || '') ? ' selected' : '') + '>' + e(l) + '</option>'; }).join('') + '</select>'; }
};

/* ---------------- Tabel: cari, urut, paginasi (klien), kartu di HP ---------------- */
var Tabel = {
  /* o: { id, kolom:[{k,l,f(r),cls,urut,utama}], baris, per, cari:[k], aksi(r), kosong, klikBaris, pilih } — state disimpan di st[o.id] */
  gambar: function (o, st) {
    st = st || {}; var s = st[o.id] = st[o.id] || { hal: 1, urut: o.urutAwal || null, turun: !!o.turunAwal, q: '' };
    var rows = o.baris.slice(), q = (s.q || '').toLowerCase();
    if (q) rows = rows.filter(function (r) { return (o.cari || Object.keys(r)).some(function (k) { return String(r[k] == null ? '' : r[k]).toLowerCase().indexOf(q) > -1; }); });
    if (s.urut) { var kol = o.kolom.filter(function (c) { return c.k === s.urut; })[0], key = kol && kol.nilai ? kol.nilai : function (r) { return r[s.urut]; }; rows.sort(function (a, b) { var x = key(a), y = key(b); if (typeof x === 'string') x = x.toLowerCase(); if (typeof y === 'string') y = y.toLowerCase(); return (x < y ? -1 : x > y ? 1 : 0) * (s.turun ? -1 : 1); }); }
    var per = o.per || 10, total = rows.length, jml = Math.max(1, Math.ceil(total / per)); if (s.hal > jml) s.hal = jml;
    var hal = rows.slice((s.hal - 1) * per, s.hal * per);
    var kepala = '<tr>' + (o.pilih ? '<th style="width:36px"><input type="checkbox" data-pilihsemua></th>' : '') + o.kolom.map(function (c) { return '<th class="' + (c.urut !== false ? 'urut ' : '') + (c.cls || '') + '" data-urut="' + c.k + '">' + e(c.l) + (s.urut === c.k ? (s.turun ? ' ↓' : ' ↑') : '') + '</th>'; }).join('') + (o.aksi ? '<th class="aksi">Aksi</th>' : '') + '</tr>';
    var badan = hal.length ? hal.map(function (r) { return '<tr data-id="' + e(r[o.idKey || 'id']) + '"' + (o.kelasBaris ? ' class="' + o.kelasBaris(r) + '"' : '') + (o.klikBaris ? ' style="cursor:pointer"' : '') + '>' + (o.pilih ? '<td><input type="checkbox" data-pilih="' + e(r[o.idKey || 'id']) + '"' + (o.pilih[r[o.idKey || 'id']] ? ' checked' : '') + '></td>' : '') + o.kolom.map(function (c) { var v = c.f ? c.f(r) : e(r[c.k] == null || r[c.k] === '' ? '-' : r[c.k]); return '<td data-l="' + e(c.utama ? '' : c.l) + '" class="' + (c.cls || '') + (c.utama ? ' utama' : '') + '">' + v + '</td>'; }).join('') + (o.aksi ? '<td class="aksi">' + o.aksi(r) + '</td>' : '') + '</tr>'; }).join('')
      : '<tr><td colspan="99">' + UI.kosong(o.kosong || 'Belum ada data', q ? 'Tidak ada yang cocok dengan "' + s.q + '".' : '') + '</td></tr>';
    var nav = '';
    if (jml > 1) { var tb = []; for (var i = 1; i <= jml; i++) if (i === 1 || i === jml || Math.abs(i - s.hal) <= 1) tb.push(i); else if (tb[tb.length - 1] !== '…') tb.push('…'); nav = '<div class="halaman"><button data-hal="' + (s.hal - 1) + '"' + (s.hal <= 1 ? ' disabled' : '') + '>‹</button>' + tb.map(function (x) { return x === '…' ? '<span>…</span>' : '<button data-hal="' + x + '" class="' + (x === s.hal ? 'aktif' : '') + '">' + x + '</button>'; }).join('') + '<button data-hal="' + (s.hal + 1) + '"' + (s.hal >= jml ? ' disabled' : '') + '>›</button></div>'; }
    return '<div data-tabel="' + o.id + '"><div class="tabel-wrap"><table class="tbl kartu-hp">' + '<thead>' + kepala + '</thead><tbody>' + badan + '</tbody></table></div>' + (o.tanpaKaki ? '' : '<div class="kaki-tabel"><span>Menampilkan ' + (total ? ((s.hal - 1) * per + 1) + '–' + Math.min(total, s.hal * per) : 0) + ' dari ' + F.angka(total) + ' ' + (o.satuan || 'data') + '</span>' + nav + '</div>') + '</div>';
  },
  /* pasang perilaku (cari/urut/halaman) — gambarUlang() dipanggil saat berubah */
  pasang: function (ctx, id, gambarUlang) {
    var s = function () { return ctx.st[id]; };
    ctx.on('[data-tabel="' + id + '"] th.urut', 'click', function (x, t) { var k = t.dataset.urut, st = s(); if (st.urut === k) st.turun = !st.turun; else { st.urut = k; st.turun = false; } gambarUlang(); });
    ctx.on('[data-tabel="' + id + '"] [data-hal]', 'click', function (x, t) { s().hal = +t.dataset.hal; gambarUlang(); });
  },
  cari: function (ctx, id, inp, gambarUlang) { var st = ctx.st[id] = ctx.st[id] || { hal: 1 }; inp.value = st.q || ''; inp.addEventListener('input', debounce(function () { st.q = inp.value.trim(); st.hal = 1; gambarUlang(); }, 200)); }
};

/* ---------------- Grafik SVG ---------------- */
var WARNA = ['#0E7C86', '#22A06B', '#F5A524', '#7C5CD6', '#2F80ED', '#F2994A', '#E5484D', '#8CC63F', '#5B6B7B'];
var Grafik = {
  donat: function (data, o) {
    o = o || {}; var uk = o.ukuran || 170, r = uk / 2 - (o.tebal || 18) / 2 - 2, c = 2 * Math.PI * r, total = data.reduce(function (s, d) { return s + (Number(d.nilai) || 0); }, 0), off = 0;
    var seg = total ? data.map(function (d, i) { var p = (Number(d.nilai) || 0) / total, pj = p * c, s = '<circle cx="' + uk / 2 + '" cy="' + uk / 2 + '" r="' + r + '" fill="none" stroke="' + (d.warna || WARNA[i % WARNA.length]) + '" stroke-width="' + (o.tebal || 18) + '" stroke-dasharray="' + Math.max(0, pj - (data.length > 1 && pj > 2 ? 1.5 : 0)) + ' ' + c + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 ' + uk / 2 + ' ' + uk / 2 + ')"><title>' + e(d.label) + ': ' + F.angka(d.nilai) + '</title></circle>'; off += pj; return s; }).join('') : '';
    return '<div class="donat" style="width:' + uk + 'px;height:' + uk + 'px"><svg width="' + uk + '" height="' + uk + '" viewBox="0 0 ' + uk + ' ' + uk + '" role="img" aria-label="' + e(o.label || 'grafik donat') + '"><circle cx="' + uk / 2 + '" cy="' + uk / 2 + '" r="' + r + '" fill="none" stroke="#EEF2F5" stroke-width="' + (o.tebal || 18) + '"/>' + seg + '</svg><div class="tengah"><b>' + (o.tengah != null ? o.tengah : F.angka(total)) + '</b><small>' + e(o.sub || '') + '</small></div></div>';
  },
  legenda: function (data, o) { o = o || {}; var total = data.reduce(function (s, d) { return s + (Number(d.nilai) || 0); }, 0); return '<div class="legenda">' + data.map(function (d, i) { return '<div class="baris antara"><span class="baris"><i class="dot" style="background:' + (d.warna || WARNA[i % WARNA.length]) + '"></i>' + e(d.label) + '</span><span class="mono"><b>' + (o.rp ? F.rpS(d.nilai) : F.angka(d.nilai)) + '</b>' + (o.tanpaPersen ? '' : ' <span class="redup">(' + F.persen(total ? d.nilai / total * 100 : 0) + ')</span>') + '</span></div>'; }).join('') + '</div>'; },
  /* batang berkelompok dengan sumbu: label[], seri[{nama,data,warna}] */
  batang: function (label, seri, o) {
    o = o || {}; var W = o.lebar || 640, H = o.tinggi || 240, pk = 44, pb = 28, pt = 12, maks = 0;
    seri.forEach(function (s) { s.data.forEach(function (v) { maks = Math.max(maks, Number(v) || 0); }); });
    maks = maks ? Grafik.bulatkan(maks) : 1;
    var lebarKel = (W - pk - 8) / Math.max(1, label.length), lb = Math.min(28, (lebarKel - 12) / seri.length), sumbu = '', bar = '';
    for (var g = 0; g <= 4; g++) { var y = pt + (H - pt - pb) * (1 - g / 4); sumbu += '<line x1="' + pk + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#EEF2F5"/><text x="' + (pk - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + Grafik.ringkas(maks * g / 4, o) + '</text>'; }
    label.forEach(function (l, i) {
      var x0 = pk + i * lebarKel + (lebarKel - lb * seri.length - 4 * (seri.length - 1)) / 2;
      seri.forEach(function (s, j) { var v = Number(s.data[i]) || 0, h = (H - pt - pb) * v / maks, x = x0 + j * (lb + 4); bar += '<rect x="' + x + '" y="' + (H - pb - h) + '" width="' + lb + '" height="' + Math.max(0, h) + '" rx="' + Math.min(6, lb / 2) + '" fill="' + (s.warna || WARNA[j % WARNA.length]) + '"><title>' + e(s.nama + ' · ' + l + ': ' + (o.rp ? F.rp(v) : F.angka(v) + (o.persen ? '%' : ''))) + '</title></rect>'; });
      bar += '<text x="' + (pk + i * lebarKel + lebarKel / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + e(l) + '</text>';
    });
    var leg = seri.length > 1 || o.legenda ? '<div class="baris wrap" style="gap:16px;justify-content:flex-end;margin-bottom:8px;font-size:12.5px">' + seri.map(function (s, j) { return '<span class="baris"><span style="width:10px;height:10px;border-radius:50%;background:' + (s.warna || WARNA[j % WARNA.length]) + '"></span>' + e(s.nama) + '</span>'; }).join('') + '</div>' : '';
    return leg + '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + e(o.label || 'grafik batang') + '">' + sumbu + bar + '</svg>';
  },
  bulatkan: function (m) { var p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; },
  ringkas: function (v, o) { if (o && o.persen) return Math.round(v) + '%'; if (v >= 1e9) return (v / 1e9).toFixed(1).replace('.0', '') + 'M'; if (v >= 1e6) return (v / 1e6).toFixed(1).replace('.0', '') + 'jt'; if (v >= 1e3) return (v / 1e3).toFixed(0) + 'rb'; return String(Math.round(v * 10) / 10); },
  mingguan: function (data) { var maks = 100; return '<div class="batang">' + data.map(function (d) { return '<div class="kol" title="' + e(d.label + ': ' + d.persen + '%') + '"><i class="' + (d.hariIni ? 'hl' : '') + '" style="height:' + Math.max(4, (d.persen || 0) / maks * 100) + '%;' + (d.nanti ? 'opacity:.4' : '') + '"></i><small>' + e(d.label) + '</small></div>'; }).join('') + '</div>'; },
  corong: function (data) { var maks = Math.max(1, data[0] ? data[0].jumlah : 1), wr = ['#0E7C86', '#22A06B', '#F5A524', '#7C5CD6', '#2F80ED', '#8CC63F']; return '<div class="corong">' + data.map(function (d, i) { var w = Math.max(32, d.jumlah / maks * 100), last = i === data.length - 1; return '<div class="bar"><div><span style="width:' + w + '%;background:' + (last ? '#E3F4F5' : wr[i % wr.length]) + ';color:' + (last ? '#0E7C86' : '#fff') + '">' + e(d.tahap) + '</span></div><b class="mono" style="color:' + wr[i % wr.length] + '">' + F.angka(d.jumlah) + '</b><small class="mono">' + F.persen(d.konversi) + '</small></div>'; }).join('') + '</div>'; },
  radar: function (data, o) {
    o = o || {}; var n = data.length; if (n < 3) return UI.kosong('Data kompetensi kurang', 'Minimal 3 kompetensi untuk radar.');
    var S = 300, cx = S / 2, cy = S / 2, R = 105, pt = function (i, v) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v / 5, cy + Math.sin(a) * R * v / 5]; }, s = '';
    for (var g = 1; g <= 5; g++) s += '<polygon points="' + data.map(function (d, i) { return pt(i, g).join(','); }).join(' ') + '" fill="none" stroke="#E5EBF0"/>';
    data.forEach(function (d, i) { var p = pt(i, 5), l = pt(i, 6.1); s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="#E5EBF0"/><text x="' + l[0] + '" y="' + (l[1] + 4) + '" text-anchor="middle" style="font-weight:600;fill:#1F2D3D">' + e(d.label) + '</text>'; });
    s += '<polygon points="' + data.map(function (d, i) { return pt(i, d.target).join(','); }).join(' ') + '" fill="rgba(107,122,140,.08)" stroke="#9AA8B6" stroke-dasharray="4 3" stroke-width="1.5"/>';
    s += '<polygon points="' + data.map(function (d, i) { return pt(i, d.aktual).join(','); }).join(' ') + '" fill="rgba(14,124,134,.22)" stroke="#0E7C86" stroke-width="2"/>';
    data.forEach(function (d, i) { var p = pt(i, d.aktual); s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#0E7C86"><title>' + e(d.label + ': ' + d.aktual + ' / target ' + d.target) + '</title></circle>'; });
    return '<svg class="grafik" viewBox="-40 -10 ' + (S + 80) + ' ' + (S + 20) + '" style="max-width:380px;margin:auto" role="img" aria-label="radar kompetensi">' + s + '</svg>';
  },
  heat: function (aktual, target) { var g = aktual - target, w = g >= 0 ? 'w-hijau' : g === -1 ? 'w-kuning' : 'w-merah'; return '<span class="heat ' + w + '" title="Gap ' + g + '">' + aktual + ' / ' + target + '</span>'; }
};

/* ---------------- Berkas: baca, unduh, Excel ---------------- */
var Berkas = {
  baca: function (file, maksMB, kompres) {
    return new Promise(function (ok, gagal) {
      if (!file) return gagal(new Error('Berkas belum dipilih.'));
      var bolehTipe = ['application/pdf', 'image/jpeg', 'image/png'];
      if (bolehTipe.indexOf(file.type) < 0) return gagal(new Error('Jenis berkas harus PDF, JPG, atau PNG.'));
      if (file.size > (maksMB || 5) * 1048576 && !(kompres && /^image/.test(file.type))) return gagal(new Error('Ukuran berkas maksimal ' + (maksMB || 5) + ' MB.'));
      if (kompres && /^image/.test(file.type)) return Berkas.kompres(file, kompres).then(ok, gagal);
      var r = new FileReader(); r.onload = function () { ok({ nama_file: file.name, mime: file.type, base64: String(r.result).split(',')[1], ukuran: file.size }); }; r.onerror = function () { gagal(new Error('Gagal membaca berkas.')); }; r.readAsDataURL(file);
    });
  },
  kompres: function (file, maksPx) {
    return new Promise(function (ok, gagal) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var s = Math.min(1, maksPx / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); var d = c.toDataURL('image/jpeg', .8); ok({ nama_file: file.name.replace(/\.\w+$/, '.jpg'), mime: 'image/jpeg', base64: d.split(',')[1], ukuran: Math.round(d.length * .75), dataUrl: d }); };
      img.onerror = function () { gagal(new Error('Gambar tidak dapat dibaca.')); }; img.src = url;
    });
  },
  unduhBase64: function (f) {
    var bin = atob(f.base64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    Berkas.unduhBlob(new Blob([arr], { type: f.mime || 'application/octet-stream' }), f.nama || 'berkas');
  },
  unduhBlob: function (blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); },
  cetakHtml: function (html) { var w = window.open('', '_blank'); if (!w) { UI.toast('Izinkan pop-up untuk mencetak PDF.', 'galat'); return; } w.document.write(html); w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 400); },
  /* XLSX tanpa pustaka: ZIP "stored" + XML lembar kerja */
  xlsx: function (lembar, nama) {
    var enc = new TextEncoder(), esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); };
    var kol = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    var files = { '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + lembar.map(function (l, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + lembar.map(function (l, i) { return '<sheet name="' + esc(String(l.nama).slice(0, 31).replace(/[\\\/?*\[\]:]/g, ' ')) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + lembar.map(function (l, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (lembar.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E7C86"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>' };
    lembar.forEach(function (l, si) {
      var rows = [l.kolom].concat(l.baris), xml = rows.map(function (r, ri) { return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) { var ref = kol(ci) + (ri + 1); if (v === null || v === undefined || v === '') return ''; if (ri > 0 && typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="2"><v>' + v + '</v></c>'; return '<c r="' + ref + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>'; }).join('') + '</row>'; }).join('');
      var lebar = l.kolom.map(function (k, i) { var m = String(k).length; l.baris.slice(0, 200).forEach(function (r) { m = Math.max(m, String(r[i] == null ? '' : r[i]).length); }); return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.min(48, m + 3) + '" customWidth="1"/>'; }).join('');
      files['xl/worksheets/sheet' + (si + 1) + '.xml'] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + lebar + '</cols><sheetData>' + xml + '</sheetData></worksheet>';
    });
    var crcT = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    var crc = function (b) { var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = crcT[(x ^ b[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; };
    var bag = [], pusat = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]; };
    Object.keys(files).forEach(function (fn) {
      var nm = enc.encode(fn), data = enc.encode(files[fn]), cr = crc(data);
      var lh = new Uint8Array([].concat([0x50, 0x4b, 3, 4], u16(20), u16(0), u16(0), u16(0), u16(0), u32(cr), u32(data.length), u32(data.length), u16(nm.length), u16(0)));
      bag.push(lh, nm, data);
      pusat.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(cr), u32(data.length), u32(data.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += lh.length + nm.length + data.length;
    });
    var ukPusat = pusat.reduce(function (s, b) { return s + b.length; }, 0), jml = Object.keys(files).length;
    var akhir = new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(jml), u16(jml), u32(ukPusat), u32(off), u16(0)));
    Berkas.unduhBlob(new Blob(bag.concat(pusat, [akhir]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama.replace(/[^\w\- .]/g, '_') + '.xlsx');
  },
  /* baca .xlsx (DecompressionStream) atau .csv → [{kolom: nilai}] */
  bacaTabel: function (file) {
    if (/\.csv$/i.test(file.name)) return file.text().then(function (t) { var baris = Berkas.csv(t), h = baris.shift() || []; return baris.filter(function (r) { return r.join('').trim(); }).map(function (r) { var o = {}; h.forEach(function (k, i) { o[String(k).trim()] = (r[i] || '').trim(); }); return o; }); });
    if (!window.DecompressionStream) return Promise.reject(new Error('Browser ini belum mendukung baca .xlsx. Simpan sebagai CSV lalu impor.'));
    return file.arrayBuffer().then(function (buf) {
      var v = new DataView(buf), b = new Uint8Array(buf), dec = new TextDecoder(), ent = {}, i = b.length - 22;
      while (i > 0 && v.getUint32(i, true) !== 0x06054b50) i--;
      var n = v.getUint16(i + 10, true), p = v.getUint32(i + 16, true);
      for (var k = 0; k < n; k++) { var met = v.getUint16(p + 10, true), uk = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true), nama = dec.decode(b.subarray(p + 46, p + 46 + nl)); var lnl = v.getUint16(lo + 26, true), lel = v.getUint16(lo + 28, true); ent[nama] = { met: met, data: b.subarray(lo + 30 + lnl + lel, lo + 30 + lnl + lel + uk) }; p += 46 + nl + el + cl; }
      var buka = function (nm) { var x = ent[nm]; if (!x) return Promise.resolve(''); if (x.met === 0) return Promise.resolve(dec.decode(x.data)); return new Response(new Blob([x.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
      return Promise.all([buka('xl/sharedStrings.xml'), buka('xl/worksheets/sheet1.xml')]).then(function (h) {
        var dp = new DOMParser(), ss = [], x1 = dp.parseFromString(h[0] || '<a/>', 'application/xml'), x2 = dp.parseFromString(h[1], 'application/xml');
        Array.prototype.forEach.call(x1.getElementsByTagName('si'), function (si) { ss.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); });
        var rows = [];
        Array.prototype.forEach.call(x2.getElementsByTagName('row'), function (row) { var r = []; Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) { var ref = c.getAttribute('r').replace(/\d+/, ''), ci = 0; for (var q = 0; q < ref.length; q++) ci = ci * 26 + ref.charCodeAt(q) - 64; ci--; var t = c.getAttribute('t'), vv = c.getElementsByTagName('v')[0], val = vv ? vv.textContent : (c.getElementsByTagName('t')[0] || {}).textContent || ''; if (t === 's') val = ss[+val]; r[ci] = val; }); rows.push(r); });
        var head = (rows.shift() || []).map(function (s) { return String(s || '').trim(); });
        return rows.filter(function (r) { return r.join('').trim(); }).map(function (r) { var o = {}; head.forEach(function (k, i) { var val = r[i] == null ? '' : String(r[i]); if (/^tgl|tanggal/.test(k) && /^\d{5}(\.\d+)?$/.test(val)) { var d = new Date(Math.round((+val - 25569) * 864e5)); val = d.toISOString().slice(0, 10); } o[k] = val.trim(); }); return o; });
      });
    });
  },
  csv: function (t) { var rows = [], r = [], f = '', q = false, sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ','; for (var i = 0; i < t.length; i++) { var ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (ch === '"') q = false; else f += ch; } else if (ch === '"') q = true; else if (ch === sep) { r.push(f); f = ''; } else if (ch === '\n') { r.push(f.replace(/\r$/, '')); rows.push(r); r = []; f = ''; } else f += ch; } if (f || r.length) { r.push(f); rows.push(r); } return rows; }
};
