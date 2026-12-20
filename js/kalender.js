// v2.4 — Agenda & kalender Beranda. Dua sumber dinormalkan jadi satu bentuk "item":
//   tenggat (dari tiket, hanya-baca, ikon bendera) dan agenda (dibuat/diedit semua staf).
// Data per bulan disimpan di memori; disegarkan saat tab kembali aktif (> 60 dtk) atau setelah menyimpan.
import { api, GalatApi } from './api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, tombolSibuk, fTanggal, hariIni, BULAN_P } from './ui.js';

const WARNA = { langit: 'Langit', biru: 'Biru', indigo: 'Indigo', hijau: 'Hijau', kuning: 'Kuning', oranye: 'Oranye', merah: 'Merah' };
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const simpanan = new Map(); // bulan → { data, waktu }
const bendera = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>`;

// ---- tanggal sebagai teks YYYY-MM-DD (tanpa Date zona waktu → tidak bergeser sehari)
const pad = n => String(n).padStart(2, '0');
const tglTeks = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
function geserBulan(bulan, n) { let [y, m] = bulan.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${pad(m)}`; }
const jumlahHari = bulan => { const [y, m] = bulan.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const hariPertama = bulan => { const [y, m] = bulan.split('-').map(Number); return (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; }; // Senin = 0
function tambahHari(tgl, n) { const [y, m, d] = tgl.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return tglTeks(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }

/** Normalisasi dua sumber → item kalender. */
function keItem(data) {
  const agenda = data.agenda.map(a => ({ jenis: 'agenda', id: a.id, judul: a.judul, mulai: a.tanggal_mulai, selesai: a.tanggal_selesai || a.tanggal_mulai,
    jam: a.jam_mulai ? a.jam_mulai + (a.jam_selesai ? '–' + a.jam_selesai : '') : '', warna: a.warna || 'biru', asli: a }));
  const tenggat = data.tenggat.map(t => ({ jenis: 'tenggat', id: t.tiket, judul: (t.nomor_surat ? t.nomor_surat + ' · ' : '') + t.perihal, mulai: t.tanggal, selesai: t.tanggal,
    jam: '', warna: t.status === 'Selesai' ? 'hijau' : t.prioritas === 'Mendesak' ? 'oranye' : 'langit', asli: t }));
  return [...tenggat, ...agenda];
}
async function muat(bulan, paksa = false) {
  const s = simpanan.get(bulan);
  if (s && !paksa && Date.now() - s.waktu < 60000) return s.data;
  const data = await api('kalender', { bulan });
  simpanan.set(bulan, { data, waktu: Date.now() });
  return data;
}
const lupakan = () => simpanan.clear();

// ---------------------------------------------------------------- kartu "Agenda" (kolom kanan Beranda): 7 hari ke depan
export function kartuAgenda() {
  return `<section class="kartu pad kartu-agenda" id="kartu-agenda"><div class="kartu-agenda-kepala"><h2>Agenda</h2><span class="meta">(7 hari)</span>
    <button type="button" class="tombol-mini" id="agenda-tambah">${ikon('tambah', 14)} Agenda</button></div><div id="agenda-7" class="agenda-7"><div class="kerangka" style="height:44px"></div></div></section>`;
}
export async function pasangAgenda(w, app, saatBerubah) {
  const kartu = $('#kartu-agenda', w); if (!kartu) return;
  const segar = async paksa => {
    const kini = hariIni(), batas = tambahHari(kini, 6);
    try {
      const b1 = kini.slice(0, 7), b2 = batas.slice(0, 7);
      const data = [await muat(b1, paksa)]; if (b2 !== b1) data.push(await muat(b2, paksa));
      const items = data.flatMap(keItem).filter(i => i.selesai >= kini && i.mulai <= batas)
        .filter((i, n, arr) => arr.findIndex(x => x.jenis === i.jenis && x.id === i.id) === n)
        .sort((a, b) => (a.mulai < kini ? kini : a.mulai).localeCompare(b.mulai < kini ? kini : b.mulai) || a.jam.localeCompare(b.jam));
      $('#agenda-7', w).innerHTML = items.length ? items.slice(0, 8).map(i => `<button type="button" class="baris-agenda" data-item="${esc(i.jenis)}:${esc(i.id)}">
          <span class="titik-warna w-${esc(i.warna)}"></span><span class="baris-agenda-isi"><b>${i.jenis === 'tenggat' ? bendera + ' ' : ''}${esc(i.judul)}</b>
          <span class="meta">${esc(fTanggal(i.mulai < kini ? kini : i.mulai, true).split(',')[0])}${i.jam ? ' · ' + esc(i.jam) : ''}${i.asli.lokasi ? ' · ' + esc(i.asli.lokasi) : ''}</span></span></button>`).join('')
        + (items.length > 8 ? `<span class="meta">+${items.length - 8} lainnya di Kalender</span>` : '')
        : '<p class="meta" style="margin:0">Tidak ada agenda atau tenggat 7 hari ke depan.</p>';
      $$('#agenda-7 [data-item]', w).forEach(b => b.addEventListener('click', () => { const [j, id] = b.dataset.item.split(/:(.*)/s); const it = data.flatMap(keItem).find(x => x.jenis === j && x.id === id); if (it) popover(b, it, app, ubahan); }));
    } catch (e) { $('#agenda-7', w).innerHTML = `<p class="meta" style="margin:0">Agenda belum bisa dimuat. ${esc(e.message)}</p>`; }
  };
  const ubahan = () => { lupakan(); segar(true); saatBerubah && saatBerubah(); };
  $('#agenda-tambah', w).addEventListener('click', () => formAgenda(app, { tanggal_mulai: hariIni() }, ubahan));
  segar(false);
  return { segar, ubahan };
}

// ---------------------------------------------------------------- tampilan Kalender (pengganti tabel Antrean)
export async function tampilKalender(wadah, app, st = {}) {
  st.bulan = st.bulan || hariIni().slice(0, 7);
  const gambar = async paksa => {
    const bulan = st.bulan, n = jumlahHari(bulan), awal = hariPertama(bulan), kini = hariIni();
    wadah.innerHTML = `<div class="kal-kepala"><button type="button" class="tombol-mini" data-geser="-1" aria-label="Bulan sebelumnya">‹</button>
      <b class="kal-judul">${BULAN_P[Number(bulan.slice(5)) - 1]} ${bulan.slice(0, 4)}</b><button type="button" class="tombol-mini" data-geser="1" aria-label="Bulan berikutnya">›</button>
      <button type="button" class="tombol-mini" data-geser="0">Hari ini</button><span class="meta kal-legenda">${bendera} tenggat tiket · ● agenda</span></div>
      <div class="kal-grid" role="grid"><div class="kal-hari">${HARI.map(h => `<span>${h}</span>`).join('')}</div><div class="kal-sel-wadah"><div class="kerangka" style="height:320px;grid-column:1/-1"></div></div></div>`;
    $$('[data-geser]', wadah).forEach(b => b.addEventListener('click', () => { st.bulan = b.dataset.geser === '0' ? hariIni().slice(0, 7) : geserBulan(st.bulan, Number(b.dataset.geser)); gambar(false); }));
    let data;
    try { data = await muat(bulan, paksa); } catch (e) { $('.kal-sel-wadah', wadah).innerHTML = `<p class="meta" style="grid-column:1/-1;padding:16px">${esc(e.message)}</p>`; return; }
    if (st.bulan !== bulan) return;
    const items = keItem(data);
    const sel = [];
    for (let i = 0; i < awal; i++) sel.push('<div class="kal-sel kosong"></div>');
    for (let d = 1; d <= n; d++) {
      const t = tglTeks(...bulan.split('-').map(Number), d);
      const isi = items.filter(i => i.mulai <= t && i.selesai >= t).sort((a, b) => (a.jenis === 'tenggat' ? 0 : 1) - (b.jenis === 'tenggat' ? 0 : 1) || a.jam.localeCompare(b.jam));
      sel.push(`<div class="kal-sel${t === kini ? ' hari-ini' : ''}" data-tgl="${t}"><span class="kal-tgl">${d}</span>${isi.slice(0, 3).map(i => `<button type="button" class="chip-kal w-${esc(i.warna)}${i.jenis === 'tenggat' ? ' tenggat' : ''}" data-item="${esc(i.jenis)}:${esc(i.id)}" title="${esc(i.judul)}">${i.jenis === 'tenggat' ? bendera : ''}<span>${i.jam ? esc(i.jam.slice(0, 5)) + ' ' : ''}${esc(i.judul)}</span></button>`).join('')}${isi.length > 3 ? `<button type="button" class="kal-lagi" data-hari="${t}">+${isi.length - 3} lagi</button>` : ''}</div>`);
    }
    $('.kal-sel-wadah', wadah).innerHTML = sel.join('');
    const ubahan = () => { lupakan(); gambar(true); st.saatBerubah && st.saatBerubah(); };
    $$('.chip-kal', wadah).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const [j, id] = b.dataset.item.split(/:(.*)/s); popover(b, items.find(x => x.jenis === j && x.id === id), app, ubahan); }));
    $$('.kal-lagi', wadah).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); daftarHari(b.dataset.hari, items, app, ubahan); }));
    $$('.kal-sel[data-tgl]', wadah).forEach(c => c.addEventListener('click', () => formAgenda(app, { tanggal_mulai: c.dataset.tgl }, ubahan)));
  };
  st.segar = () => { lupakan(); gambar(true); };
  await gambar(false);
  return st;
}
function daftarHari(t, items, app, ubahan) {
  const isi = items.filter(i => i.mulai <= t && i.selesai >= t);
  modal({ judul: fTanggal(t, true), isi: `<div class="agenda-7">${isi.map(i => `<a class="baris-agenda" ${i.jenis === 'tenggat' ? `href="#/tiket/${encodeURIComponent(i.id)}"` : ''}><span class="titik-warna w-${esc(i.warna)}"></span><span class="baris-agenda-isi"><b>${i.jenis === 'tenggat' ? bendera + ' ' : ''}${esc(i.judul)}</b><span class="meta">${esc(i.jam || (i.jenis === 'tenggat' ? 'Tenggat tiket' : 'Sepanjang hari'))}</span></span></a>`).join('')}</div>`,
    tombol: [{ label: 'Tutup', nilai: null }, { label: 'Tambah agenda', gaya: 'utama', nilai: 'tambah' }] })
    .then(v => { if (v === 'tambah') formAgenda(app, { tanggal_mulai: t }, ubahan); });
}

// ---------------------------------------------------------------- popover klik chip
let popAktif = null;
function tutupPop() { if (popAktif) { popAktif.remove(); popAktif = null; document.removeEventListener('click', luar, true); } }
function luar(e) { if (popAktif && !popAktif.contains(e.target)) tutupPop(); }
function popover(jangkar, it, app, ubahan) {
  tutupPop(); if (!it) return;
  const p = document.createElement('div'); p.className = 'popover-agenda'; p.setAttribute('role', 'dialog');
  const a = it.asli, rentang = it.mulai === it.selesai ? fTanggal(it.mulai, true) : `${fTanggal(it.mulai, true)} – ${fTanggal(it.selesai, true)}`;
  p.innerHTML = it.jenis === 'tenggat'
    ? `<div class="pop-kepala"><span class="titik-warna w-${esc(it.warna)}"></span><b>${bendera} Tenggat tiket</b></div><p class="pop-judul">${esc(it.judul)}</p>
       <p class="meta">${esc(rentang)} · ${esc(a.status)}${a.prioritas ? ' · ' + esc(a.prioritas) : ''}</p><div class="pop-aksi"><a class="tombol-mini" href="#/tiket/${encodeURIComponent(a.tiket)}">Buka tiket</a></div>`
    : `<div class="pop-kepala"><span class="titik-warna w-${esc(it.warna)}"></span><b>Agenda</b></div><p class="pop-judul">${esc(a.judul)}</p>
       <p class="meta">${esc(rentang)}${it.jam ? ' · ' + esc(it.jam) : ''}</p>${a.lokasi ? `<p class="meta">Lokasi: ${esc(a.lokasi)}</p>` : ''}${a.catatan ? `<p class="pop-catatan">${esc(a.catatan)}</p>` : ''}
       ${a.tiket_id ? `<p class="meta">Terkait <a href="#/tiket/${encodeURIComponent(a.tiket_id)}">${esc(a.tiket_id)}</a></p>` : ''}<p class="meta">Oleh ${esc(a.diubah_oleh || a.dibuat_oleh)}</p>
       <div class="pop-aksi"><button type="button" class="tombol-mini" data-p="ubah">Ubah</button><button type="button" class="tombol-mini batal" data-p="hapus">Hapus</button></div>`;
  document.body.appendChild(p); popAktif = p;
  const r = jangkar.getBoundingClientRect(), lebar = Math.min(300, innerWidth - 24);
  p.style.width = lebar + 'px';
  p.style.left = Math.max(12, Math.min(r.left, innerWidth - lebar - 12)) + 'px';
  const bawah = r.bottom + 8 + p.offsetHeight < innerHeight;
  p.style.top = (bawah ? r.bottom + 8 : Math.max(12, r.top - p.offsetHeight - 8)) + scrollY + 'px';
  setTimeout(() => document.addEventListener('click', luar, true));
  const u = p.querySelector('[data-p="ubah"]'), h = p.querySelector('[data-p="hapus"]');
  if (u) u.onclick = () => { tutupPop(); formAgenda(app, a, ubahan); };
  if (h) h.onclick = async () => {
    tutupPop();
    try {
      await api('hapusAgenda', { id: a.id }); ubahan();
      toast('Agenda dihapus.', { aksi: 'Urungkan', lama: 6000, saatAksi: async () => { try { await api('hapusAgenda', { id: a.id, pulihkan: true }); ubahan(); toast('Agenda dipulihkan.'); } catch (e) { toast(e.message, { galat: true }); } } });
    } catch (e) { toast(e.message, { galat: true }); }
  };
}

// ---------------------------------------------------------------- modal tambah/ubah
export function formAgenda(app, a = {}, ubahan) {
  const baru = !a.id;
  return modal({ judul: baru ? 'Agenda baru' : 'Ubah agenda', isi: `<div class="form-agenda">
    <div class="isian-grup" data-kolom="judul"><label for="ag-judul">Judul</label><input id="ag-judul" class="isian" maxlength="120" value="${esc(a.judul || '')}" placeholder="Mis. Rapat koordinasi mitra"><span class="pesan-galat"></span></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="tanggal_mulai"><label for="ag-mulai">Tanggal mulai</label><input id="ag-mulai" type="date" class="isian" value="${esc(a.tanggal_mulai || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="tanggal_selesai"><label for="ag-selesai">Sampai (opsional)</label><input id="ag-selesai" type="date" class="isian" value="${esc(a.tanggal_selesai && a.tanggal_selesai !== a.tanggal_mulai ? a.tanggal_selesai : '')}"><span class="pesan-galat"></span></div></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="jam_mulai"><label for="ag-jm">Jam mulai (opsional)</label><input id="ag-jm" type="time" class="isian" value="${esc(a.jam_mulai || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="jam_selesai"><label for="ag-js">Jam selesai</label><input id="ag-js" type="time" class="isian" value="${esc(a.jam_selesai || '')}"><span class="pesan-galat"></span></div></div>
    <div class="isian-grup"><label for="ag-lokasi">Lokasi</label><input id="ag-lokasi" class="isian" maxlength="160" value="${esc(a.lokasi || '')}" placeholder="Mis. Ruang Rapat DPI / Zoom"></div>
    <div class="isian-grup"><span class="label">Warna</span><div class="pilih-warna" role="radiogroup">${Object.entries(WARNA).map(([k, l]) => `<label class="opsi-warna" title="${l}"><input type="radio" name="ag-warna" value="${k}" ${k === (a.warna || 'biru') ? 'checked' : ''}><span class="titik-warna w-${k}"></span><span class="sr">${l}</span></label>`).join('')}</div></div>
    <div class="isian-grup"><label for="ag-cat">Catatan</label><textarea id="ag-cat" class="isian" rows="3" maxlength="1000">${esc(a.catatan || '')}</textarea></div>
    <div class="isian-grup" data-kolom="tiket_id"><label for="ag-tiket">Terkait tiket (opsional)</label><input id="ag-tiket" class="isian" value="${esc(a.tiket_id || '')}" placeholder="SRT-… / DSN-…"><span class="pesan-galat"></span></div>
    ${baru ? '' : `<p class="meta" style="margin:0">Dibuat ${esc(a.dibuat_oleh)}${a.diubah_oleh ? ` · terakhir diubah ${esc(a.diubah_oleh)}` : ''}</p>`}</div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: baru ? 'Simpan agenda' : 'Simpan perubahan', gaya: 'utama', periksa: async dl => {
      const s = tombolSibuk(dl.querySelectorAll('.aksi .tombol')[1], 'Menyimpan…');
      const d = { id: a.id, versi: a.versi, judul: $('#ag-judul', dl).value, tanggal_mulai: $('#ag-mulai', dl).value, tanggal_selesai: $('#ag-selesai', dl).value,
        jam_mulai: $('#ag-jm', dl).value, jam_selesai: $('#ag-js', dl).value, lokasi: $('#ag-lokasi', dl).value, catatan: $('#ag-cat', dl).value,
        warna: (dl.querySelector('[name="ag-warna"]:checked') || {}).value, tiket_id: $('#ag-tiket', dl).value };
      try { await api('simpanAgenda', d); return true; }
      catch (e) { s.gagal(); if (e instanceof GalatApi && e.kolom && !e.kolom._konflik) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] })
    .then(v => { if (v) { toast(baru ? 'Agenda tersimpan.' : 'Perubahan tersimpan.'); ubahan && ubahan(); } });
}

// segarkan saat tab kembali aktif (lebih dari 60 dtk sejak dimuat)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') document.dispatchEvent(new CustomEvent('copm:agenda-segar')); });
