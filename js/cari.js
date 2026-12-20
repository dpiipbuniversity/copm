// v2.6 — Pencarian global (Ctrl K / "/"): Pengajuan · Nomor surat · Direktori · Agenda · Tim, satu kotak.
import { api } from './api.js';
import { esc, ikon, fTanggal } from './ui.js';

let terbuka = null;
const KELOMPOK = [
  ['pengajuan', 'Pengajuan', x => ({ judul: (x.nomor_surat ? x.nomor_surat + ' · ' : '') + x.perihal, meta: `${x.tiket} · ${x.pemohon} · ${x.status}`, href: '#/tiket/' + encodeURIComponent(x.tiket) })],
  ['nomor', 'Nomor surat', x => ({ judul: 'Nomor ' + x.nomor, meta: [x.pemakai, x.keterangan, x.tiket].filter(Boolean).join(' · ') || 'Belum terpakai', href: x.tiket ? '#/tiket/' + encodeURIComponent(x.tiket) : '#/nomor' })],
  ['pejabat', 'Direktori pejabat', x => ({ judul: x.nama || x.jabatan, meta: [x.jabatan, x.unit, x.homebase].filter(Boolean).join(' · '), href: '#/direktori/' + encodeURIComponent(x.nama || x.jabatan) })],
  ['agenda', 'Agenda', x => ({ judul: x.judul, meta: [fTanggal(x.tanggal_mulai, true), x.lokasi].filter(Boolean).join(' · '), href: '#/beranda' })],
  ['tim', 'Tim DPI', x => ({ judul: x.nama, meta: [x.jabatan, x.unit_kerja].filter(Boolean).join(' · '), href: '#/tim/' + encodeURIComponent(x.nama) })]
];

export function buka() {
  if (terbuka) { terbuka.querySelector('input').focus(); return; }
  const l = document.createElement('div');
  l.className = 'palet-latar';
  l.innerHTML = `<div class="palet" role="dialog" aria-modal="true" aria-label="Cari di seluruh DPI HUB">
    <div class="palet-kepala">${ikon('cari', 18)}<input type="search" class="palet-isian" placeholder="Cari perihal, nomor, nama pejabat, agenda, tim…" aria-label="Kata kunci" autocomplete="off"><kbd>Esc</kbd></div>
    <div class="palet-hasil" role="listbox"><p class="meta palet-kosong">Ketik minimal 2 huruf. Panah ↑↓ untuk memilih, Enter untuk membuka.</p></div></div>`;
  document.body.appendChild(l); terbuka = l;
  const inp = l.querySelector('input'), hasil = l.querySelector('.palet-hasil');
  let pilih = -1, tunda = 0, urut = 0;
  const tutup = () => { l.classList.add('pergi'); setTimeout(() => l.remove(), 140); terbuka = null; document.removeEventListener('keydown', tombol, true); };
  const item = () => [...hasil.querySelectorAll('.palet-item')];
  const sorot = n => { const it = item(); if (!it.length) return; pilih = (n + it.length) % it.length; it.forEach((e, i) => e.setAttribute('aria-selected', String(i === pilih))); it[pilih].scrollIntoView({ block: 'nearest' }); };
  async function cari() {
    const q = inp.value.trim(), saya = ++urut;
    if (q.length < 2) { hasil.innerHTML = '<p class="meta palet-kosong">Ketik minimal 2 huruf.</p>'; return; }
    hasil.innerHTML = '<p class="meta palet-kosong">Mencari…</p>';
    try {
      const d = await api('cariGlobal', { q });
      if (saya !== urut) return;
      const isi = KELOMPOK.filter(([k]) => (d[k] || []).length).map(([k, label, f]) => `<div class="palet-grup"><span class="palet-label">${label}</span>${d[k].map(x => { const v = f(x); return `<a class="palet-item" role="option" href="${esc(v.href)}"><b>${esc(v.judul)}</b><span class="meta">${esc(v.meta)}</span></a>`; }).join('')}</div>`).join('');
      hasil.innerHTML = isi || `<p class="meta palet-kosong">Tidak ada hasil untuk "${esc(q)}".</p>`;
      pilih = -1; if (isi) sorot(0);
      item().forEach(a => a.addEventListener('click', tutup));
    } catch (e) { hasil.innerHTML = `<p class="meta palet-kosong">${esc(e.message)}</p>`; }
  }
  inp.addEventListener('input', () => { clearTimeout(tunda); tunda = setTimeout(cari, 220); });
  function tombol(e) {
    if (e.key === 'Escape') { e.preventDefault(); tutup(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sorot(pilih + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sorot(pilih - 1); }
    else if (e.key === 'Enter' && pilih >= 0) { e.preventDefault(); const a = item()[pilih]; if (a) { location.hash = a.getAttribute('href'); tutup(); } }
  }
  document.addEventListener('keydown', tombol, true);
  l.addEventListener('mousedown', e => { if (e.target === l) tutup(); });
  setTimeout(() => inp.focus(), 10);
}
