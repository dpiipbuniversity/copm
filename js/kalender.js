// v2.4 → v3.3 — Agenda & kalender Beranda. Tiga jenis item dengan kode & warna tetap (tidak tergantung status):
//   [SRT] tenggat surat (biru) · [DSN] tenggat desain (kuning) · [AGN] agenda/kegiatan (magenta)
// Bola merah = belum kamu buka sejak terakhir diubah orang lain (per pengguna, dari tabel dibaca).
// Data per bulan disimpan di memori; disegarkan saat tab kembali aktif (> 60 dtk) atau setelah menyimpan.
import { api, GalatApi } from './api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, tombolSibuk, fTanggal, hariIni, BULAN_P } from './ui.js';

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const JENIS_ITEM = { SRT: { label: 'Surat', warna: 'biru' }, DSN: { label: 'Desain', warna: 'kuning' }, AGN: { label: 'Agenda', warna: 'magenta' } };
const simpanan = new Map(); // bulan → { data, waktu }

// ---- tanggal sebagai teks YYYY-MM-DD (tanpa Date zona waktu → tidak bergeser sehari)
const pad = n => String(n).padStart(2, '0');
const tglTeks = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
function geserBulan(bulan, n) { let [y, m] = bulan.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${pad(m)}`; }
const jumlahHari = bulan => { const [y, m] = bulan.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const hariPertama = bulan => { const [y, m] = bulan.split('-').map(Number); return (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; }; // Senin = 0
export function tambahHari(tgl, n) { const [y, m, d] = tgl.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return tglTeks(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }
const hariDari = tgl => { const [y, m, d] = tgl.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export const kode = k => `<span class="kd w-${JENIS_ITEM[k].warna}">[${k}]</span>`;
/** v3.4: chip kebutuhan surat kegiatan. ✓ = sudah ada pengajuannya (klik → tiket); belum = klik → Ajukan surat terisi otomatis & tertaut. */
export const KEBUTUHAN_SURAT = ['Undangan', 'Surat tugas', 'Surat izin'];
export function chipKebutuhan(agendaId, daftar = [], kecil = false) {
  if (!daftar.length) return '';
  return `<span class="keb-surat${kecil ? ' kecil' : ''}">${daftar.map(k => k.tiket
    ? `<a class="chip-keb sudah" href="#/tiket/${encodeURIComponent(k.tiket)}" title="${esc(k.nama)} sudah diajukan (${esc(k.tiket)} · ${esc(k.status)})">✓ ${esc(k.nama)}</a>`
    : `<a class="chip-keb perlu" href="#/ajukan/surat/kegiatan/${encodeURIComponent(agendaId)}/kebutuhan/${encodeURIComponent(k.nama)}" title="Belum diajukan. Klik untuk mengajukan ${esc(k.nama.toLowerCase())} (isian terisi otomatis)">+ ${esc(k.nama)}</a>`).join('')}</span>`;
}
export const centangKebutuhan = (dipilih = [], awalan = 'kb') => `<fieldset class="isian-grup kebutuhan-pilih"><legend>Kebutuhan surat (opsional)</legend><div class="chip-baris">${KEBUTUHAN_SURAT.map((k, i) =>
  `<label class="cek-chip"><input type="checkbox" name="${awalan}-keb" value="${esc(k)}" ${dipilih.includes(k) ? 'checked' : ''}><span>${esc(k)}</span></label>`).join('')}</div>
  <span class="meta">Admin langsung melihat kebutuhan ini di Beranda. Tombolnya membuka form Ajukan surat yang sudah terisi.</span></fieldset>`;
export const bacaCentang = (wadah, awalan = 'kb') => [...wadah.querySelectorAll(`input[name="${awalan}-keb"]:checked`)].map(i => i.value);
export const bola = (baru, judul = 'Belum kamu buka') => baru ? `<span class="titik-baru" title="${judul}" aria-label="${judul}"></span>` : '';

/** Normalisasi dua sumber → item kalender. */
function keItem(data) {
  const agenda = data.agenda.map(a => ({ jenis: 'agenda', kode: 'AGN', id: a.id, judul: a.judul, mulai: a.tanggal_mulai, selesai: a.tanggal_selesai || a.tanggal_mulai,
    jam: a.jam_mulai ? a.jam_mulai + (a.jam_selesai ? '–' + a.jam_selesai : '') : '', baru: !!a.baru, asli: a }));
  const tenggat = data.tenggat.map(t => ({ jenis: 'tenggat', kode: t.jenis === 'Desain' ? 'DSN' : 'SRT', id: t.tiket, judul: (t.nomor_surat ? t.nomor_surat + ' · ' : '') + t.perihal,
    mulai: t.tanggal, selesai: t.tanggal, jam: '', baru: !!t.baru, asli: t }));
  return [...tenggat, ...agenda].map(i => ({ ...i, warna: JENIS_ITEM[i.kode].warna }));
}
async function muat(bulan, paksa = false) {
  const s = simpanan.get(bulan);
  if (s && !paksa && Date.now() - s.waktu < 60000) return s.data;
  const data = await api('kalender', { bulan });
  simpanan.set(bulan, { data, waktu: Date.now() });
  return data;
}
export const lupakan = () => simpanan.clear();
/** Item dalam rentang tanggal (bisa lintas bulan). */
async function itemRentang(dari, sampai, paksa) {
  const bulan = []; for (let b = dari.slice(0, 7); b <= sampai.slice(0, 7); b = geserBulan(b, 1)) bulan.push(b);
  const data = await Promise.all(bulan.map(b => muat(b, paksa)));
  return data.flatMap(keItem).filter(i => i.selesai >= dari && i.mulai <= sampai)
    .filter((i, n, arr) => arr.findIndex(x => x.jenis === i.jenis && x.id === i.id) === n);
}
const cocok = (i, kat) => !kat || (kat === 'Surat' ? i.kode === 'SRT' : kat === 'Desain' ? i.kode === 'DSN' : kat === 'Agenda' ? i.kode === 'AGN' : true);
const urutJam = (a, b) => (a.jam || '99').localeCompare(b.jam || '99') || a.judul.localeCompare(b.judul);

// ---------------------------------------------------------------- #3 agenda harian (di atas Antrean): pita 7 hari + tabel per hari
export function kartuHari() {
  return `<section class="kartu kartu-hari" id="kartu-hari"><div class="kartu-kepala"><h2>Agenda DPI</h2>
    <button type="button" class="tombol-mini" data-hari-geser="-7" aria-label="Minggu sebelumnya">‹</button><b class="kecil" id="hari-judul"></b><button type="button" class="tombol-mini" data-hari-geser="7" aria-label="Minggu berikutnya">›</button>
    <button type="button" class="tombol-mini" data-hari-geser="0">Hari ini</button>
    <button type="button" class="tombol-mini" id="agenda-tambah" style="margin-left:auto">${ikon('tambah', 14)} Agenda</button></div>
    <div class="pita-minggu" id="pita-minggu"></div>
    <div class="gulir-x"><table class="tabel tabel-hari"><thead><tr><th>Jam</th><th>Agenda</th><th class="kol-pemohon">Tempat</th><th class="kol-pemohon">PIC</th></tr></thead><tbody id="baris-hari"><tr><td colspan="4"><div class="kerangka" style="height:40px"></div></td></tr></tbody></table></div>
    <p class="meta" style="margin:0;padding:8px 20px 12px">Semua staf bisa menambah dan mengubah agenda. Centang kebutuhan surat (undangan, surat tugas, surat izin) di agenda agar admin langsung tahu.</p></section>`;
}
export function pasangHari(w, app, saatBerubah) {
  const st = { tgl: hariIni() };
  const senin = t => tambahHari(t, -((hariDari(t) + 6) % 7));
  const segar = async paksa => {
    if (!$('#kartu-hari', w)) return;
    const awal = senin(st.tgl), akhir = tambahHari(awal, 6), kini = hariIni();
    let items = [];
    try { items = await itemRentang(awal, akhir, paksa); } catch (e) { $('#baris-hari', w).innerHTML = `<tr><td colspan="4" class="meta">${esc(e.message)}</td></tr>`; return; }
    const ag = items.filter(i => i.kode === 'AGN');
    $('#hari-judul', w).textContent = `${fTanggal(awal).replace(/ \d{4}$/, '')} – ${fTanggal(akhir)}`;
    $('#pita-minggu', w).innerHTML = Array.from({ length: 7 }, (_, n) => {
      const t = tambahHari(awal, n), isi = items.filter(i => i.mulai <= t && i.selesai >= t);
      const titik = ['AGN', 'SRT', 'DSN'].filter(k => isi.some(i => i.kode === k)).map(k => `<i class="w-${JENIS_ITEM[k].warna}"></i>`).join('');
      return `<button type="button" data-tgl="${t}" aria-pressed="${t === st.tgl}" class="${t === kini ? 'hari-ini' : ''}" title="${isi.length} item"><span class="h">${HARI[n]}</span><b>${Number(t.slice(8))}</b><span class="n">${titik}</span></button>`;
    }).join('');
    const hari = ag.filter(i => i.mulai <= st.tgl && i.selesai >= st.tgl).sort(urutJam);
    const tenggat = items.filter(i => i.kode !== 'AGN' && i.mulai === st.tgl);
    $('#baris-hari', w).innerHTML = (hari.length ? hari.map(i => `<tr data-agenda="${esc(i.id)}"><td class="jam-kol">${esc(i.jam || 'Sepanjang hari')}</td>
        <td>${bola(i.baru)}${kode('AGN')} <b style="font-weight:500">${esc(i.judul)}</b>${i.asli.dana_n ? ` <span class="lencana">${ikon('koin', 12)} ${i.asli.dana_n} dana</span>` : ''}${chipKebutuhan(i.id, i.asli.kebutuhan, true)}${i.mulai !== i.selesai ? `<div class="meta">${esc(fTanggal(i.mulai))} – ${esc(fTanggal(i.selesai))}</div>` : ''}<div class="meta kol-pemohon-kecil">${esc([i.asli.lokasi, i.asli.pic].filter(Boolean).join(' · '))}</div></td>
        <td class="kol-pemohon">${esc(i.asli.lokasi || '—')}</td><td class="kol-pemohon">${esc(i.asli.pic || i.asli.dibuat_oleh || '—')}</td></tr>`).join('')
      : `<tr><td colspan="4" class="kosong-hari meta">Tidak ada agenda pada ${esc(HARI_P[hariDari(st.tgl)])}, ${esc(fTanggal(st.tgl))}. <button type="button" class="tombol-mini" data-tambah-hari>${ikon('tambah', 12)} Tambah</button></td></tr>`)
      + (tenggat.length ? `<tr><td class="jam-kol">Tenggat</td><td colspan="3">${tenggat.map(i => `<a href="#/tiket/${encodeURIComponent(i.id)}" class="lencana" style="margin:2px 4px 2px 0">${bola(i.baru)}${kode(i.kode)} ${esc(i.judul.slice(0, 60))}</a>`).join('')}</td></tr>` : '');
    $$('#pita-minggu [data-tgl]', w).forEach(b => b.onclick = () => { st.tgl = b.dataset.tgl; segar(false); });
    $$('#baris-hari tr[data-agenda]', w).forEach(tr => tr.onclick = e => { if (e.target.closest('a,button')) return; const it = items.find(x => x.id === tr.dataset.agenda); popover(tr.querySelector('b'), it, app, ubahan); });
    const th = $('[data-tambah-hari]', w); if (th) th.onclick = () => formAgenda(app, { tanggal_mulai: st.tgl }, ubahan);
  };
  const ubahan = () => { lupakan(); segar(true); saatBerubah && saatBerubah(); };
  $$('[data-hari-geser]', w).forEach(b => b.onclick = () => { const n = Number(b.dataset.hariGeser); st.tgl = n ? tambahHari(st.tgl, n) : hariIni(); segar(false); });
  $('#agenda-tambah', w).onclick = () => formAgenda(app, { tanggal_mulai: st.tgl }, ubahan);
  segar(false);
  return { segar, ubahan };
}

/** Daftar agenda (untuk Tabel Antrean saat filter "Agenda"): 60 hari ke depan + 7 hari lalu. */
export async function barisAgenda(app, ubahan) {
  const kini = hariIni();
  const items = (await itemRentang(tambahHari(kini, -7), tambahHari(kini, 60))).filter(i => i.kode === 'AGN').sort((a, b) => a.mulai.localeCompare(b.mulai) || urutJam(a, b));
  return { items, html: items.length ? items.map(i => `<tr data-agenda="${esc(i.id)}" class="${i.selesai < kini ? 'redup' : ''}"><td class="sel-label">${bola(i.baru)}${kode('AGN')} <b style="font-weight:500">${esc(i.judul)}</b><div class="meta kol-pemohon-kecil">${esc(i.asli.pic || i.asli.dibuat_oleh)}</div></td>
      <td class="kol-pemohon">${esc(i.asli.pic || i.asli.dibuat_oleh)}</td><td style="white-space:nowrap">${esc(fTanggal(i.mulai))}${i.jam ? '<div class="meta">' + esc(i.jam) + '</div>' : ''}</td><td>${esc(i.asli.lokasi || '—')}</td></tr>`).join('')
    : '<tr><td colspan="4" class="redup" style="padding:24px 20px">Belum ada agenda 60 hari ke depan.</td></tr>' };
}
export function pasangBarisAgenda(tbody, items, app, ubahan) {
  $$('tr[data-agenda]', tbody).forEach(tr => tr.onclick = () => popover(tr.querySelector('b'), items.find(x => x.id === tr.dataset.agenda), app, ubahan));
}

// ---------------------------------------------------------------- tampilan Kalender (pengganti tabel Antrean)
export async function tampilKalender(wadah, app, st = {}) {
  st.bulan = st.bulan || hariIni().slice(0, 7);
  const gambar = async paksa => {
    const bulan = st.bulan, n = jumlahHari(bulan), awal = hariPertama(bulan), kini = hariIni();
    wadah.innerHTML = `<div class="kal-kepala"><button type="button" class="tombol-mini" data-geser="-1" aria-label="Bulan sebelumnya">‹</button>
      <b class="kal-judul">${BULAN_P[Number(bulan.slice(5)) - 1]} ${bulan.slice(0, 4)}</b><button type="button" class="tombol-mini" data-geser="1" aria-label="Bulan berikutnya">›</button>
      <button type="button" class="tombol-mini" data-geser="0">Hari ini</button><span class="meta kal-legenda">${kode('SRT')} surat · ${kode('DSN')} desain · ${kode('AGN')} agenda · ${bola(true)} belum dibuka</span></div>
      <div class="kal-grid" role="grid"><div class="kal-hari">${HARI.map(h => `<span>${h}</span>`).join('')}</div><div class="kal-sel-wadah"><div class="kerangka" style="height:320px;grid-column:1/-1"></div></div></div>`;
    $$('[data-geser]', wadah).forEach(b => b.addEventListener('click', () => { st.bulan = b.dataset.geser === '0' ? hariIni().slice(0, 7) : geserBulan(st.bulan, Number(b.dataset.geser)); gambar(false); }));
    let data;
    try { data = await muat(bulan, paksa); } catch (e) { $('.kal-sel-wadah', wadah).innerHTML = `<p class="meta" style="grid-column:1/-1;padding:16px">${esc(e.message)}</p>`; return; }
    if (st.bulan !== bulan) return;
    const items = keItem(data).filter(i => cocok(i, st.kat));
    const sel = [];
    for (let i = 0; i < awal; i++) sel.push('<div class="kal-sel kosong"></div>');
    for (let d = 1; d <= n; d++) {
      const t = tglTeks(...bulan.split('-').map(Number), d);
      const isi = items.filter(i => i.mulai <= t && i.selesai >= t).sort((a, b) => (a.kode === 'AGN' ? 1 : 0) - (b.kode === 'AGN' ? 1 : 0) || urutJam(a, b));
      sel.push(`<div class="kal-sel${t === kini ? ' hari-ini' : ''}" data-tgl="${t}"><span class="kal-tgl">${d}</span>${isi.slice(0, 3).map(i => `<button type="button" class="chip-kal w-${i.warna}" data-item="${esc(i.jenis)}:${esc(i.id)}" title="[${i.kode}] ${esc(i.judul)}">${bola(i.baru)}<b class="kd-mini">${i.kode}</b><span>${i.jam ? esc(i.jam.slice(0, 5)) + ' ' : ''}${esc(i.judul)}</span></button>`).join('')}${isi.length > 3 ? `<button type="button" class="kal-lagi" data-hari="${t}">+${isi.length - 3} lagi${isi.slice(3).some(i => i.baru) ? ' ' + bola(true) : ''}</button>` : ''}</div>`);
    }
    $('.kal-sel-wadah', wadah).innerHTML = sel.join('');
    const ubahan = () => { lupakan(); gambar(true); st.saatBerubah && st.saatBerubah(); };
    $$('.chip-kal', wadah).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const [j, id] = b.dataset.item.split(/:(.*)/s); popover(b, items.find(x => x.jenis === j && x.id === id), app, ubahan); }));
    $$('.kal-lagi', wadah).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); daftarHari(b.dataset.hari, items, app, ubahan); }));
    $$('.kal-sel[data-tgl]', wadah).forEach(c => c.addEventListener('click', () => formAgenda(app, { tanggal_mulai: c.dataset.tgl }, ubahan)));
  };
  st.segar = () => { lupakan(); gambar(true); };
  st.gambar = gambar;
  await gambar(false);
  return st;
}
function daftarHari(t, items, app, ubahan) {
  const isi = items.filter(i => i.mulai <= t && i.selesai >= t).sort(urutJam);
  modal({ judul: fTanggal(t, true), isi: `<div class="agenda-7">${isi.map(i => `<a class="baris-agenda" ${i.jenis === 'tenggat' ? `href="#/tiket/${encodeURIComponent(i.id)}"` : `href="#/kegiatan/${encodeURIComponent(i.id)}"`}><span class="titik-warna w-${i.warna}"></span><span class="baris-agenda-isi"><b>${bola(i.baru)}${kode(i.kode)} ${esc(i.judul)}</b><span class="meta">${esc(i.jam || (i.jenis === 'tenggat' ? 'Tenggat tiket' : 'Sepanjang hari'))}</span></span></a>`).join('')}</div>`,
    tombol: [{ label: 'Tutup', nilai: null }, { label: 'Tambah agenda', gaya: 'utama', nilai: 'tambah' }] })
    .then(v => { if (v === 'tambah') formAgenda(app, { tanggal_mulai: t }, ubahan); });
}

// ---------------------------------------------------------------- popover klik item
let popAktif = null;
function tutupPop() { if (popAktif) { popAktif.remove(); popAktif = null; document.removeEventListener('click', luar, true); } }
function luar(e) { if (popAktif && !popAktif.contains(e.target)) tutupPop(); }
function popover(jangkar, it, app, ubahan) {
  tutupPop(); if (!it) return;
  const p = document.createElement('div'); p.className = 'popover-agenda'; p.setAttribute('role', 'dialog');
  const a = it.asli, rentang = it.mulai === it.selesai ? fTanggal(it.mulai, true) : `${fTanggal(it.mulai, true)} – ${fTanggal(it.selesai, true)}`;
  const modDana = !(app.ref && app.ref.pengaturan && app.ref.pengaturan.modul_dana === 'tidak') && app.izin('dana_ajukan');
  p.innerHTML = it.jenis === 'tenggat'
    ? `<div class="pop-kepala">${kode(it.kode)}<b>Tenggat ${it.kode === 'DSN' ? 'desain' : 'surat'}</b></div><p class="pop-judul">${esc(it.judul)}</p>
       <p class="meta">${esc(rentang)} · ${esc(a.status)}${a.prioritas ? ' · ' + esc(a.prioritas) : ''}${a.pemohon ? ' · ' + esc(a.pemohon) : ''}</p><div class="pop-aksi"><a class="tombol-mini" href="#/tiket/${encodeURIComponent(a.tiket)}">Buka tiket</a></div>`
    : `<div class="pop-kepala">${kode('AGN')}<b>Agenda</b></div><p class="pop-judul">${esc(a.judul)}</p>
       <p class="meta">${esc(rentang)}${it.jam ? ' · ' + esc(it.jam) : ''}</p>${a.lokasi ? `<p class="meta">Tempat: ${esc(a.lokasi)}</p>` : ''}${a.pic ? `<p class="meta">PIC: ${esc(a.pic)}</p>` : ''}${a.catatan ? `<p class="pop-catatan">${esc(a.catatan)}</p>` : ''}${(a.kebutuhan || []).length ? `<p class="meta" style="margin:6px 0 2px">Kebutuhan surat</p>${chipKebutuhan(a.id, a.kebutuhan)}` : ''}
       ${a.tiket_id ? `<p class="meta">Terkait <a href="#/tiket/${encodeURIComponent(a.tiket_id)}">${esc(a.tiket_id)}</a></p>` : ''}<p class="meta">Oleh ${esc(a.diubah_oleh || a.dibuat_oleh)}</p>
       <div class="pop-aksi">${modDana ? `<a class="tombol-mini" href="#/kegiatan/${encodeURIComponent(a.id)}">${ikon('koin', 12)} Dana & surat${a.dana_n ? ' (' + a.dana_n + ')' : ''}</a>` : ''}<button type="button" class="tombol-mini" data-p="ubah">Ubah</button><button type="button" class="tombol-mini batal" data-p="hapus">Hapus</button></div>`;
  document.body.appendChild(p); popAktif = p;
  const r = jangkar.getBoundingClientRect(), lebar = Math.min(320, innerWidth - 24);
  p.style.width = lebar + 'px';
  p.style.left = Math.max(12, Math.min(r.left, innerWidth - lebar - 12)) + 'px';
  const bawah = r.bottom + 8 + p.offsetHeight < innerHeight;
  p.style.top = (bawah ? r.bottom + 8 : Math.max(12, r.top - p.offsetHeight - 8)) + scrollY + 'px';
  setTimeout(() => document.addEventListener('click', luar, true));
  // agenda yang dibuka → bola merah hilang (tenggat tiket ditandai saat tiketnya dibuka)
  if (it.jenis === 'agenda' && it.baru) { it.baru = false; a.baru = false; api('tandaiDibaca', { tiket: a.id }).then(() => { lupakan(); document.dispatchEvent(new CustomEvent('copm:agenda-dibaca')); }).catch(() => {}); }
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
  const saya = ((app.ref && app.ref.pengguna) || []).find(u => u.nama === app.nama);
  return modal({ judul: baru ? 'Agenda baru' : 'Ubah agenda', isi: `<div class="form-agenda">
    <div class="isian-grup" data-kolom="judul"><label for="ag-judul">Judul</label><input id="ag-judul" class="isian" maxlength="120" value="${esc(a.judul || '')}" placeholder="Mis. Rapat koordinasi mitra"><span class="pesan-galat"></span></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="tanggal_mulai"><label for="ag-mulai">Tanggal mulai</label><input id="ag-mulai" type="date" class="isian" value="${esc(a.tanggal_mulai || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="tanggal_selesai"><label for="ag-selesai">Sampai (opsional)</label><input id="ag-selesai" type="date" class="isian" value="${esc(a.tanggal_selesai && a.tanggal_selesai !== a.tanggal_mulai ? a.tanggal_selesai : '')}"><span class="pesan-galat"></span></div></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="jam_mulai"><label for="ag-jm">Jam mulai (opsional)</label><input id="ag-jm" type="time" class="isian" value="${esc(a.jam_mulai || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="jam_selesai"><label for="ag-js">Jam selesai</label><input id="ag-js" type="time" class="isian" value="${esc(a.jam_selesai || '')}"><span class="pesan-galat"></span></div></div>
    <div class="grid-2"><div class="isian-grup"><label for="ag-lokasi">Tempat</label><input id="ag-lokasi" class="isian" maxlength="160" value="${esc(a.lokasi || '')}" placeholder="Mis. Ruang Rapat DPI / Zoom"></div>
      <div class="isian-grup"><label for="ag-pic">PIC</label><input id="ag-pic" class="isian" maxlength="120" value="${esc(baru ? ((saya && saya.nama_panggilan) || '') : (a.pic || ''))}" placeholder="Nama penanggung jawab" list="ag-pic-saran"><datalist id="ag-pic-saran">${((app.ref && app.ref.pengguna) || []).map(u => `<option value="${esc(u.nama_panggilan || u.nama)}">`).join('')}</datalist></div></div>
    <div class="isian-grup"><label for="ag-cat">Catatan</label><textarea id="ag-cat" class="isian" rows="3" maxlength="1000" placeholder="Rincian singkat: susunan acara, peserta, dsb.">${esc(a.catatan || '')}</textarea></div>
    ${centangKebutuhan(a.kebutuhan_surat ? String(a.kebutuhan_surat).split(',') : [], 'ag')}
    <div class="isian-grup" data-kolom="tiket_id"><label for="ag-tiket">Terkait tiket (opsional)</label><input id="ag-tiket" class="isian" value="${esc(a.tiket_id || '')}" placeholder="SRT-… / DSN-…"><span class="pesan-galat"></span></div>
    ${baru ? '<p class="meta" style="margin:0">Setelah tersimpan, buka agenda untuk menambah pengajuan dana dan surat terkait.</p>' : `<p class="meta" style="margin:0">Dibuat ${esc(a.dibuat_oleh)}${a.diubah_oleh ? ` · terakhir diubah ${esc(a.diubah_oleh)}` : ''}</p>`}</div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: baru ? 'Simpan agenda' : 'Simpan perubahan', gaya: 'utama', periksa: async dl => {
      const s = tombolSibuk(dl.querySelectorAll('.aksi .tombol')[1], 'Menyimpan…');
      const d = { id: a.id, versi: a.versi, judul: $('#ag-judul', dl).value, tanggal_mulai: $('#ag-mulai', dl).value, tanggal_selesai: $('#ag-selesai', dl).value,
        jam_mulai: $('#ag-jm', dl).value, jam_selesai: $('#ag-js', dl).value, lokasi: $('#ag-lokasi', dl).value, pic: $('#ag-pic', dl).value, catatan: $('#ag-cat', dl).value,
        warna: a.warna || 'biru', tiket_id: $('#ag-tiket', dl).value, kebutuhan_surat: bacaCentang(dl, 'ag') };
      try { return await api('simpanAgenda', d); }
      catch (e) { s.gagal(); if (e instanceof GalatApi && e.kolom && !e.kolom._konflik) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] })
    .then(v => { if (v) { toast(baru ? 'Agenda tersimpan.' : 'Perubahan tersimpan.'); lupakan(); ubahan && ubahan(v); document.dispatchEvent(new CustomEvent('copm:kebutuhan-segar')); } return v; });
}

// segarkan saat tab kembali aktif (lebih dari 60 dtk sejak dimuat)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') document.dispatchEvent(new CustomEvent('copm:agenda-segar')); });
