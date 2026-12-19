import { api } from '../api.js';
import * as cache from '../cache.js';
import { esc, ikon, fTanggal, hariIni, sapaan, pilStatus, pilPrioritas, kerangkaBaris, animasiAngka, tundaRingan, labelSurat, pasangBersih, $, $$, toast } from '../ui.js';
import { dataLonceng, pergi } from '../app.js';

const st = { tab: '', kartu: '', q: '', halaman: 1, urut: 'batas' };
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
    <div class="dua-kolom">
      <section class="kartu lebar" style="overflow:hidden;gap:0">
        <div class="kartu-kepala">
          <h2>Antrean</h2>
          <div class="tab" role="tablist"><button role="tab" data-tab="saya" aria-selected="${st.tab === 'saya'}">Pesanan saya</button><button role="tab" data-tab="semua" aria-selected="${st.tab === 'semua'}">Seluruh DPI</button></div>
          <label class="sr" for="urut">Urutkan</label>
          <select id="urut" class="isian" style="width:auto;min-height:34px;font-size:13px"><option value="batas">Tenggat terdekat</option><option value="masuk">Terbaru masuk</option><option value="prioritas">Prioritas</option><option value="status">Status</option></select>
          <span id="filter-aktif"></span><span class="meta" style="margin-left:auto" id="jumlah"></span>
        </div>
        <div class="gulir-x tabel-antre"><table class="tabel"><thead><tr><th>Surat / desain</th><th class="kol-pemohon">Pemohon</th><th>Tenggat</th><th>Status</th></tr></thead><tbody id="baris">${kerangkaBaris(5, 4)}</tbody></table></div>
        <div class="daftar-kartu" id="baris-hp"></div>
        <div id="halaman-nav" style="display:flex;gap:8px;justify-content:flex-end;padding:12px 20px"></div>
      </section>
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
      </aside>
    </div>`;
  document.getElementById('urut').value = st.urut;
  jalankanJam(w);
  const muat = () => muatDaftar(w, app);

  $$('#angka .angka', w).forEach(b => b.addEventListener('click', () => { st.kartu = st.kartu === b.dataset.k ? '' : b.dataset.k; st.halaman = 1; $$('#angka .angka', w).forEach(x => x.setAttribute('aria-pressed', x.dataset.k === st.kartu)); muat(); }));
  $$('[data-tab]', w).forEach(b => b.addEventListener('click', () => { st.tab = b.dataset.tab; st.halaman = 1; $$('[data-tab]', w).forEach(x => x.setAttribute('aria-selected', x === b)); muat(); }));
  $('#urut', w).addEventListener('change', e => { st.urut = e.target.value; muat(); });
  $('#cari', w).addEventListener('input', tundaRingan(e => { st.q = e.target.value.trim(); st.halaman = 1; muat(); }, 300));
  pasangBersih(w);
  $('#btn-lonceng', w).addEventListener('click', () => panelLonceng(w));
  const segarLonceng = () => { const t = $('.lonceng-titik', w); if (t) t.hidden = !dataLonceng().jumlah; };
  document.addEventListener('copm:lonceng', segarLonceng); segarLonceng();
  document.addEventListener('copm:data-berubah', muat, { once: true });
  await muat();
}

async function muatDaftar(w, app) {
  const param = { filter: { milik: st.tab === 'saya', kartu: ['mendesak', 'selesai_bulan_ini'].includes(st.kartu) ? st.kartu : '', status: ['Baru', 'Diproses'].includes(st.kartu) ? st.kartu : '', q: st.q }, halaman: st.halaman, urut: st.urut };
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
  $('#baris', w).innerHTML = d.baris.length ? d.baris.map(b => `<tr data-tiket="${esc(b.tiket)}" class="${b.baru ? 'baris-baru' : ''}">
    <td class="sel-label">${labelSurat(b, '#/tiket/' + encodeURIComponent(b.tiket))}<div class="meta kol-pemohon-kecil">${esc(b.pemohon)}</div></td>
    <td style="white-space:nowrap" class="kol-pemohon">${esc(b.pemohon)}</td><td style="white-space:nowrap">${tenggat(b)}</td><td>${status(b)}</td></tr>`).join('')
    : `<tr><td colspan="4" class="redup" style="padding:28px 20px">Belum ada pengajuan di sini. <a class="lanjut" href="#/ajukan/surat">Ajukan surat</a></td></tr>`;
  $('#baris-hp', w).innerHTML = d.baris.map(b => `<a href="#/tiket/${encodeURIComponent(b.tiket)}" class="${b.baru ? 'baris-baru' : ''}"><span style="display:flex;justify-content:flex-end;gap:8px" class="meta">${status(b)}</span><span class="sel-label">${labelSurat(b)}</span><span class="meta">${esc(b.pemohon)} · tenggat ${tenggat(b)}</span></a>`).join('');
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
  const ke = $('#kartu-eoffice', w);
  if (ke) {
    const perlu = d.baris.filter(b => b.status === 'Selesai' && b.perlu_eoffice === 'ya' && b.dientri_eoffice !== 'ya');
    ke.hidden = !perlu.length;
    $('#jumlah-eoffice', w).textContent = perlu.length;
    $('#daftar-eoffice', w).innerHTML = perlu.slice(0, 5).map(b => `<a href="#/tiket/${encodeURIComponent(b.tiket)}" style="color:inherit" title="${esc(b.tiket)}">${b.nomor_surat ? esc(b.nomor_surat) + ' · ' : ''}${esc(b.perihal)}${b.tujuan ? '' : ' <b>(tujuan kosong)</b>'}</a>`).join('');
  }
}

// Hiasan lingkaran warna-warni (sama dengan v2.0), titik dipindah ke cincin luar supaya tidak menutupi tanggal.
const HIAS_TANGGAL = `<svg class="hias" aria-hidden="true" viewBox="0 0 260 260"><defs><linearGradient id="ht1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#233A90"/><stop offset="1" stop-color="#38BDF8"/></linearGradient><linearGradient id="ht2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBBF24"/><stop offset="1" stop-color="#F97316"/></linearGradient></defs>
  <circle cx="130" cy="130" r="118" fill="none" stroke="url(#ht1)" stroke-width="1.5" opacity=".35"/><circle cx="130" cy="130" r="96" fill="none" stroke="url(#ht1)" stroke-width="1.5" opacity=".5"/><circle cx="130" cy="130" r="74" fill="none" stroke="url(#ht2)" stroke-width="1.5" opacity=".7"/>
  <circle cx="226.7" cy="62.3" r="9" fill="url(#ht2)"/><circle cx="19" cy="170" r="6" fill="url(#ht1)"/></svg>`;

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
