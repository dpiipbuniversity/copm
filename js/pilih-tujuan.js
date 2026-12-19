// v2.1 (#14): isian Tujuan mengambil data Direktori pejabat. Dua mode:
//   Jabatan → "Dekan Fakultas Pertanian" (dikirim ke lembaga/jabatan)
//   Orang   → "Prof. Dr. … , Dekan Fakultas Pertanian" (dikirim ke orangnya)
// Teks bebas tetap boleh diketik. Daftar diambil sekali lalu disimpan di perangkat (sama dengan halaman Direktori).
import { api } from './api.js';
import * as cache from './cache.js';
import { esc } from './ui.js';

let janji = null;
async function muatPejabat() {
  if (!janji) janji = (async () => {
    let d = await cache.ambil('pejabat');
    if (!d) { d = await api('cariPejabat'); await cache.simpan('pejabat', d); }
    else api('cariPejabat').then(x => cache.simpan('pejabat', x)).catch(() => {});
    const idx = k => d.kolom.indexOf(k);
    const [iU, iJ, iN, iA] = ['unit', 'jabatan', 'nama', 'aktif'].map(idx);
    return d.baris.filter(r => (iA < 0 || r[iA] !== 'tidak') && (r[iJ] || r[iN])).map(r => {
      const jab = jabatanLengkap(r[iJ], r[iU]);
      return { jab, nama: String(r[iN] || '').trim(), cari: (jab + ' ' + r[iN]).toLowerCase() };
    });
  })().catch(e => { janji = null; throw e; });
  return janji;
}

const KECIL = ['dan', 'di', 'ke', 'untuk', 'dari', 'serta', 'atau', 'pada', 'dengan', 'yang'];
const TETAP = /^(IPB|LMITD|LKPE|SDM|PSSP|LPPM|TU|S1|S2|S3|D3|D4|SV|SB|FMIPA|FEM|FATETA|FAPERTA|FKH|FPIK|FAHUTAN|FEMA|FAPET|SKHB)$/;
function rapiKapital(t) {
  const s = String(t || '').trim();
  if (!s || s !== s.toUpperCase()) return s;
  return s.split(/\s+/).map((w, i) => TETAP.test(w.replace(/[(),]/g, '')) ? w : (i && KECIL.includes(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');
}
/** "Ketua Departemen" + "Departemen Proteksi Tanaman" → "Ketua Departemen Proteksi Tanaman"; "Dekan" + "Fakultas Pertanian" → "Dekan Fakultas Pertanian". */
export function jabatanLengkap(jabatan, unit) {
  const j = rapiKapital(jabatan), u = rapiKapital(unit);
  if (!j) return u;
  if (!u) return j;
  if (/^direktur$/i.test(j) && /^direktorat\s/i.test(u)) return 'Direktur ' + u.replace(/^direktorat\s+/i, ''); // "Direktur Pendidikan Internasional"
  const awal = u.split(' ')[0];
  if (j.toLowerCase().endsWith(' ' + awal.toLowerCase()) || j.toLowerCase() === awal.toLowerCase()) return j + u.slice(awal.length);
  return j + ' ' + u;
}

/** Pasang ke satu <input>. */
export function pasangPilihTujuan(input) {
  if (input.dataset.pilihTujuan) return;
  input.dataset.pilihTujuan = '1';
  input.removeAttribute('list');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'false');
  const bungkus = input.parentElement;
  bungkus.style.position = 'relative';
  let pop = null, pilihan = [], aktif = -1;
  let mode = localStorage.getItem('copm_mode_tujuan') || 'jabatan';

  const tutup = () => { if (pop) pop.remove(); pop = null; input.setAttribute('aria-expanded', 'false'); };
  const pakai = o => {
    input.value = mode === 'orang' && o.nama ? `${o.nama}, ${o.jab}` : o.jab;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    tutup();
  };
  async function buka() {
    let data;
    try { data = await muatPejabat(); } catch (e) { return; }
    const q = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    pilihan = (q.length ? data.filter(o => q.every(k => o.cari.includes(k))) : []).slice(0, 8);
    if (mode === 'orang') pilihan = pilihan.filter(o => o.nama);
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'pilih-tujuan morph';
      pop.addEventListener('mousedown', e => e.preventDefault()); // jangan hilangkan fokus input
      bungkus.appendChild(pop);
    }
    input.setAttribute('aria-expanded', 'true');
    aktif = -1;
    pop.innerHTML = `<div class="seg-kecil" role="tablist" aria-label="Kirim ke">
        <button type="button" role="tab" data-mode="jabatan" aria-selected="${mode === 'jabatan'}">Jabatan / lembaga</button>
        <button type="button" role="tab" data-mode="orang" aria-selected="${mode === 'orang'}">Orang</button></div>
      ${pilihan.map((o, i) => `<button type="button" class="opsi" data-i="${i}" role="option"><b>${esc(mode === 'orang' ? o.nama : o.jab)}</b><span class="meta">${esc(mode === 'orang' ? o.jab : o.nama || '—')}</span></button>`).join('')
        || `<p class="meta" style="margin:6px 8px">${q.length ? 'Tidak ada di Direktori. Teks yang diketik tetap dipakai.' : 'Ketik nama jabatan, unit, atau orang…'}</p>`}`;
    pop.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; localStorage.setItem('copm_mode_tujuan', mode); buka(); });
    pop.querySelectorAll('.opsi').forEach(b => b.onclick = () => pakai(pilihan[Number(b.dataset.i)]));
  }
  const sorot = () => pop && pop.querySelectorAll('.opsi').forEach((b, i) => b.classList.toggle('aktif', i === aktif));
  input.addEventListener('input', e => { if (e.isTrusted !== false) buka(); });
  input.addEventListener('focus', buka);
  input.addEventListener('blur', () => setTimeout(tutup, 120));
  input.addEventListener('keydown', e => {
    if (!pop || !pilihan.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); aktif = (aktif + 1) % pilihan.length; sorot(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); aktif = (aktif - 1 + pilihan.length) % pilihan.length; sorot(); }
    else if (e.key === 'Enter' && aktif > -1) { e.preventDefault(); pakai(pilihan[aktif]); }
    else if (e.key === 'Escape') tutup();
  });
}
