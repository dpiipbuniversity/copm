// v3.0 — Halaman Program: Papan 5 fase ⇄ Tabel (aksi massal), filter "Menunggu siapa", tambah kasus.
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, salin, tundaRingan } from '../ui.js';

export const fRp = v => v === '' || v == null ? '—' : 'Rp' + Number(v).toLocaleString('id-ID');
const MENUNGGU = ['Mahasiswa', 'DPI', 'Evaluator', 'Pimpinan', 'Keuangan'];
const st = { tampil: 'papan', menunggu: '', q: '', pilih: new Set() };

export async function render(w, app, [skemaAwal] = []) {
  st.pilih.clear();
  if (!app.fitur('modul_program') || !app.izin('program_lihat')) { w.innerHTML = '<div class="kartu pad"><h2>Modul Program belum aktif</h2><p class="meta">Admin dapat menyalakannya di Lainnya → Pengaturan (sebaiknya di lingkungan uji dulu).</p></div>'; return; }
  let data = null, skema = skemaAwal || '';
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Program</h1>
      <a class="tombol hantu" href="#/pusat">SK &amp; Pencairan</a>${app.izin('program_kelola') ? `<button class="tombol utama" id="btn-kasus">${ikon('tambah')} Kasus</button>` : ''}</div>
    <div class="chip-baris" id="tab-skema" role="tablist"></div>
    <section class="kartu" style="overflow:hidden">
      <div class="kartu-kepala" style="flex-wrap:wrap;gap:8px">
        <div class="chip-baris" id="filter-menunggu"><button class="chip" aria-pressed="${!st.menunggu}" data-m="">Semua</button>${MENUNGGU.map(m => `<button class="chip" aria-pressed="${st.menunggu === m}" data-m="${m}">Menunggu: ${m}</button>`).join('')}</div>
        <div class="isian-bungkus" style="flex:1;min-width:200px"><input id="q-kasus" class="isian" placeholder="Cari nama, NIM, host, negara…" value="${esc(st.q)}" aria-label="Cari kasus"></div>
        <div class="tab" role="tablist" aria-label="Tampilan"><button role="tab" data-tampil="papan" aria-selected="${st.tampil === 'papan'}">Papan</button><button role="tab" data-tampil="tabel" aria-selected="${st.tampil === 'tabel'}">Tabel</button></div>
      </div>
      <div id="isi-program" class="isi-program"><div class="kerangka" style="height:220px;margin:16px"></div></div>
    </section>
    <div id="bilah-massal" class="bilah-massal" hidden></div>`;
  const muat = async () => {
    try { data = await api('daftarKasus', { skema }); } catch (e) { $('#isi-program', w).innerHTML = `<p class="meta" style="padding:20px">${esc(e.message)}</p>`; return; }
    if (!skema && data.skema[0]) { skema = data.skema[0].kode; data = await api('daftarKasus', { skema }); }
    $('#tab-skema', w).innerHTML = data.skema.map(s => `<a class="chip w-${esc(s.warna)} chip-skema" role="tab" aria-selected="${s.kode === skema}" href="#/program/${esc(s.kode)}">${esc(s.nama)}</a>`).join('');
    gambar();
  };
  const gambar = () => {
    if (!data) return;
    const q = st.q.toLowerCase();
    const baris = data.baris.filter(k => (!st.menunggu || k.menunggu === st.menunggu) && (!q || [k.nama, k.nim, k.host, k.negara, k.program_nama, k.kode_tampil].join(' ').toLowerCase().includes(q)));
    $('#isi-program', w).innerHTML = st.tampil === 'papan' ? papan(baris, data.fase) : tabel(baris);
    $$('[data-pilih]', w).forEach(c => c.addEventListener('change', () => { c.checked ? st.pilih.add(c.dataset.pilih) : st.pilih.delete(c.dataset.pilih); bilah(); }));
    const semua = $('#pilih-semua', w); if (semua) semua.addEventListener('change', () => { baris.forEach(k => semua.checked ? st.pilih.add(k.id) : st.pilih.delete(k.id)); gambar(); });
    bilah();
  };
  const bilah = () => {
    const b = $('#bilah-massal', w), n = st.pilih.size;
    b.hidden = !n || st.tampil !== 'tabel';
    if (b.hidden) return;
    b.innerHTML = `<b>${n} dipilih</b><button class="tombol-mini" data-massal="salin">${ikon('salin', 14)} Salin teks pengingat</button>
      ${app.izin('program_setuju') ? '<button class="tombol-mini ok" data-massal="setuju">Setujui (pimpinan)</button>' : ''}
      ${app.izin('program_kelola') ? '<button class="tombol-mini" data-massal="sk">Masukkan ke SK</button><button class="tombol-mini" data-massal="batch">Masukkan ke batch</button>' : ''}
      <button class="tombol-mini batal" data-massal="batal">Batalkan pilihan</button>`;
    $$('[data-massal]', b).forEach(x => x.onclick = () => massal(x.dataset.massal, x));
  };
  async function massal(aksi, tombol) {
    const ids = [...st.pilih], pilih = data.baris.filter(k => ids.includes(k.id));
    if (aksi === 'batal') { st.pilih.clear(); return gambar(); }
    if (aksi === 'salin') return salin(pilih.map(k => `• ${k.nama} (${k.nim}) — ${k.aksi || k.status}`).join('\n'), `${pilih.length} pengingat tersalin`, tombol);
    try {
      if (aksi === 'setuju') { const r = await api('setujuiKasus', { ids }); toast(`${r.disetujui} kasus disetujui.`); }
      if (aksi === 'batch') { await api('buatBatch', { ids }); toast('Batch pencairan dibuat.'); }
      if (aksi === 'sk') { location.hash = '#/pusat/sk'; sessionStorage.setItem('copm_sk_pilih', JSON.stringify(ids)); return; }
      st.pilih.clear(); muat();
    } catch (e) { toast(e.message, { galat: true, lama: 8000 }); }
  }
  $$('#filter-menunggu [data-m]', w).forEach(b => b.onclick = () => { st.menunggu = b.dataset.m; $$('#filter-menunggu [data-m]', w).forEach(x => x.setAttribute('aria-pressed', String(x === b))); gambar(); });
  $$('[data-tampil]', w).forEach(b => b.onclick = () => { st.tampil = b.dataset.tampil; $$('[data-tampil]', w).forEach(x => x.setAttribute('aria-selected', String(x === b))); gambar(); });
  $('#q-kasus', w).addEventListener('input', tundaRingan(e => { st.q = e.target.value.trim(); gambar(); }, 180));
  const bk = $('#btn-kasus', w); if (bk) bk.onclick = () => formKasus(app, { skema }, id => { location.hash = '#/kasus/' + encodeURIComponent(id); });
  muat();
}

function kartu(k) {
  const lama = k.hari_di_tahap >= 7;
  return `<a class="kartu-kasus" href="#/kasus/${encodeURIComponent(k.id)}">
    <span class="kk-atas"><b>${esc(k.nama)}</b><span class="pil-skema">${esc(k.skema)}</span></span>
    <span class="meta">${esc(k.nim)}${k.fakultas ? ' · ' + esc(k.fakultas) : ''}</span>
    <span class="meta">${esc(k.host || k.program_nama)}${k.negara ? ' · ' + esc(k.negara) : ''}</span>
    <span class="kk-bawah"><span class="meta">${fRp(k.nominal_acc || k.nominal_pengajuan)}</span><span class="meta">dok ${k.dok_beres}/${k.dok_total}</span></span>
    <span class="bar-dok"><span style="transform:scaleX(${k.dok_total ? k.dok_beres / k.dok_total : 0})"></span></span>
    <span class="kk-bawah">${k.menunggu ? `<span class="pil-menunggu m-${esc(k.menunggu.toLowerCase())}">Menunggu: ${esc(k.menunggu)}</span>` : `<span class="pil hijau">${esc(k.status)}</span>`}
      <span class="meta${lama ? ' lama' : ''}" title="Hari di tahap ini">${k.hari_di_tahap} hari</span></span></a>`;
}
function papan(baris, fase) {
  return `<div class="papan">${fase.map(([f, label, warna]) => { const isi = baris.filter(k => k.fase === f); return `<div class="kolom-papan">
    <div class="kolom-kepala w-${warna}"><span class="titik-warna"></span><b>${esc(label)}</b><span class="meta">${isi.length}</span></div>
    <div class="kolom-isi">${isi.map(kartu).join('') || '<p class="meta kosong-papan">Kosong</p>'}</div></div>`; }).join('')}</div>`;
}
function tabel(baris) {
  if (!baris.length) return '<p class="meta" style="padding:20px">Tidak ada kasus yang cocok.</p>';
  return `<div class="gulir-x"><table class="tabel tabel-kasus"><thead><tr><th style="width:36px"><input type="checkbox" id="pilih-semua" aria-label="Pilih semua"></th><th>Kode</th><th>Mahasiswa</th><th>Program / host</th><th>Status</th><th>Menunggu</th><th>Dok</th><th>Nominal</th><th>Hari</th></tr></thead><tbody>
    ${baris.map(k => `<tr><td><input type="checkbox" data-pilih="${esc(k.id)}" ${st.pilih.has(k.id) ? 'checked' : ''} aria-label="Pilih ${esc(k.nama)}"></td>
      <td class="meta" style="white-space:nowrap">${esc(k.kode_tampil)}</td><td><a class="perihal" href="#/kasus/${encodeURIComponent(k.id)}">${esc(k.nama)}</a><div class="meta">${esc(k.nim)}</div></td>
      <td>${esc(k.host || k.program_nama)}<div class="meta">${esc(k.negara)}</div></td><td><span class="pil abu">${esc(k.status)}</span></td>
      <td>${k.menunggu ? `<span class="pil-menunggu m-${esc(k.menunggu.toLowerCase())}">${esc(k.menunggu)}</span>` : ''}</td><td class="meta">${k.dok_beres}/${k.dok_total}</td>
      <td style="white-space:nowrap">${fRp(k.nominal_acc || k.nominal_pengajuan)}</td><td class="meta${k.hari_di_tahap >= 7 ? ' lama' : ''}">${k.hari_di_tahap}</td></tr>`).join('')}</tbody></table></div>`;
}

export async function formKasus(app, k = {}, selesai) {
  let skema = [];
  try { skema = (await api('konfigurasiProgram')).skema.filter(s => s.aktif !== 'tidak'); } catch (e) {}
  const v = await modal({ judul: k.id ? 'Ubah kasus' : 'Kasus baru', isi: `<div class="form-agenda">
    <div class="grid-2"><div class="isian-grup" data-kolom="nim"><label for="k-nim">NIM</label><input id="k-nim" class="isian" value="${esc(k.nim || '')}" ${k.id ? 'readonly' : ''}><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="skema"><label for="k-skema">Skema dana</label><select id="k-skema" class="isian" ${k.id ? 'disabled' : ''}>${skema.map(s => `<option value="${esc(s.kode)}" ${s.kode === k.skema ? 'selected' : ''}>${esc(s.nama)}</option>`).join('')}</select><span class="pesan-galat"></span></div></div>
    <div class="isian-grup" data-kolom="nama"><label for="k-nama">Nama mahasiswa</label><input id="k-nama" class="isian" value="${esc(k.nama || '')}"><span class="pesan-galat"></span></div>
    <div class="grid-2"><div class="isian-grup"><label for="k-fak">Fakultas</label><input id="k-fak" class="isian" value="${esc(k.fakultas || '')}"></div><div class="isian-grup"><label for="k-prodi">Prodi</label><input id="k-prodi" class="isian" value="${esc(k.prodi || '')}"></div></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="kode_program"><label for="k-kode">Kode program</label><input id="k-kode" class="isian" value="${esc(k.kode_program || '')}" placeholder="Mis. KYOTO2027S1" ${k.id ? 'readonly' : ''}><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="program_nama"><label for="k-prog">Nama program</label><input id="k-prog" class="isian" value="${esc(k.program_nama || '')}"><span class="pesan-galat"></span></div></div>
    <div class="grid-2"><div class="isian-grup"><label for="k-host">Host / universitas tujuan</label><input id="k-host" class="isian" value="${esc(k.host || '')}"></div><div class="isian-grup"><label for="k-neg">Negara</label><input id="k-neg" class="isian" value="${esc(k.negara || '')}"></div></div>
    <div class="grid-2"><div class="isian-grup"><label for="k-tm">Mulai program</label><input id="k-tm" type="date" class="isian" value="${esc(k.tanggal_mulai || '')}"></div>
      <div class="isian-grup" data-kolom="tanggal_selesai"><label for="k-ts">Selesai program</label><input id="k-ts" type="date" class="isian" value="${esc(k.tanggal_selesai || '')}"><span class="pesan-galat"></span></div></div>
    <div class="isian-grup"><label for="k-nom">Nominal diajukan mahasiswa (Rp)</label><input id="k-nom" class="isian" inputmode="numeric" value="${esc(k.nominal_pengajuan || '')}" placeholder="Mis. 7500000"></div>
    <p class="meta" style="margin:0">Jangan menulis nomor rekening, paspor, NIK, atau WA mahasiswa di sini.</p></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('simpanKasus', { id: k.id, nim: $('#k-nim', dl).value, skema: $('#k-skema', dl).value, nama: $('#k-nama', dl).value, fakultas: $('#k-fak', dl).value, prodi: $('#k-prodi', dl).value,
        kode_program: $('#k-kode', dl).value, program_nama: $('#k-prog', dl).value, host: $('#k-host', dl).value, negara: $('#k-neg', dl).value, tanggal_mulai: $('#k-tm', dl).value, tanggal_selesai: $('#k-ts', dl).value,
        nominal_pengajuan: $('#k-nom', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Kasus disimpan.'); selesai && selesai(v.id); }
}
