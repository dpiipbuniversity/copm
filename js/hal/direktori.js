// Direktori pejabat (R4): pohon unit → jabatan, Salin Nama + NIP, Chat WA, tambah/ubah (admin). Disimpan di perangkat per versi_ref.
import { api, GalatApi } from '../api.js';
import * as cache from '../cache.js';
import { esc, ikon, $, $$, toast, modal, salin, tundaRingan, tampilkanGalat, pasangBersih } from '../ui.js';

let q = '';
export async function render(w, app, param = []) {
  if (param[0]) q = String(param[0]).toLowerCase();
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Direktori <em>pejabat</em></h1>${app.admin ? `<button class="tombol hantu" id="btn-csv">${ikon('unduh')} Unduh CSV</button><button class="tombol hantu" id="btn-massal">${ikon('unggah')} Unggah massal</button><button class="tombol" id="btn-unit">${ikon('tambah')} Unit / jabatan baru</button>` : ''}</div>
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
  const bc = $('#btn-csv', w); if (bc) bc.onclick = () => unduhCsv(data);
  const bm = $('#btn-massal', w); if (bm) bm.onclick = () => unggahMassal(w, app);
}

// ---- v2.6 Direktori: unduh CSV → ubah di Excel/Sheets → unggah massal (pratinjau beda → terapkan)
const KOLOM_CSV = ['id', 'unit', 'induk', 'jenis', 'jabatan', 'nama', 'nip', 'no_wa', 'email', 'homebase', 'fakultas', 'urutan'];
const ALIAS = { 'unit kerja': 'unit', 'nama lengkap': 'nama', 'nama bergelar': 'nama', 'wa': 'no_wa', 'whatsapp': 'no_wa', 'no wa': 'no_wa', 'nomor wa': 'no_wa', 'posisi di fakultas': 'fakultas', 'posisi': 'fakultas', 'home base': 'homebase', 'e-mail': 'email' };
function unduhCsv(d) {
  if (!d) return toast('Direktori belum termuat.', { galat: true });
  const kutip = v => /[",\n;]/.test(v = String(v ?? '')) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const ob = keObjek(d);
  const isi = [KOLOM_CSV.join(','), ...ob.map(r => KOLOM_CSV.map(k => kutip(k === 'no_wa' && r[k] ? '0' + String(r[k]).slice(2) : r[k])).join(','))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + isi], { type: 'text/csv;charset=utf-8' }));
  a.download = `direktori-pejabat-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`${ob.length} baris diunduh. Ubah di Excel/Sheets, lalu Unggah massal.`);
}
async function bacaBerkas(f) {
  const nama = f.name.toLowerCase();
  if (nama.endsWith('.json')) { const j = JSON.parse(await f.text()); return Array.isArray(j) ? j : (j.baris || []); }
  if (!window.XLSX) await new Promise((ok, gagal) => { const sc = document.createElement('script'); sc.src = 'vendor/xlsx.full.min.js'; sc.onload = ok; sc.onerror = () => gagal(new Error('Pustaka Excel gagal dimuat.')); document.head.appendChild(sc); });
  const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false });
  return window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
}
function bakukan(baris) {
  return baris.map(r => { const o = {}; Object.entries(r).forEach(([k, v]) => { const kk = String(k).trim().toLowerCase().replace(/_/g, ' '); const kunci = ALIAS[kk] || kk.replace(/ /g, '_'); if (KOLOM_CSV.includes(kunci)) o[kunci] = String(v ?? '').trim(); }); return o; });
}
async function unggahMassal(w, app) {
  let baris = [], namaBerkas = '';
  const v = await modal({ judul: 'Unggah massal direktori', isi: `<div style="display:flex;flex-direction:column;gap:12px">
    <p class="meta" style="margin:0">Terima CSV, Excel (.xlsx), atau JSON. Kolom dikenali: ${KOLOM_CSV.join(', ')}. Cara termudah: <b>Unduh CSV</b> dulu, ubah, lalu unggah di sini. Tidak ada yang berubah sebelum kamu menekan <b>Terapkan</b>.</p>
    <label class="zona zona-kecil" for="m-berkas"><span>${ikon('unggah')}</span><span id="m-nama">Pilih atau seret berkas ke sini</span></label><input id="m-berkas" type="file" class="sr" accept=".csv,.xlsx,.xls,.json">
    <div id="m-pratinjau" class="pratinjau-beda"></div>
    <label class="kecil" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="m-hilang"> Nonaktifkan jabatan di unit yang sama yang tidak ada di berkas</label></div>`,
    saatBuka: dl => {
      const inp = $('#m-berkas', dl), zona = dl.querySelector('.zona-kecil');
      const proses = async f => {
        if (!f) return; namaBerkas = f.name; $('#m-nama', dl).textContent = f.name; zona.classList.add('terisi');
        $('#m-pratinjau', dl).innerHTML = '<p class="meta">Membaca & membandingkan…</p>';
        try {
          baris = bakukan(await bacaBerkas(f));
          const r = await api('imporPejabat', { baris });
          const n = r.ringkas;
          $('#m-pratinjau', dl).innerHTML = `<div class="chip-baris"><span class="pil hijau">${n.baru} baru</span><span class="pil biru">${n.berubah} berubah</span><span class="pil abu">${n.sama} sama</span><span class="pil kuning">${n.hilang} tidak ada di berkas</span>${n.salah ? `<span class="pil merah">${n.salah} baris salah</span>` : ''}</div>
            ${r.berubah.length ? `<details open><summary class="kecil">Yang berubah</summary><ul class="daftar-beda">${r.berubah.slice(0, 40).map(b => `<li><b>${esc(b.jabatan || b.nama)}</b> <span class="meta">${esc(b.unit)}</span>${Object.entries(b.beda).map(([k, x]) => `<div class="meta">${esc(k)}: <s>${esc(x.dari || '—')}</s> → <b>${esc(x.ke)}</b></div>`).join('')}</li>`).join('')}</ul></details>` : ''}
            ${r.baru.length ? `<details><summary class="kecil">Yang baru</summary><ul class="daftar-beda">${r.baru.slice(0, 40).map(b => `<li><b>${esc(b.jabatan || '')}</b> ${esc(b.nama || '')} <span class="meta">${esc(b.unit)}</span></li>`).join('')}</ul></details>` : ''}
            ${r.salah.length ? `<details open><summary class="kecil">Baris salah (dilewati)</summary><ul class="daftar-beda">${r.salah.slice(0, 20).map(x => `<li>Baris ${x.baris}: ${esc(x.alasan)}</li>`).join('')}</ul></details>` : ''}`;
        } catch (e) { baris = []; $('#m-pratinjau', dl).innerHTML = `<p class="pil merah" style="white-space:normal">${esc(e.message)}</p>`; }
      };
      inp.addEventListener('change', () => proses(inp.files[0]));
      zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('seret'); });
      zona.addEventListener('dragleave', () => zona.classList.remove('seret'));
      zona.addEventListener('drop', e => { e.preventDefault(); zona.classList.remove('seret'); proses(e.dataTransfer.files[0]); });
    },
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Terapkan', gaya: 'utama', periksa: async dl => {
      if (!baris.length) { toast('Pilih berkas dulu.', { galat: true }); return false; }
      try { return await api('imporPejabat', { baris, terapkan: true, nonaktifkan_hilang: $('#m-hilang', dl).checked, nama_berkas: namaBerkas }); }
      catch (e) { toast(e.message, { galat: true }); return false; } } }] });
  if (!v) return;
  toast(`Direktori diperbarui: ${v.ringkas.baru} baru, ${v.ringkas.berubah} berubah.`);
  app.segarkanRef().catch(() => {}).finally(() => render(w, app));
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
    <p class="meta" style="margin:0">NIP &amp; WA hanya terlihat oleh pengguna DPI HUB yang sudah masuk.</p></div>`,
    saatBuka: dl => { const u = $('#p-unit', dl), g = $('#g-induk-unit', dl); const segar = () => { g.hidden = !u.value.trim() || unitList.includes(u.value.trim()); }; u.addEventListener('input', segar); segar(); },
    tombol: [...(r.id ? [{ label: 'Nonaktifkan', gaya: 'bahaya', periksa: dl => kirim(dl, true) }] : []), { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => kirim(dl, false) }] });
  async function kirim(dl, hapus) {
    const d = { id: r.id, unit: $('#p-unit', dl).value, induk_unit_baru: $('#p-induk-unit', dl).value, homebase: $('#p-home', dl).value, jabatan: $('#p-jab', dl).value, fakultas: $('#p-fak', dl).value, nama: $('#p-nama', dl).value, nip: $('#p-nip', dl).value, no_wa: $('#p-wa', dl).value, jenis: r.jenis, tingkat: r.tingkat, hapus };
    try { return await api('simpanPejabat', d); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); return false; }
  }
  if (v) { await cache.simpan('pejabat', v); app.ref && (app.ref.versi_ref = v.versi_ref); toast('Direktori diperbarui'); gambar(w, app, v); }
}
