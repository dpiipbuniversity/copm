// Direktori pejabat (R4): pohon unit → jabatan, Salin Nama + NIP, Chat WA, tambah/ubah (admin). Disimpan di perangkat per versi_ref.
import { api, GalatApi } from '../api.js';
import * as cache from '../cache.js';
import { esc, ikon, $, $$, toast, modal, salin, tundaRingan, tampilkanGalat, pasangBersih } from '../ui.js';

let q = '';
export async function render(w, app) {
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Direktori <em>pejabat</em></h1>${app.admin ? `<button class="tombol" id="btn-unit">${ikon('tambah')} Unit / jabatan baru</button>` : ''}</div>
    <div class="isian-bungkus"><label class="sr" for="q">Cari</label><input id="q" class="isian" placeholder="Cari nama, jabatan, unit, homebase…" value="${esc(q)}"></div>
    <section class="kartu pohon" id="pohon" style="overflow:hidden"><p style="padding:20px"><span class="kerangka" style="width:50%;height:14px"></span></p></section>`;
  pasangBersih(w);
  let data = await cache.ambil('pejabat');
  if (data) gambar(w, app, data);
  try {
    if (!data || data.versi_ref !== (app.ref && app.ref.versi_ref)) { data = await api('cariPejabat'); await cache.simpan('pejabat', data); gambar(w, app, data); }
  } catch (e) { if (!data) $('#pohon', w).innerHTML = `<p class="redup" style="padding:20px">${esc(e.message)}</p>`; }
  $('#q', w).addEventListener('input', tundaRingan(e => { q = e.target.value.trim().toLowerCase(); gambar(w, app, data); }, 200));
  const bu = $('#btn-unit', w); if (bu) bu.onclick = () => ubah(w, app, {}, data);
}

function keObjek(d) { return d.baris.map(r => Object.fromEntries(d.kolom.map((k, i) => [k, r[i]]))); }

function gambar(w, app, d) {
  if (!d) return;
  const semua = keObjek(d);
  const cocok = r => !q || [r.unit, r.jabatan, r.nama, r.homebase, r.fakultas, r.nip].join(' ').toLowerCase().includes(q);
  const perUnit = new Map();
  // Induk sebuah unit = induk yang paling banyak dipakai baris unit itu (bukan baris pertama), supaya satu baris yang keliru
  // tidak menyeret seluruh unit ke cabang lain (bug v2.2: Rektor ber-induk Fakultas Teknik → Pimpinan Institut ikut pindah).
  const hitungInduk = new Map();
  semua.forEach(r => {
    if (!perUnit.has(r.unit)) { perUnit.set(r.unit, { unit: r.unit, induk: '', jenis: r.jenis, baris: [] }); hitungInduk.set(r.unit, new Map()); }
    const h = hitungInduk.get(r.unit); h.set(r.induk || '', (h.get(r.induk || '') || 0) + 1);
    if (r.jabatan || r.nama) perUnit.get(r.unit).baris.push(r);
  });
  perUnit.forEach(u => { u.induk = [...hitungInduk.get(u.unit).entries()].sort((a, b) => b[1] - a[1])[0][0]; });
  const anak = new Map();
  perUnit.forEach(u => { if (u.induk && perUnit.has(u.induk)) { if (!anak.has(u.induk)) anak.set(u.induk, []); anak.get(u.induk).push(u); } });
  const lolos = u => perUnit.get(u.unit) && (u.baris.some(cocok) || (q && u.unit.toLowerCase().includes(q)) || (anak.get(u.unit) || []).some(lolos));
  const akar = [...perUnit.values()].filter(u => !u.induk || !perUnit.has(u.induk));
  const kelompok = new Map();
  akar.filter(lolos).forEach(u => { const j = u.jenis || 'Lainnya'; if (!kelompok.has(j)) kelompok.set(j, []); kelompok.get(j).push(u); });
  const unitHtml = (u, dalam) => `<details ${q || dalam === 0 && /pendidikan internasional/i.test(u.unit) ? 'open' : ''} style="${dalam ? `margin-left:${dalam * 16}px` : ''}">
    <summary><span style="flex:1">${esc(u.unit)}</span><span class="meta">${u.baris.length || ''}</span></summary>
    ${u.baris.filter(r => !q || cocok(r) || u.unit.toLowerCase().includes(q)).map(r => pejabatHtml(r, app)).join('')}
    ${!u.baris.length ? `<div class="pejabat"><span class="redup kecil">Belum ada pejabat tercatat.</span>${app.admin ? `<button class="tombol hantu" data-isi="${esc(u.unit)}">Isi pejabat</button>` : ''}</div>` : ''}
    ${app.admin && u.baris.length ? `<div class="pejabat"><button class="tombol hantu" data-isi="${esc(u.unit)}">${ikon('tambah')} Tambah jabatan</button></div>` : ''}
    ${(anak.get(u.unit) || []).filter(lolos).map(a => unitHtml(a, dalam + 1)).join('')}</details>`;
  $('#pohon', w).innerHTML = [...kelompok.entries()].map(([j, us]) => `<div class="kartu-kepala" style="border-top:1px solid var(--garis)"><h2>${esc(j)}</h2><span class="meta">(${us.length})</span></div>${us.map(u => unitHtml(u, 0)).join('')}`).join('')
    || '<p class="redup" style="padding:20px">Tidak ada yang cocok.</p>';
  $$('[data-salin-nip]', w).forEach(b => b.onclick = () => { const r = semua.find(x => x.id === b.dataset.salinNip); salin(`${r.nama}\nNIP. ${r.nip}`, 'Nama + NIP tersalin', b); });
  $$('[data-salin-nama]', w).forEach(b => b.onclick = () => salin(semua.find(x => x.id === b.dataset.salinNama).nama, 'Nama tersalin', b));
  $$('[data-ubah]', w).forEach(b => b.onclick = () => ubah(w, app, semua.find(x => x.id === b.dataset.ubah), d));
  $$('[data-isi]', w).forEach(b => b.onclick = () => { const contoh = semua.find(x => x.unit === b.dataset.isi) || {}; ubah(w, app, { unit: b.dataset.isi, jenis: contoh.jenis, tingkat: contoh.tingkat }, d); });
}
function pejabatHtml(r, app) {
  return `<div class="pejabat"><div class="info"><div class="meta">${esc(r.jabatan) || '—'}</div><div style="font-weight:500">${esc(r.nama) || '<span class="redup">(kosong)</span>'}</div>
    ${r.nip ? `<div class="meta">NIP. ${esc(r.nip)}</div>` : ''}${r.homebase ? `<div class="meta homebase">${esc(r.homebase)}</div>` : ''}${r.fakultas ? `<div class="meta">${esc(r.fakultas)}</div>` : ''}</div>
    <div class="chip-baris">${r.nama ? `<button class="tombol hantu" ${r.nip ? `data-salin-nip="${esc(r.id)}">${ikon('salin')} Nama + NIP` : `data-salin-nama="${esc(r.id)}">${ikon('salin')} Nama`}</button>` : ''}
      ${r.no_wa ? `<a class="tombol hantu" href="https://wa.me/${esc(r.no_wa)}" target="_blank" rel="noopener">${ikon('wa')} Chat WA</a>` : ''}
      ${app.admin ? `<button class="tombol ikon hantu" data-ubah="${esc(r.id)}" aria-label="Ubah ${esc(r.jabatan)}">${ikon('pena')}</button>` : ''}</div></div>`;
}

async function ubah(w, app, r, data) {
  const semuaBaris = keObjek(data);
  const unitList = [...new Set(semuaBaris.map(x => x.unit))];
  const homebaseList = [...new Set([...semuaBaris.filter(x => /Fakultas|Sekolah|Departemen|Program Studi/.test(x.jenis || '') || /^(fakultas|sekolah|departemen|program studi|prodi)/i.test(x.unit)).map(x => x.unit), ...semuaBaris.map(x => x.homebase).filter(Boolean)])].sort();
  const v = await modal({ judul: r.id ? 'Ubah pejabat' : 'Tambah jabatan', isi: `<div style="display:flex;flex-direction:column;gap:10px">
    <div class="isian-grup" data-kolom="unit"><label for="p-unit">Unit</label><input id="p-unit" class="isian" list="p-units" value="${esc(r.unit || '')}"><datalist id="p-units">${unitList.map(u => `<option value="${esc(u)}">`).join('')}</datalist><span class="pesan-galat"></span></div>
    <div class="isian-grup" id="g-induk-unit" hidden><label for="p-induk-unit">Unit baru: berada di bawah unit apa? (opsional)</label><input id="p-induk-unit" class="isian" list="p-units" placeholder="Mis. Fakultas Pertanian"></div>
    <div class="isian-grup"><label for="p-jab">Jabatan</label><input id="p-jab" class="isian" value="${esc(r.jabatan || '')}" placeholder="Mis. Ketua Program Studi"></div>
    <div class="isian-grup"><label for="p-nama">Nama lengkap bergelar</label><input id="p-nama" class="isian" value="${esc(r.nama || '')}"></div>
    <div class="isian-grup"><label for="p-home">Homebase (fakultas / departemen / prodi orang ini)</label><input id="p-home" class="isian" list="p-home-list" value="${esc(r.homebase || '')}" placeholder="Mis. Fakultas Teknik dan Teknologi"><datalist id="p-home-list">${homebaseList.map(u => `<option value="${esc(u)}">`).join('')}</datalist></div>
    <div class="isian-grup"><label for="p-fak">Posisi di fakultas</label><input id="p-fak" class="isian" value="${esc(r.fakultas || '')}" placeholder="Mis. Dosen Departemen Teknik Mesin dan Biosistem"></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="nip"><label for="p-nip">NIP</label><input id="p-nip" class="isian" inputmode="numeric" value="${esc(r.nip || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="no_wa"><label for="p-wa">No. WA</label><input id="p-wa" class="isian" inputmode="tel" placeholder="0812…" value="${esc(r.no_wa || '')}"><span class="pesan-galat"></span></div></div>
    <p class="meta" style="margin:0">NIP &amp; WA hanya terlihat oleh pengguna COPM yang sudah masuk.</p></div>`,
    saatBuka: dl => { const u = $('#p-unit', dl), g = $('#g-induk-unit', dl); const segar = () => { g.hidden = !u.value.trim() || unitList.includes(u.value.trim()); }; u.addEventListener('input', segar); segar(); },
    tombol: [...(r.id ? [{ label: 'Nonaktifkan', gaya: 'bahaya', periksa: dl => kirim(dl, true) }] : []), { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => kirim(dl, false) }] });
  async function kirim(dl, hapus) {
    const d = { id: r.id, unit: $('#p-unit', dl).value, induk_unit_baru: $('#p-induk-unit', dl).value, homebase: $('#p-home', dl).value, jabatan: $('#p-jab', dl).value, fakultas: $('#p-fak', dl).value, nama: $('#p-nama', dl).value, nip: $('#p-nip', dl).value, no_wa: $('#p-wa', dl).value, jenis: r.jenis, tingkat: r.tingkat, hapus };
    try { return await api('simpanPejabat', d); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); return false; }
  }
  if (v) { await cache.simpan('pejabat', v); app.ref && (app.ref.versi_ref = v.versi_ref); toast('Direktori diperbarui'); gambar(w, app, v); }
}
