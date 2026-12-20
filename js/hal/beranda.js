import { api, unggah, GalatApi } from '../api.js';
import * as cache from '../cache.js';
import { JENIS_SURAT, daftarEkosistem, fRp, esc, ikon, fTanggal, hariIni, sapaan, pilStatus, pilPrioritas, kerangkaBaris, animasiAngka, tundaRingan, labelSurat, pasangBersih, favikon, pasangFavikon, modal, tampilkanGalat, tombolSibuk, $, $$, toast, singkatSkema } from '../ui.js';
import { dataLonceng, pergi } from '../app.js';

const st = { tab: '', kartu: '', q: '', halaman: 1, urut: 'batas', kat: '', kategori: '', ekosistem: '' };
const KARTU = [
  ['Baru', 'Baru', 'linear-gradient(90deg,#38BDF8,#93C5FD)'], ['Diproses', 'Diproses', 'linear-gradient(90deg,#233A90,#3B82F6)'],
  ['mendesak', 'Mendesak', 'linear-gradient(90deg,#FBBF24,#F97316)'], ['selesai_bulan_ini', 'Selesai bulan ini', 'linear-gradient(90deg,#34D399,#A7F3D0)']
];

export async function render(w, app) {
  if (!st.tab) st.tab = app.admin ? 'semua' : 'saya'; // admin: antrean seluruh DPI; staf: pesanan sendiri
  const saya = ((app.ref && app.ref.pengguna) || []).find(u => u.nama === app.nama);
  const nama = (saya && saya.nama_panggilan) || app.nama.split(' ')[0];
  const eoffice = (app.ref && app.ref.pengaturan.eoffice_url) || 'https://office.ipb.ac.id/';
  w.innerHTML = `
    <div class="atas">
      <div class="isian-bungkus cari"><label class="sr" for="cari">Cari</label><input id="cari" class="isian" placeholder="Cari tiket, nomor, perihal, pemohon…" value="${esc(st.q)}"></div>
      <div style="position:relative"><button type="button" class="tombol ikon" id="btn-lonceng" aria-haspopup="true" aria-label="Notifikasi">${ikon('lonceng')}<span class="lonceng-titik" hidden></span></button></div>
    </div>
    <div id="panel-lonceng"></div>
    <section class="pahlawan">
      <div class="hero-tanggal" aria-label="Tanggal dan jam sekarang">${HIAS_TANGGAL}
        <div class="blok-tanggal"><span class="hari" id="tg-hari"></span><b id="tg-angka"></b><span id="tg-bulan"></span><span class="jam" id="tg-jam"></span></div>
      </div>
      <h1>Selamat <span id="sapa-waktu">${sapaan()}</span>, <a href="#/lainnya" class="nama-sapa" title="Ubah nama sapaan di Akun"><em>${esc(nama)}</em></a>.</h1>
      <p class="redup" style="margin:0;max-width:560px" id="ringkas-sapa">Memuat antrean…</p>
      <div class="chip-baris" style="margin-top:12px;position:relative">
        <a class="tombol utama besar" href="#/ajukan/surat">${ikon('surat')} Ajukan surat</a>
        <a class="tombol besar" href="#/ajukan/desain">${ikon('pena')} Ajukan desain</a>
      </div>
    </section>
    <div class="angka-grid" id="angka">${KARTU.map(([k, l, g]) => `<button type="button" class="angka" data-k="${k}" aria-pressed="${st.kartu === k}"><span class="meta" style="font-size:13px">${l}</span><b>–</b><i style="background:${g}"></i></button>`).join('')}</div>
    <div class="dua-kolom"><div class="lebar">
      <div id="kartu-hari"></div>
      <section class="kartu" style="overflow:hidden;gap:0">
        <div class="kartu-kepala">
          <h2>Antrean</h2>
          <div class="tab" role="tablist"><button role="tab" data-tab="saya" aria-selected="${st.tab === 'saya'}">Pesanan saya</button><button role="tab" data-tab="semua" aria-selected="${st.tab === 'semua'}">Seluruh DPI</button></div>
          <label class="sr" for="urut">Urutkan</label>
          <select id="urut" class="isian" style="width:auto;min-height:34px;font-size:13px"><option value="batas">Tenggat terdekat</option><option value="masuk">Terbaru masuk</option><option value="prioritas">Prioritas</option><option value="status">Status</option></select>
          <span id="filter-aktif"></span><span class="meta" style="margin-left:auto" id="jumlah"></span>
          <div class="tab tukar-tampilan" role="tablist" aria-label="Tampilan antrean"><button role="tab" data-tampil="tabel" aria-selected="${st.tampil !== 'kalender'}">Tabel</button><button role="tab" data-tampil="kalender" aria-selected="${st.tampil === 'kalender'}">Kalender</button></div>
        </div>
        <div class="filter-antre" role="group" aria-label="Filter kategori">
          ${[['', 'Semua', ''], ['Surat', 'Surat', 'SRT'], ['Desain', 'Desain', 'DSN'], ['Agenda', 'Agenda', 'AGN']].map(([k, l, kd]) => `<button type="button" class="chip-jenis ${kd ? 'w-' + { SRT: 'biru', DSN: 'kuning', AGN: 'magenta' }[kd] : ''}" data-kat="${k}" aria-pressed="${st.kat === k}">${kd ? `<b class="kd-mini">${kd}</b> ` : ''}${l}</button>`).join('')}
          <label class="sr" for="f-jenis">Jenis surat</label><select id="f-jenis" class="isian" ${st.kat === 'Desain' || st.kat === 'Agenda' ? 'hidden' : ''}><option value="">Semua jenis surat</option>${JENIS_SURAT.map(j => `<option ${st.kategori === j ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select>
          ${daftarEkosistem(app).length ? `<label class="sr" for="f-eko">Ekosistem</label><select id="f-eko" class="isian" ${st.kat === 'Agenda' ? 'hidden' : ''}><option value="">Semua ekosistem</option>${daftarEkosistem(app).map(e => `<option ${st.ekosistem === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>` : ''}
        </div>
        <div id="wadah-kalender" class="wadah-kalender" hidden></div>
        <div class="gulir-x tabel-antre"><table class="tabel"><thead><tr><th>Surat / desain</th><th class="kol-pemohon">Pemohon</th><th>Tenggat</th><th>Status</th></tr></thead><tbody id="baris">${kerangkaBaris(5, 4)}</tbody></table></div>
        <div class="daftar-kartu" id="baris-hp"></div>
        <div id="halaman-nav" style="display:flex;gap:8px;justify-content:flex-end;padding:12px 20px"></div>
      </section></div>
      <aside class="samping">
        <section class="kartu pad kartu-langit" id="kartu-nomor" style="display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Nomor surat hari ini</h2><span class="meta" id="nomor-jatah"></span></div>
          <div style="display:flex;align-items:baseline;gap:6px"><b style="font-size:34px;letter-spacing:-.02em" id="nomor-sisa">–</b><span class="redup">tersisa</span></div>
          <div style="height:8px;border-radius:999px;background:linear-gradient(90deg,var(--garis),var(--garis-lembut))"><div id="nomor-bar" style="width:0;height:8px;border-radius:999px;background:linear-gradient(90deg,#233A90,#38BDF8);transition:width .3s"></div></div>
          <a href="#/nomor" class="kecil lanjut">Buka kalender nomor</a>
        </section>
        ${app.admin ? `<section class="kartu pad kartu-penting" id="kartu-eoffice" hidden role="status">
          <div style="display:flex;align-items:center;gap:10px"><span class="ikon-penting" aria-hidden="true">!</span><h2 style="color:inherit;flex:1">Perlu entri E-Office</h2><b class="jumlah-penting" id="jumlah-eoffice"></b></div>
          <div id="daftar-eoffice" class="kecil" style="display:flex;flex-direction:column;gap:6px;margin:10px 0 14px"></div>
          <a class="tombol tombol-penting" href="${esc(eoffice)}" target="_blank" rel="noopener">Buka E-Office ↗</a></section>` : ''}
        ${app.admin ? '<section class="kartu pad kartu-keb" id="kartu-keb" hidden role="status"></section>' : ''}
        ${app.admin ? `<section class="kartu pad kartu-hangat" id="kartu-final" hidden role="status">
          <div style="display:flex;align-items:center;gap:10px"><span class="ikon-hangat" aria-hidden="true">${ikon('unggah', 16)}</span><h2 style="color:inherit;flex:1">Selesai, berkas final belum diunggah</h2><b class="jumlah-penting" id="jumlah-final"></b></div>
          <p class="kecil" style="margin:8px 0 10px">Ditandai selesai dengan "Upload nanti". Unggah berkas finalnya dari halaman tiket.</p>
          <div id="daftar-final" class="kecil daftar-final"></div></section>` : ''}
        ${app.fitur('modul_program') && app.izin('hibah_lihat') ? '<section id="kartu-program" class="kartu pad ringkas-program"><div class="kerangka" style="height:60px"></div></section>' : ''}
        ${app.fitur('fitur_tautan_cepat') ? tautanCepat(app) : ''}
      </aside>
    </div>`;
  document.getElementById('urut').value = st.urut;
  jalankanJam(w);
  const muat = () => muatDaftar(w, app);

  $$('#angka .angka', w).forEach(b => b.addEventListener('click', () => { st.kartu = st.kartu === b.dataset.k ? '' : b.dataset.k; st.halaman = 1; $$('#angka .angka', w).forEach(x => x.setAttribute('aria-pressed', x.dataset.k === st.kartu)); muat(); }));
  $$('[data-tab]', w).forEach(b => b.addEventListener('click', () => { st.tab = b.dataset.tab; st.halaman = 1; $$('[data-tab]', w).forEach(x => x.setAttribute('aria-selected', x === b)); muat(); }));
  $('#urut', w).addEventListener('change', e => { st.urut = e.target.value; muat(); });
  $$('[data-kat]', w).forEach(b => b.addEventListener('click', () => {
    st.kat = b.dataset.kat; st.halaman = 1; if (st.kat === 'Desain' || st.kat === 'Agenda') st.kategori = '';
    $$('[data-kat]', w).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const fj = $('#f-jenis', w); if (fj) { fj.hidden = st.kat === 'Desain' || st.kat === 'Agenda'; fj.value = st.kategori; }
    const fe = $('#f-eko', w); if (fe) fe.hidden = st.kat === 'Agenda';
    if (st.tampil === 'kalender' && kalSt.gambar) { kalSt.kat = st.kat; kalSt.gambar(false); }
    muat();
  }));
  const fj = $('#f-jenis', w); if (fj) fj.onchange = () => { st.kategori = fj.value; st.halaman = 1; muat(); };
  const fe = $('#f-eko', w); if (fe) fe.onchange = () => { st.ekosistem = fe.value; st.halaman = 1; muat(); };
  $('#cari', w).addEventListener('input', tundaRingan(e => { st.q = e.target.value.trim(); st.halaman = 1; muat(); }, 300));
  pasangBersih(w);
  pasangFavikon(w);
  pasangAgendaBeranda(w, app);
  pasangProgramBeranda(w, app);
  if (app.admin) { kebW = w; kartuKebutuhan(w); }
  $('#btn-lonceng', w).addEventListener('click', () => panelLonceng(w));
  const segarLonceng = () => { const t = $('.lonceng-titik', w); if (t) t.hidden = !dataLonceng().jumlah; };
  document.addEventListener('copm:lonceng', segarLonceng); segarLonceng();
  document.addEventListener('copm:data-berubah', muat, { once: true });
  await muat();
}

const kalSt = {};
async function muatDaftar(w, app) {
  if (st.kat === 'Agenda') return muatAgenda(w, app);
  const param = { filter: { jenis: st.kat === 'Surat' || st.kat === 'Desain' ? st.kat : '', kategori: st.kat !== 'Desain' ? st.kategori : '', ekosistem: st.ekosistem, milik: st.tab === 'saya', kartu: ['mendesak', 'selesai_bulan_ini'].includes(st.kartu) ? st.kartu : '', status: ['Baru', 'Diproses'].includes(st.kartu) ? st.kartu : '', q: st.q }, halaman: st.halaman, urut: st.urut };
  const kunci = 'daftar:' + JSON.stringify(param);
  const lama = await cache.ambil(kunci);
  if (lama) gambar(w, app, lama);
  try {
    const d = await api('daftarPengajuan', param);
    await cache.simpan(kunci, d);
    if (document.body.contains(w)) gambar(w, app, d);
  } catch (e) { if (!lama) $('#baris', w).innerHTML = `<tr><td colspan="4" class="redup">${esc(e.message)}</td></tr>`; else toast('Menampilkan data tersimpan. ' + e.message, { galat: true }); }
}

function gambar(w, app, d) {
  const r = d.ringkasan;
  const nilai = { Baru: r.Baru, Diproses: r.Diproses, mendesak: r.Mendesak, selesai_bulan_ini: r.Selesai_bulan_ini };
  $$('#angka .angka', w).forEach(b => { const el = b.querySelector('b'); const v = String(nilai[b.dataset.k] ?? 0); if (el.textContent !== v) { el.textContent = v; animasiAngka(el); } });
  const aktif = (r.Baru || 0) + (r.Antre || 0) + (r.Diproses || 0);
  $('#ringkas-sapa', w).textContent = aktif ? `${aktif} pengajuan sedang berjalan${r.Mendesak ? `, ${r.Mendesak} di antaranya mendesak` : ''}.` : 'Tidak ada pengajuan yang sedang berjalan.';
  $('#jumlah', w).textContent = `(${d.total} tiket)`;
  const label = { Baru: 'Baru', Diproses: 'Diproses', mendesak: 'Mendesak', selesai_bulan_ini: 'Selesai bulan ini' }[st.kartu];
  $('#filter-aktif', w).innerHTML = label ? `<button type="button" class="chip" id="hapus-filter">Filter: ${label} ×</button>` : '';
  const hf = $('#hapus-filter', w); if (hf) hf.onclick = () => { st.kartu = ''; $$('#angka .angka', w).forEach(x => x.setAttribute('aria-pressed', 'false')); muatDaftar(w, app); };
  const tenggat = b => b.batas_keperluan ? `${fTanggal(b.batas_keperluan)}` : '—';
  const status = b => b.status === 'Selesai' || b.status === 'Dibatalkan' ? pilStatus(b.status) : (b.prioritas === 'Mendesak' ? pilPrioritas('Mendesak') + ' ' : '') + pilStatus(b.status, b.substatus);
  $('thead tr', w.querySelector('.tabel-antre')).innerHTML = '<th>Surat / desain</th><th class="kol-pemohon">Pemohon</th><th>Tenggat</th><th>Status</th>';
  const kd = b => b.jenis === 'Desain' ? 'DSN' : 'SRT';
  const kodeB = b => `<span class="kd w-${kd(b) === 'DSN' ? 'kuning' : 'biru'}">[${kd(b)}]</span>`;
  const bolaB = b => b.baru ? '<span class="titik-baru" title="Belum kamu buka sejak ada perubahan" aria-label="Belum dibuka"></span>' : '';
  $('#baris', w).innerHTML = d.baris.length ? d.baris.map(b => `<tr data-tiket="${esc(b.tiket)}" class="${b.baru ? 'baris-baru' : ''}">
    <td class="sel-label">${bolaB(b)}${kodeB(b)} ${labelSurat(b, '#/tiket/' + encodeURIComponent(b.tiket))}<div class="meta kol-pemohon-kecil">${esc(b.pemohon)}${b.kategori ? ' · ' + esc(b.kategori) : ''}</div></td>
    <td style="white-space:nowrap" class="kol-pemohon">${esc(b.pemohon)}${b.ekosistem ? `<div class="meta">${esc(b.ekosistem)}</div>` : ''}</td><td style="white-space:nowrap">${tenggat(b)}</td><td>${status(b)}${aksiBaris(app, b)}</td></tr>`).join('')
    : `<tr><td colspan="4" class="redup" style="padding:28px 20px">Belum ada pengajuan di sini. <a class="lanjut" href="#/ajukan/surat">Ajukan surat</a></td></tr>`;
  $('#baris-hp', w).innerHTML = d.baris.map(b => `<a href="#/tiket/${encodeURIComponent(b.tiket)}" class="${b.baru ? 'baris-baru' : ''}"><span style="display:flex;justify-content:flex-end;gap:8px" class="meta">${status(b)}</span><span class="sel-label">${bolaB(b)}${kodeB(b)} ${labelSurat(b)}</span><span class="meta">${esc(b.pemohon)} · tenggat ${tenggat(b)}</span></a>`).join('');
  $$('#baris [data-aksi-baris]', w).forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const b = d.baris.find(x => x.tiket === btn.dataset.tiket);
    if (btn.dataset.aksiBaris === 'selesai') dialogSelesai(w, app, b); else dialogBatal(w, app, b);
  }));
  $$('#baris tr[data-tiket]', w).forEach(tr => {
    tr.addEventListener('click', e => { if (!e.target.closest('a')) pergi('tiket/' + encodeURIComponent(tr.dataset.tiket)); });
    tr.addEventListener('mouseenter', () => pramuat(tr.dataset.tiket), { once: true });
  });
  const hal = Math.ceil(d.total / d.ukuran);
  $('#halaman-nav', w).innerHTML = hal > 1 ? `<button class="tombol" ${st.halaman <= 1 ? 'disabled' : ''} data-h="-1">← Sebelumnya</button><span class="meta" style="align-self:center">${st.halaman} / ${hal}</span><button class="tombol" ${st.halaman >= hal ? 'disabled' : ''} data-h="1">Berikutnya →</button>` : '';
  $$('#halaman-nav [data-h]', w).forEach(b => b.onclick = () => { st.halaman += Number(b.dataset.h); muatDaftar(w, app); });
  const n = d.nomorHariIni || { total: 0, sisa: 0 };
  $('#nomor-sisa', w).textContent = n.sisa; $('#nomor-jatah', w).textContent = `(${n.total} jatah)`;
  $('#nomor-bar', w).style.width = n.total ? Math.round(n.sisa / n.total * 100) + '%' : '0';
  const kf = $('#kartu-final', w);
  if (kf) {
    const f = d.finalMenyusul || [];
    kf.hidden = !f.length; $('#jumlah-final', w).textContent = f.length;
    $('#daftar-final', w).innerHTML = f.slice(0, 6).map(x => `<a href="#/tiket/${encodeURIComponent(x.tiket)}">${x.nomor_surat ? esc(x.nomor_surat) + ' · ' : ''}${esc(x.perihal)}</a>`).join('') + (f.length > 6 ? `<span class="meta">+${f.length - 6} lainnya</span>` : '');
  }
  const ke = $('#kartu-eoffice', w);
  if (ke) {
    const perlu = d.baris.filter(b => b.status === 'Selesai' && b.perlu_eoffice === 'ya' && b.dientri_eoffice !== 'ya');
    ke.hidden = !perlu.length;
    $('#jumlah-eoffice', w).textContent = perlu.length;
    $('#daftar-eoffice', w).innerHTML = perlu.slice(0, 5).map(b => `<a href="#/tiket/${encodeURIComponent(b.tiket)}" style="color:inherit" title="${esc(b.tiket)}">${b.nomor_surat ? esc(b.nomor_surat) + ' · ' : ''}${esc(b.perihal)}${b.tujuan ? '' : ' <b>(tujuan kosong)</b>'}</a>`).join('');
  }
}

// v2.3 (#6): tautan cepat tampil di Beranda sebagai ubin ber-favicon.
function tautanCepat(app) {
  const t = (app.ref && app.ref.tautan) || [];
  if (!t.length) return '';
  return `<section class="kartu pad tautan-beranda"><h2>Tautan cepat</h2><div class="ubin-tautan">${t.map(x => `<a class="ubin" href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.url)}">
    <span class="ikon-berkas ikon-favikon ubin-ikon">${ikon('tautan', 16)}${favikon(x.url)}</span><span class="ubin-judul">${esc(x.judul)}</span></a>`).join('')}</div></section>`;
}

// v3.4: halo mengorbit — tiap cincin berupa busur bergradasi (ekor komet) yang berputar bersama bolanya, kecepatan & arah berbeda.
const HIAS_TANGGAL = `<svg class="hias" aria-hidden="true" viewBox="0 0 260 260"><defs><linearGradient id="ht1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#233A90"/><stop offset="1" stop-color="#38BDF8"/></linearGradient><linearGradient id="ht2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBBF24"/><stop offset="1" stop-color="#F97316"/></linearGradient>
  <radialGradient id="ht3"><stop offset="0" stop-color="#38BDF8" stop-opacity=".28"/><stop offset="1" stop-color="#38BDF8" stop-opacity="0"/></radialGradient></defs>
  <circle class="halo-nafas" cx="130" cy="130" r="122" fill="url(#ht3)"/>
  <circle cx="130" cy="130" r="118" fill="none" stroke="url(#ht1)" stroke-width="1" opacity=".18"/><circle cx="130" cy="130" r="96" fill="none" stroke="url(#ht1)" stroke-width="1" opacity=".22"/><circle cx="130" cy="130" r="74" fill="none" stroke="url(#ht2)" stroke-width="1" opacity=".3"/>
  <g class="orbit o1"><circle cx="130" cy="130" r="118" fill="none" stroke="url(#ht1)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="210 532" opacity=".75" transform="rotate(-102 130 130)"/><circle cx="248" cy="130" r="8" fill="url(#ht2)"/></g>
  <g class="orbit o2"><circle cx="130" cy="130" r="96" fill="none" stroke="url(#ht1)" stroke-width="2" stroke-linecap="round" stroke-dasharray="150 453" opacity=".7"/><circle cx="226" cy="130" r="5.5" fill="url(#ht1)"/></g>
  <g class="orbit o3"><circle cx="130" cy="130" r="74" fill="none" stroke="url(#ht2)" stroke-width="2" stroke-linecap="round" stroke-dasharray="95 370" opacity=".85" transform="rotate(-73.5 130 130)"/><circle cx="204" cy="130" r="4" fill="url(#ht2)"/></g></svg>`;

// Blok tanggal besar + jam real-time (WIB). Berhenti sendiri saat halaman berganti.
const HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
let timerJam = null;
function jalankanJam(w) {
  clearInterval(timerJam);
  const tulis = () => {
    if (!document.body.contains(w) || !$('#tg-jam', w)) return clearInterval(timerJam);
    const d = new Date(Date.now() + 7 * 3600e3);
    $('#tg-hari', w).textContent = HARI_P[d.getUTCDay()];
    $('#tg-angka', w).textContent = d.getUTCDate();
    $('#tg-bulan', w).textContent = BULAN_P[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    $('#tg-jam', w).textContent = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' WIB';
    $('#sapa-waktu', w).textContent = sapaan();
  };
  tulis();
  timerJam = setInterval(tulis, 10000);
}

// ---- v3.3: ringkasan Hibah (mini bar fase per skema + perlu tindakan untukku)
async function pasangProgramBeranda(w, app) {
  const k = $('#kartu-program', w); if (!k) return;
  try {
    const d = await api('ringkasHibah');
    const total = p => Object.values(p.fase).reduce((a, b) => a + b, 0);
    k.innerHTML = `<div style="display:flex;align-items:baseline;gap:6px"><h2 style="flex:1">Hibah</h2><a class="tombol-mini" href="#/hibah">Buka</a></div>
      ${d.per.filter(p => total(p)).map(p => { const s = d.skema.find(x => x.kode === p.kode), t = total(p); return `<div><div style="display:flex;justify-content:space-between" class="kecil"><b>${esc(s.nama)}</b><span class="meta">${t} aktif</span></div>
        <div class="bar-fase" title="${d.fase.map(([f, l]) => `${l}: ${p.fase[f]}`).join(' · ')}">${d.fase.map(([f, , wr]) => p.fase[f] ? `<span class="w-${wr}" style="width:${p.fase[f] / t * 100}%"></span>` : '').join('')}</div></div>`; }).join('') || '<p class="meta" style="margin:0">Belum ada usulan aktif.</p>'}
      ${d.perluTindakan.length ? `<div><b class="kecil">Perlu tindakanmu (${d.perluTindakan.length})</b>${d.perluTindakan.slice(0, 5).map(x => `<a class="baris-agenda" href="#/usulan/${encodeURIComponent(x.id)}"><span class="pil-skema">${esc(singkatSkema(x.skema))}</span><span class="baris-agenda-isi"><b>${esc(x.nama)}</b><span class="meta">${esc(x.aksi)}</span></span></a>`).join('')}</div>` : ''}`;
  } catch (e) { k.remove(); }
}

// ---- v3.3: Agenda harian di atas Antrean + tukar Tabel ⇄ Kalender. Modul kalender dimuat hanya saat Beranda dibuka.
let modKal = null, hariSt = null;
async function pasangAgendaBeranda(w, app) {
  const m = modKal = await import('../kalender.js');
  const wadah = $('#kartu-hari', w); if (!wadah) return;
  wadah.outerHTML = m.kartuHari();
  kalSt.saatBerubah = () => hariSt && hariSt.segar(true);
  hariSt = m.pasangHari(w, app, () => { if (st.tampil === 'kalender' && kalSt.segar) kalSt.segar(); if (st.kat === 'Agenda') muatAgenda(w, app); });
  const tampil = async mode => {
    st.tampil = mode;
    $$('[data-tampil]', w).forEach(b => b.setAttribute('aria-selected', String(b.dataset.tampil === mode)));
    const kalender = mode === 'kalender';
    $('#wadah-kalender', w).hidden = !kalender;
    ['.tabel-antre', '#baris-hp', '#halaman-nav'].forEach(q => { const el = $(q, w); if (el) el.style.display = kalender ? 'none' : ''; });
    if (kalender) { kalSt.kat = st.kat; await m.tampilKalender($('#wadah-kalender', w), app, kalSt); }
  };
  $$('[data-tampil]', w).forEach(b => b.addEventListener('click', () => tampil(b.dataset.tampil)));
  if (st.tampil === 'kalender') tampil('kalender');
  const segar = () => { if (!document.body.contains(w)) { document.removeEventListener('copm:agenda-segar', segar); document.removeEventListener('copm:agenda-dibaca', segar); return; }
    hariSt && hariSt.segar(false); if (st.tampil === 'kalender' && kalSt.gambar) kalSt.gambar(false); };
  document.addEventListener('copm:agenda-segar', segar);
  document.addEventListener('copm:agenda-dibaca', segar);
}
/** Filter "Agenda" pada tampilan Tabel: daftar agenda 60 hari ke depan. */
async function muatAgenda(w, app) {
  const m = modKal || (modKal = await import('../kalender.js'));
  $('thead tr', w.querySelector('.tabel-antre')).innerHTML = '<th>Agenda</th><th class="kol-pemohon">PIC</th><th>Tanggal</th><th>Tempat</th>';
  try {
    const r = await m.barisAgenda(app);
    $('#baris', w).innerHTML = r.html; $('#baris-hp', w).innerHTML = ''; $('#halaman-nav', w).innerHTML = '';
    $('#jumlah', w).textContent = `(${r.items.length} agenda)`;
    m.pasangBarisAgenda($('#baris', w), r.items, app, () => { m.lupakan(); muatAgenda(w, app); hariSt && hariSt.segar(true); });
  } catch (e) { $('#baris', w).innerHTML = `<tr><td colspan="4" class="redup">${esc(e.message)}</td></tr>`; }
}

// ---- v2.3 (#7): Lihat · Selesai · Batal langsung dari antrean
function aksiBaris(app, b) {
  const aktif = b.status !== 'Selesai' && b.status !== 'Dibatalkan';
  const t = esc(b.tiket);
  return `<div class="aksi-baris"><a class="tombol-mini" href="#/tiket/${encodeURIComponent(b.tiket)}">Lihat</a>${app.admin && aktif ? `<button type="button" class="tombol-mini ok" data-aksi-baris="selesai" data-tiket="${t}">${ikon('cek', 14)} Selesai</button>` : ''}${aktif && b.bisa_hapus ? `<button type="button" class="tombol-mini batal" data-aksi-baris="batal" data-tiket="${t}">Batal</button>` : ''}</div>`;
}
async function dialogSelesai(w, app, b) {
  const surat = b.jenis !== 'Desain';
  const batas = Number((app.ref && app.ref.pengaturan.batas_unggah_mb) || 20) * 1048576;
  const v = await modal({ judul: surat ? 'Surat selesai' : 'Desain selesai', isi: `<div style="display:flex;flex-direction:column;gap:12px">
    <p style="margin:0" class="label-antre">${labelSurat({ ...b, status: 'Selesai' })}</p>
    ${surat && !b.nomor_surat ? '<p class="pil kuning" style="white-space:normal;margin:0">Belum ada nomor surat. Pasang nomor dari halaman tiket bila diperlukan.</p>' : ''}
    <div class="isian-grup" data-kolom="berkas"><label for="m-final">Berkas final (opsional sekarang)</label>
      <label class="zona zona-kecil" for="m-final"><span>${ikon('unggah')}</span><span id="m-nama">Pilih atau seret berkas final ke sini</span><span class="meta">PDF/gambar, maks. ${batas / 1048576} MB</span></label>
      <input id="m-final" type="file" class="sr" accept=".pdf,image/*,.doc,.docx,.zip"><span class="pesan-galat"></span></div>
    <p class="meta" style="margin:0">Pilih <b>Upload nanti</b> bila surat sudah dikirim lewat WA dulu. Tiket tetap Selesai dan muncul di pengingat Beranda sampai berkas finalnya diunggah.</p></div>`,
    saatBuka: dl => {
      const inp = $('#m-final', dl), zona = dl.querySelector('.zona-kecil');
      const tampil = () => { $('#m-nama', dl).textContent = inp.files[0] ? inp.files[0].name : 'Pilih atau seret berkas final ke sini'; zona.classList.toggle('terisi', !!inp.files[0]); };
      inp.addEventListener('change', tampil);
      zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('seret'); });
      zona.addEventListener('dragleave', () => zona.classList.remove('seret'));
      zona.addEventListener('drop', e => { e.preventDefault(); zona.classList.remove('seret'); if (e.dataTransfer.files[0]) { inp.files = e.dataTransfer.files; tampil(); } });
    },
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' },
      { label: 'Upload nanti', periksa: async dl => {
        const s = tombolSibuk(dl.querySelectorAll('.aksi .tombol')[1], 'Menyimpan…');
        try { await api('selesaikanPengajuan', { tiket: b.tiket }); return 'nanti'; } catch (e) { s.gagal(); toast(e.message, { galat: true }); return false; } } },
      { label: 'Unggah & selesai', gaya: 'utama', periksa: async dl => {
        const f = $('#m-final', dl).files[0];
        if (!f) { tampilkanGalat(dl, { berkas: 'Pilih berkas final, atau pilih Upload nanti.' }); return false; }
        if (f.size > batas) { tampilkanGalat(dl, { berkas: `Berkas melebihi ${batas / 1048576} MB.` }); return false; }
        const s = tombolSibuk(dl.querySelectorAll('.aksi .tombol')[2], 'Mengunggah…');
        try { await unggah(b.tiket, f, 'Final'); return 'unggah'; } // berkas Final dari admin otomatis menyelesaikan tiket (aturan R9)
        catch (e) { s.gagal(); tampilkanGalat(dl, { berkas: e.message }); return false; } } }] });
  if (!v) return;
  toast(v === 'nanti' ? 'Ditandai selesai. Berkas final menyusul.' : 'Berkas final terunggah. Tiket selesai.');
  muatDaftar(w, app);
}
async function dialogBatal(w, app, b) {
  const v = await modal({ judul: 'Batalkan pengajuan?', isi: `<div style="display:flex;flex-direction:column;gap:10px"><p style="margin:0" class="label-antre">${labelSurat(b)}</p>
    <div class="isian-grup" data-kolom="alasan"><label for="m-alasan">Alasan pembatalan</label><textarea id="m-alasan" class="isian" rows="3" placeholder="Mis. dobel dengan tiket lain"></textarea><span class="pesan-galat"></span></div>
    <p class="meta" style="margin:0">Pengajuan pindah ke Arsip → Arsip pembatalan dan bisa dipulihkan admin.</p></div>`,
    tombol: [{ label: 'Kembali', nilai: null, gaya: 'hantu' }, { label: 'Ya, batalkan', gaya: 'bahaya', periksa: async dl => {
      try { await api('hapusPengajuan', { tiket: b.tiket, alasan: $('#m-alasan', dl).value }); return true; }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (!v) return;
  toast('Dibatalkan. Tersimpan di Arsip pembatalan.');
  muatDaftar(w, app);
}

const sudahPramuat = new Set();
async function pramuat(tiket) {
  if (sudahPramuat.has(tiket)) return; sudahPramuat.add(tiket);
  try { await cache.simpan('detail:' + tiket, await api('detailPengajuan', { tiket, tanpaBaca: true })); } catch (e) {}
}

function panelLonceng(w) {
  const p = $('#panel-lonceng', w);
  if (p.innerHTML) { p.innerHTML = ''; return; }
  const l = dataLonceng();
  const JENIS = { baru: 'pengajuan baru', komentar: 'komentar', revisi: 'minta revisi', status: 'status berubah', berkas: 'berkas baru', nomor: 'nomor dipasang', estimasi: 'estimasi', prioritas: 'tenggat diubah' };
  p.innerHTML = `<section class="kartu morph" style="overflow:hidden"><div class="kartu-kepala"><h2>Notifikasi</h2><span class="meta">(${l.jumlah} belum dibaca)</span>
    ${l.jumlah ? '<button type="button" class="tombol hantu" style="margin-left:auto" id="baca-semua">Tandai semua dibaca</button>' : ''}</div>
    ${l.item.length ? l.item.map(i => `<a class="baris-berkas" href="#/tiket/${encodeURIComponent(i.tiket)}"><span class="titik"></span><span class="potong" style="flex:1"><b style="font-weight:500">${esc(i.perihal)}</b><br><span class="meta">${esc(i.oleh)} · ${JENIS[i.jenis] || i.jenis} · ${esc(i.tiket)}</span></span></a>`).join('') : '<p class="redup" style="padding:16px 20px;margin:0">Tidak ada kabar baru.</p>'}</section>`;
  const b = $('#baca-semua', p);
  if (b) b.onclick = async () => { await api('tandaiDibaca', { semua: true }); p.innerHTML = ''; const t = $('.lonceng-titik', w); if (t) t.hidden = true; toast('Semua ditandai dibaca'); };
}

let kebW = null;
['copm:agenda-segar', 'copm:kebutuhan-segar'].forEach(n => document.addEventListener(n, () => { if (kebW && document.body.contains(kebW)) kartuKebutuhan(kebW); }));
// ---- v3.4: kebutuhan surat kegiatan yang belum diajukan (admin langsung tahu surat apa yang akan datang)
async function kartuKebutuhan(w) {
  const k = $('#kartu-keb', w); if (!k) return;
  let d; try { d = await api('kebutuhanTertunda'); } catch (e) { return; }
  const n = d.baris.reduce((a, x) => a + x.kebutuhan.filter(y => !y.tiket).length, 0);
  k.hidden = !n; if (!n) return;
  const { chipKebutuhan } = await import('../kalender.js');
  k.innerHTML = `<div style="display:flex;align-items:center;gap:10px"><span class="kd w-magenta">[AGN]</span><h2 style="flex:1">Kebutuhan surat kegiatan</h2><b class="jumlah-penting">${n}</b></div>
    <p class="meta" style="margin:6px 0 10px">Dicentang staf di agenda. Klik <b>+</b> untuk membuat pengajuannya (isian terisi otomatis).</p>
    <div class="daftar-keb">${d.baris.slice(0, 8).map(a => `<div class="baris-keb"><a href="#/kegiatan/${encodeURIComponent(a.id)}" class="kecil"><b style="font-weight:500">${esc(a.judul)}</b></a><span class="meta">${esc(fTanggal(a.tanggal_mulai))} · ${esc(a.pic)}</span>${chipKebutuhan(a.id, a.kebutuhan)}</div>`).join('')}</div>
    ${d.baris.length > 8 ? `<p class="meta" style="margin:8px 0 0">+${d.baris.length - 8} kegiatan lain di <a href="#/dana/kegiatan">Kegiatan</a></p>` : ''}`;
}
