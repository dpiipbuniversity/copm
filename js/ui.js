// Komponen kecil: escape, tanggal, ikon, toast, modal (pengganti alert/confirm), galat per isian, salin, animasi.
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tgl(iso) { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
/** "Sen, 23 Nov 2026" */
export function fTanggal(iso, panjang) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return '—';
  const d = tgl(iso);
  return panjang ? `${HARI_P[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN_P[d.getUTCMonth()]} ${d.getUTCFullYear()}` : `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function fWaktu(iso) { return /T\d{2}:\d{2}/.test(iso || '') ? String(iso).slice(11, 16).replace(':', '.') : ''; }
export function fTanggalWaktu(iso) { return fTanggal(iso) + (fWaktu(iso) ? ', ' + fWaktu(iso) : ''); }
export function hariIni() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
export function tambahHari(iso, n) { const d = tgl(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function sapaan() { const j = new Date(Date.now() + 7 * 3600e3).getUTCHours(); return j < 11 ? 'pagi' : j < 15 ? 'siang' : j < 18 ? 'sore' : 'malam'; }
export function inisial(nama) { return String(nama || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase(); }
/** Sama dengan server (lib.hitungPrioritas): ≤2 hari kerja → Mendesak; ≤7 hari → Terjadwal; lainnya Biasa. */
export function hitungPrioritas(batas, dari = hariIni()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(batas || '')) return 'Biasa';
  let n = 0, t = dari;
  while (t < batas && n < 3) { t = tambahHari(t, 1); const w = tgl(t).getUTCDay(); if (w && w !== 6) n++; }
  if (batas <= dari || n <= 2) return 'Mendesak';
  return (tgl(batas) - tgl(dari)) / 864e5 <= 7 ? 'Terjadwal' : 'Biasa';
}

export function pilStatus(status, sub) {
  const w = { Baru: 'langit', Antre: 'abu', Diproses: 'biru', Selesai: 'hijau', Dibatalkan: 'merah' }[status] || 'abu';
  return `<span class="pil ${w}">${esc(status)}${sub ? ' · ' + esc(sub) : ''}</span>`;
}
/**
 * #16 Label antrean: baris utama [nomor surat]_[perihal]_[DRAFT|SIGN] (pola sama dengan nama berkas di Drive),
 * SRT-… kecil di bawahnya. Tanpa nomor (belum dipasang / desain): perihal saja + SRT-… kecil.
 * SIGN bila Selesai (berkas Final sudah ada), selain itu DRAFT. SRT-… tetap ID internal (URL, log, sheet).
 */
export function kodeTahap(b) { return b.status === 'Selesai' ? 'SIGN' : 'DRAFT'; }
export function teksLabel(b) { return b.nomor_surat ? `${b.nomor_surat}_${b.perihal}_${kodeTahap(b)}` : String(b.perihal || ''); }
export function labelSurat(b, href) {
  const isi = b.nomor_surat
    ? `<span class="lbl-nomor">${esc(b.nomor_surat)}</span><span class="lbl-sep">_</span>${esc(b.perihal)}<span class="lbl-sep">_</span><span class="lbl-kode ${kodeTahap(b) === 'SIGN' ? 'sign' : ''}">${kodeTahap(b)}</span>`
    : esc(b.perihal);
  const utama = href ? `<a class="perihal label-antre" href="${href}" title="${esc(teksLabel(b))}">${isi}</a>` : `<span class="perihal label-antre" title="${esc(teksLabel(b))}">${isi}</span>`;
  return `${utama}<span class="meta lbl-tiket">${esc(b.tiket)}</span>`;
}
export function pilPrioritas(p) {
  const w = { Mendesak: 'kuning', Terjadwal: 'biru', Biasa: 'abu' }[p] || 'abu';
  return `<span class="pil ${w}">${esc(p || 'Biasa')}</span>`;
}

// ---------------------------------------------------------------- ikon garis (digambar sendiri, 24×24)
const P = {
  rumah: '<path d="M3 11l9-7 9 7v9H3z"/>', arsip: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 13h6"/>',
  nomor: '<path d="M9 4L7 20M17 4l-2 16M4 9h17M3 15h17"/>', orang: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 5h5M16 10h5"/>',
  lain: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  lonceng: '<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 004 0"/>',
  surat: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 6l8 6 8-6"/>', pena: '<path d="M12 20l8-8-4-4-8 8v4h4z"/><path d="M14 6l4 4"/>',
  salin: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  wa: '<path d="M4 20l1.4-4A8 8 0 1112 20a8 8 0 01-4-1z"/>', unggah: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/>',
  kembali: '<path d="M15 6l-6 6 6 6"/>', cek: '<path d="M5 12l5 5 9-10"/>', tambah: '<path d="M12 5v14M5 12h14"/>', cari: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  bulan: '<path d="M20 14A8 8 0 1110 4a7 7 0 0010 10z"/>', matahari: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  keluar: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>', tautan: '<path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1"/><path d="M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1"/>',
  unduh: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 18v2h16v-2"/>', tutup: '<path d="M6 6l12 12M18 6L6 18"/>', jam: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  kalender: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3"/>', piala: '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8"/>',
  gir: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  layar: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', saklar: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/>',
  data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  kunci: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', sistem: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  gambar: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', sinkron: '<path d="M20 11a8 8 0 00-14.7-4.4L4 8M4 4v4h4M4 13a8 8 0 0014.7 4.4L20 16M20 20v-4h-4"/>',
  koin: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>'
};
// v3.3: daftar jenis surat (sesuai E-Office, sama dengan server) & daftar ekosistem dari data pengguna
export const JENIS_SURAT = ['Surat Umum', 'Surat Keputusan', 'Surat Tugas', 'Memo', 'Permohonan', 'Pemberitahuan', 'Lain-lain'];
// v3.4: kode RKA dari Pengaturan (rka_daftar: "KODE | Nama | warna" per baris). Warna = salah satu WARNA_RKA.
export const WARNA_RKA = ['hijau-muda', 'kuning-muda', 'coklat', 'merah-muda', 'biru-abu', 'oranye-tua', 'hijau-tua', 'abu', 'biru', 'ungu'];
export const RKA_BAWAAN = 'E1.001.56 | Operasional Kantor | hijau-muda\nA1.009.01 | Program Mobility | kuning-muda\nA1.008.01 | Program Pengembangan | coklat\nA4.010.01 | TIAS | merah-muda\nA4.014.04 | DAPT | biru-abu\nA4.006.01 | VISA | oranye-tua\nE1.025.01 | Rector Scholarship | hijau-tua\nE2.010.02 | Summer Course | abu';
export const bacaRka = teks => String(teks || '').split(/\n+/).map(b => b.split('|').map(x => x.trim())).filter(b => b[0]).map(([kode, nama = '', warna = 'abu']) => ({ kode, nama, warna: WARNA_RKA.includes(warna) ? warna : 'abu' }));
export const daftarRka = app => bacaRka((app && app.ref && app.ref.pengaturan && app.ref.pengaturan.rka_daftar) || RKA_BAWAAN);
/** Cocokkan teks bebas (mis. "A1.009.01 (Program Mobility)" atau "Program Mobility") ke kode RKA; tidak cocok → teks apa adanya. */
export const normalRka = (app, v) => { const t = String(v || '').trim(); if (!t) return ''; const l = t.toLowerCase(); const r = daftarRka(app).find(x => l.startsWith(x.kode.toLowerCase()) || l === x.nama.toLowerCase()); return r ? r.kode : t; };
export const chipRka = (app, kode) => { if (!kode) return '—'; const r = daftarRka(app).find(x => x.kode === kode); return r ? `<span class="chip-rka rka-${r.warna}" title="RKA ${esc(r.kode)}">${esc(r.kode)} (${esc(r.nama)})</span>` : `<span class="lencana" title="Kode RKA belum ada di daftar">${esc(kode)}</span>`; };
// v3.4: nomor KAK skema hibah (3.6, 4.1, …) tidak ditampilkan; cukup nama skema + singkatan untuk lencana & kode usulan.
const SINGKAT_SKEMA = { '3.6': 'JS', '3.7': 'PD-DN', '3.8': 'PD-LN', '4.1-OUT': 'OUT', '4.1-IN': 'IN', '4.2': 'SC' };
export const singkatSkema = k => SINGKAT_SKEMA[k] || String(k || '').replace(/^[\d.]+-?/, '') || 'HB';
export const kodeTampil = t => { const m = String(t || '').match(/^(.+?)-(\d{2})-(\d{3,})$/); return m ? `${singkatSkema(m[1])}-${m[2]}-${m[3]}` : String(t || ''); };
export const daftarEkosistem = app => [...new Set([...String((app.ref && app.ref.pengaturan && app.ref.pengaturan.ekosistem_daftar) || '').split(/[,\n]/), ...((app.ref && app.ref.pengguna) || []).map(u => u.ekosistem)].map(e => String(e || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
export const fRp = v => v === '' || v === null || v === undefined ? '—' : 'Rp' + Number(String(v).replace(/[^\d]/g, '') || 0).toLocaleString('id-ID');
export const ikon = (n, ukuran = 18) => `<svg aria-hidden="true" width="${ukuran}" height="${ukuran}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;
export const HIAS = `<svg class="hias" aria-hidden="true" width="260" height="260" viewBox="0 0 260 260"><defs><linearGradient id="hg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#233A90"/><stop offset="1" stop-color="#38BDF8"/></linearGradient><linearGradient id="hg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBBF24"/><stop offset="1" stop-color="#F97316"/></linearGradient></defs><circle cx="130" cy="130" r="118" fill="none" stroke="url(#hg1)" stroke-width="1.5" opacity=".35"/><circle cx="130" cy="130" r="88" fill="none" stroke="url(#hg1)" stroke-width="1.5" opacity=".5"/><circle cx="130" cy="130" r="58" fill="none" stroke="url(#hg2)" stroke-width="1.5" opacity=".7"/><circle cx="188" cy="130" r="10" fill="url(#hg2)"/><circle cx="76" cy="188" r="6" fill="url(#hg1)"/></svg>`;

// ---------------------------------------------------------------- toast
export function toast(pesan, opsi = {}) {
  const w = document.getElementById('toast');
  const t = document.createElement('div');
  t.className = 'toast' + (opsi.galat ? ' galat' : '');
  t.innerHTML = `${!opsi.galat && opsi.ok !== false ? `<span class="toast-cek">${ikon('cek', 16)}</span>` : ''}<span>${esc(pesan)}</span>${opsi.aksi ? `<button type="button">${esc(opsi.aksi)}</button>` : ''}`;
  if (opsi.aksi) t.querySelector('button').onclick = () => { opsi.saatAksi && opsi.saatAksi(); t.remove(); };
  w.appendChild(t);
  setTimeout(() => { t.classList.add('pergi'); setTimeout(() => t.remove(), gerakMs(160)); }, opsi.lama || (opsi.galat ? 6000 : 3200));
}

// ---------------------------------------------------------------- #13 interaksi mikro (120–220 ms, hanya transform/opacity)
const hemat = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Lama jeda animasi; 0 bila pengguna memilih kurangi gerak. */
export const gerakMs = ms => (hemat() ? 0 : ms);
/** Ganti isi elemen dengan efek larut (opacity + geser kecil). */
function tukarIsi(el, html) {
  if (!el.querySelector(':scope > .isi-tukar')) el.innerHTML = `<span class="isi-tukar">${el.innerHTML}</span>`;
  el.classList.add('tukar-keluar');
  setTimeout(() => { el.innerHTML = `<span class="isi-tukar">${html}</span>`; el.classList.remove('tukar-keluar'); el.classList.add('tukar-masuk'); setTimeout(() => el.classList.remove('tukar-masuk'), gerakMs(200)); }, gerakMs(120));
}
/**
 * Text state swap untuk tombol: Kirim → Mengirim… → Terkirim ✓ (lalu kembali).
 * const s = tombolSibuk(btn, 'Mengirim…'); … s.ok('Terkirim'); / s.gagal();
 */
export function tombolSibuk(btn, teksSibuk) {
  if (!btn) return { ok() {}, gagal() {}, kembali() {} };
  const asli = btn.dataset.asli || (btn.dataset.asli = btn.innerHTML);
  btn.setAttribute('aria-busy', 'true');
  tukarIsi(btn, `<span class="titik-sibuk" aria-hidden="true"></span>${esc(teksSibuk)}`);
  const kembali = () => { btn.removeAttribute('aria-busy'); btn.classList.remove('tombol-ok'); tukarIsi(btn, asli); delete btn.dataset.asli; };
  return {
    ok(teksOk, tahan = 1400) {
      btn.removeAttribute('aria-busy'); btn.classList.add('tombol-ok');
      tukarIsi(btn, `<span class="cek-pop">${ikon('cek', 16)}</span>${esc(teksOk)}`);
      setTimeout(() => { if (document.body.contains(btn)) kembali(); }, tahan);
    },
    gagal() { kembali(); goyang(btn); },
    kembali
  };
}
/** Icon swap salin → centang pada tombol yang diklik (dipanggil oleh salin()). */
export function tandaTersalin(el) {
  if (!el) return;
  const svg = el.querySelector('svg');
  if (!svg) { el.classList.remove('angka-pop'); void el.offsetWidth; el.classList.add('angka-pop'); return; }
  if (el.dataset.ikonAsli) return; // masih menampilkan centang
  el.dataset.ikonAsli = svg.outerHTML;
  const cek = document.createElement('span'); cek.className = 'cek-pop ikon-tukar'; cek.innerHTML = ikon('cek', Number(svg.getAttribute('width')) || 18);
  svg.replaceWith(cek); el.classList.add('tersalin');
  setTimeout(() => { const t = document.createElement('template'); t.innerHTML = el.dataset.ikonAsli; cek.replaceWith(t.content.firstChild); el.classList.remove('tersalin'); delete el.dataset.ikonAsli; }, 1500);
}

// ---------------------------------------------------------------- modal
let fokusSebelum = null;
export function modal({ judul, isi = '', tombol = [{ label: 'Tutup', nilai: null }], saatBuka }) {
  return new Promise(selesai => {
    fokusSebelum = document.activeElement;
    const w = document.getElementById('modal-wadah');
    w.innerHTML = `<div class="modal-latar"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-judul">
      <h2 id="modal-judul" style="font-size:18px">${esc(judul)}</h2><div class="modal-isi">${isi}</div>
      <div class="aksi">${tombol.map((t, i) => `<button type="button" class="tombol ${t.gaya || ''}" data-i="${i}">${esc(t.label)}</button>`).join('')}</div></div></div>`;
    const latar = w.firstElementChild, dlg = latar.firstElementChild;
    const tutup = nilai => { w.innerHTML = ''; document.removeEventListener('keydown', kunci); fokusSebelum && fokusSebelum.focus && fokusSebelum.focus(); selesai(nilai); };
    const kunci = e => { if (e.key === 'Escape') tutup(null); };
    document.addEventListener('keydown', kunci);
    latar.addEventListener('click', e => { if (e.target === latar) tutup(null); });
    dlg.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', async () => {
      const t = tombol[Number(b.dataset.i)];
      if (t.periksa) { const v = await t.periksa(dlg); if (v === false) return; tutup(v); } else tutup(t.nilai);
    }));
    (dlg.querySelector('input,textarea,select') || dlg.querySelector('.utama') || dlg.querySelector('button')).focus();
    saatBuka && saatBuka(dlg, tutup);
  });
}
export const konfirmasi = (judul, isi, label = 'Ya, lanjutkan', bahaya) =>
  modal({ judul, isi: `<p style="margin:0">${isi}</p>`, tombol: [{ label: 'Batal', nilai: false, gaya: 'hantu' }, { label, nilai: true, gaya: bahaya ? 'bahaya' : 'utama' }] });

// ---------------------------------------------------------------- galat per isian + goyang
export function bersihkanGalat(form) { $$('.isian-salah', form).forEach(x => x.classList.remove('isian-salah')); $$('.pesan-galat', form).forEach(x => { x.textContent = ''; }); }
export function tampilkanGalat(form, kolom, pesanUmum) {
  bersihkanGalat(form);
  let pertama = null;
  for (const [k, pesan] of Object.entries(kolom || {})) {
    const g = form.querySelector(`[data-kolom="${k}"]`);
    if (!g) continue;
    g.classList.add('isian-salah');
    const p = g.querySelector('.pesan-galat'); if (p) p.textContent = pesan;
    goyang(g);
    if (!pertama) pertama = g;
  }
  if (pertama) { pertama.scrollIntoView({ block: 'center', behavior: 'smooth' }); const i = pertama.querySelector('input,textarea,select,button'); i && i.focus({ preventScroll: true }); }
  else if (pesanUmum) toast(pesanUmum, { galat: true });
}
export function goyang(el) { el.classList.remove('goyang'); void el.offsetWidth; el.classList.add('goyang'); }
export function animasiAngka(el) { el.classList.remove('angka-pop'); void el.offsetWidth; el.classList.add('angka-pop'); }

// ---------------------------------------------------------------- salin
export async function salin(teks, pesan = 'Tersalin', el) {
  try { await navigator.clipboard.writeText(teks); }
  catch (e) { const t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (x) {} t.remove(); }
  tandaTersalin(el);
  toast(pesan, { ok: true });
}

/** Tombol × di isian (input clear). Pasang sekali per wadah. */
export function pasangBersih(wadah) {
  $$('.isian-bungkus', wadah).forEach(b => {
    const i = b.querySelector('input'); if (!i || b.querySelector('.bersih')) return;
    const t = document.createElement('button'); t.type = 'button'; t.className = 'bersih'; t.setAttribute('aria-label', 'Kosongkan'); t.textContent = '×';
    b.appendChild(t);
    const segar = () => b.classList.toggle('terisi', !!i.value);
    i.addEventListener('input', segar); segar();
    t.addEventListener('click', () => {
      i.classList.add('larut'); // input clear dissolve: teks memudar dulu, baru dikosongkan
      setTimeout(() => { i.value = ''; i.classList.remove('larut'); segar(); i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); }, gerakMs(140));
    });
  });
}
export const tundaRingan = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export function kerangkaBaris(n = 5, kolom = 5) { return Array.from({ length: n }, () => `<tr><td colspan="${kolom}"><span class="kerangka" style="width:${50 + Math.random() * 40}%;height:14px"></span></td></tr>`).join(''); }

/** #11 Ikon tautan cepat: favicon situs tujuan lewat layanan favicon Google; gagal / ikon bawaan (≤16 px) → ikon tautan. */
export function favikon(url) {
  let host = '';
  try { const u = new URL(url); if (/^https?:$/.test(u.protocol)) host = u.hostname; } catch (e) {}
  return host ? `<img class="favikon" alt="" width="22" height="22" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&amp;sz=64">` : '';
}
export function pasangFavikon(w) {
  w.querySelectorAll('img.favikon').forEach(img => {
    const wadah = img.parentElement;
    const cek = () => { if (img.naturalWidth > 16) wadah.classList.add('ada-favikon'); else img.remove(); };
    if (img.complete) { if (img.naturalWidth) cek(); else img.remove(); } else { img.addEventListener('load', cek, { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); }
  });
}
