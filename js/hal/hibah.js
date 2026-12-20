// v3.3 — Hibah EQUITY: Usulan (papan 5 tahap ⇄ tabel) · SK Rektor · Pencairan (termin) · Konfigurasi.
// SK & pencairan kini bagian dari alur Hibah (sub-tab), bukan menu terpisah.
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, salin, tundaRingan, fRp, konfirmasi, fTanggal, singkatSkema, kodeTampil } from '../ui.js';

const MENUNGGU = ['saya', 'Pengusul', 'DPI', 'Tim seleksi', 'Pimpinan', 'Keuangan'];
const st = { tab: 'usulan', skema: '', tampil: 'papan', menunggu: '', q: '', pilih: new Set() };
const mClass = m => 'm-' + String(m || '').toLowerCase().replace(/\s+/g, '-');

export async function render(w, app, [tab, skema] = []) {
  if (!app.fitur('modul_program') || !app.izin('hibah_lihat')) { w.innerHTML = '<div class="kartu pad"><h2>Modul Hibah belum aktif</h2><p class="meta">Admin menyalakannya di Lainnya → Pengaturan → modul_program (sebaiknya di lingkungan uji dulu).</p></div>'; return; }
  st.tab = ['usulan', 'sk', 'cair', 'konfigurasi'].includes(tab) ? tab : 'usulan';
  if (skema) st.skema = skema;
  st.pilih.clear();
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Hibah <em>EQUITY</em></h1>
      <div class="tab" role="tablist"><a role="tab" href="#/hibah/usulan" aria-selected="${st.tab === 'usulan'}">Usulan</a><a role="tab" href="#/hibah/sk" aria-selected="${st.tab === 'sk'}">SK Rektor</a><a role="tab" href="#/hibah/cair" aria-selected="${st.tab === 'cair'}">Pencairan</a><a role="tab" href="#/hibah/konfigurasi" aria-selected="${st.tab === 'konfigurasi'}">Konfigurasi</a></div></div>
    <div id="isi-hibah"><div class="kerangka" style="height:240px"></div></div>`;
  const isi = $('#isi-hibah', w), ulang = () => render(w, app, [st.tab]);
  try { await ({ usulan, sk: tabSK, cair: tabCair, konfigurasi: tabKonfig })[st.tab](isi, app, ulang); }
  catch (e) { isi.innerHTML = `<div class="kartu pad">${esc(e.message)}</div>`; }
}

// ---------------------------------------------------------------- Usulan
async function usulan(isi, app) {
  const r = await api('ringkasHibah');
  if (!st.skema && r.skema[0]) st.skema = r.skema[0].kode;
  isi.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">
    <div class="grid-skema">${r.skema.map(s => { const p = r.per.find(x => x.kode === s.kode) || {}; const aktif = Object.values(p.fase || {}).reduce((a, b) => a + b, 0);
      return `<button type="button" class="kartu pad kartu-skema chip-skema w-${esc(s.warna)}" data-skema="${esc(s.kode)}" aria-selected="${s.kode === st.skema}" style="text-align:left;cursor:pointer;font:inherit;color:inherit">
        <span style="display:flex;justify-content:space-between;gap:8px"><b>${esc(s.nama)}</b><span class="meta">${aktif} aktif</span></span>
        <span class="meta">${p.penerima || 0}${p.kuota ? '/' + p.kuota : ''} penerima · ${fRp(p.terpakai || 0)}${p.anggaran ? ' dari ' + fRp(p.anggaran) : ''}</span>
        ${p.anggaran ? `<span class="serap" title="Terpakai dari anggaran"><span style="width:${Math.min(100, (p.terpakai || 0) / p.anggaran * 100)}%"></span></span>` : ''}
        <span class="meta">Cair ${fRp(p.cair || 0)}</span></button>`; }).join('')}</div>
    ${r.perluTindakan.length ? `<section class="kartu pad"><b>Perlu tindakanmu (${r.perluTindakan.length})</b><div class="agenda-7" style="margin-top:6px">${r.perluTindakan.map(x => `<a class="baris-agenda" href="#/usulan/${encodeURIComponent(x.id)}"><span class="pil-skema">${esc(singkatSkema(x.skema))}</span><span class="baris-agenda-isi"><b>${esc(x.nama)} · ${esc(x.judul)}</b><span class="meta">${esc(x.aksi)}</span></span></a>`).join('')}</div></section>` : ''}
    <section class="kartu" style="overflow:hidden">
      <div class="kartu-kepala" style="flex-wrap:wrap;gap:8px">
        <div class="chip-baris" id="filter-menunggu"><button class="chip" aria-pressed="${!st.menunggu}" data-m="">Semua</button>${MENUNGGU.map(m => `<button class="chip" aria-pressed="${st.menunggu === m}" data-m="${m}">${m === 'saya' ? 'Menunggu saya' : 'Menunggu: ' + m}</button>`).join('')}</div>
        <div class="isian-bungkus" style="flex:1;min-width:200px"><input id="q-usulan" class="isian" placeholder="Cari pengusul, judul, mitra, negara…" value="${esc(st.q)}" aria-label="Cari usulan"></div>
        <div class="tab" role="tablist" aria-label="Tampilan"><button role="tab" data-tampil="papan" aria-selected="${st.tampil === 'papan'}">Papan</button><button role="tab" data-tampil="tabel" aria-selected="${st.tampil === 'tabel'}">Tabel</button></div>
        ${app.izin('hibah_kelola') ? `<button class="tombol utama" id="btn-usulan">${ikon('tambah', 16)} Usulan</button>` : ''}</div>
      <div id="isi-usulan" class="isi-program"><div class="kerangka" style="height:200px"></div></div></section>
    <div id="bilah-massal" class="bilah-massal" hidden></div></div>`;
  let data;
  const muat = async () => { data = await api('daftarUsulan', { skema: st.skema, menunggu: st.menunggu === 'saya' ? 'saya' : '' }); gambar(); };
  const gambar = () => {
    const q = st.q.toLowerCase();
    const baris = data.baris.filter(x => (!st.menunggu || st.menunggu === 'saya' || x.menunggu === st.menunggu) && (!q || [x.nama, x.pengusul_id, x.unit, x.judul, x.mitra, x.institusi, x.negara, x.kode_tampil].join(' ').toLowerCase().includes(q)));
    $('#isi-usulan', isi).innerHTML = st.tampil === 'papan' ? papan(baris, data.fase) : tabel(baris);
    $$('[data-pilih]', isi).forEach(c => c.onchange = () => { c.checked ? st.pilih.add(c.dataset.pilih) : st.pilih.delete(c.dataset.pilih); bilah(); });
    const ps = $('#pilih-semua', isi); if (ps) ps.onchange = () => { baris.forEach(x => ps.checked ? st.pilih.add(x.id) : st.pilih.delete(x.id)); gambar(); };
    bilah();
  };
  const bilah = () => {
    const b = $('#bilah-massal', isi), n = st.pilih.size;
    b.hidden = !n || st.tampil !== 'tabel'; if (b.hidden) return;
    b.innerHTML = `<b>${n} dipilih</b><button class="tombol-mini" data-massal="salin">${ikon('salin', 14)} Salin pengingat</button>${app.izin('hibah_kelola') ? '<button class="tombol-mini" data-massal="sk">Masukkan ke SK</button>' : ''}<button class="tombol-mini batal" data-massal="batal">Batal pilih</button>`;
    $$('[data-massal]', b).forEach(x => x.onclick = () => {
      const pilih = data.baris.filter(k => st.pilih.has(k.id));
      if (x.dataset.massal === 'batal') { st.pilih.clear(); return gambar(); }
      if (x.dataset.massal === 'salin') return salin(pilih.map(k => `• ${k.nama} (${kodeTampil(k.kode_tampil)}): ${k.aksi || k.status}`).join('\n'), `${pilih.length} pengingat tersalin`, x);
      sessionStorage.setItem('copm_sk_pilih', JSON.stringify([...st.pilih])); location.hash = '#/hibah/sk';
    });
  };
  $$('[data-skema]', isi).forEach(b => b.onclick = () => { st.skema = b.dataset.skema; $$('[data-skema]', isi).forEach(x => x.setAttribute('aria-selected', String(x === b))); st.pilih.clear(); muat(); });
  $$('#filter-menunggu [data-m]', isi).forEach(b => b.onclick = () => { const ulangMuat = (st.menunggu === 'saya') !== (b.dataset.m === 'saya'); st.menunggu = b.dataset.m; $$('#filter-menunggu [data-m]', isi).forEach(x => x.setAttribute('aria-pressed', String(x === b))); ulangMuat ? muat() : gambar(); });
  $$('[data-tampil]', isi).forEach(b => b.onclick = () => { st.tampil = b.dataset.tampil; $$('[data-tampil]', isi).forEach(x => x.setAttribute('aria-selected', String(x === b))); gambar(); });
  $('#q-usulan', isi).addEventListener('input', tundaRingan(e => { st.q = e.target.value.trim(); gambar(); }, 180));
  const bu = $('#btn-usulan', isi); if (bu) bu.onclick = () => formUsulan(app, { skema: st.skema }, id => { location.hash = '#/usulan/' + encodeURIComponent(id); });
  await muat();
}
function kartu(k) {
  return `<a class="kartu-kasus" href="#/usulan/${encodeURIComponent(k.id)}">
    <span class="kk-atas"><b>${esc(k.nama)}</b><span class="pil-skema">${esc(singkatSkema(k.skema))}</span></span>
    <span class="meta" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(k.judul)}</span>
    <span class="meta">${esc([k.mitra, k.negara].filter(Boolean).join(' · ') || k.unit || '')}</span>
    <span class="kk-bawah"><span class="meta">${fRp(k.nominal_acc || k.nominal_usulan)}</span><span class="meta">dok ${k.dok_beres}/${k.dok_total}</span></span>
    <span class="bar-dok"><span style="transform:scaleX(${k.dok_total ? k.dok_beres / k.dok_total : 0})"></span></span>
    <span class="kk-bawah">${k.menunggu ? `<span class="pil-menunggu ${mClass(k.menunggu)}">${esc(k.status)} · ${esc(k.menunggu)}</span>` : `<span class="pil ${k.status === 'SELESAI' ? 'hijau' : 'abu'}">${esc(k.status)}</span>`}
      <span class="meta${k.hari_di_tahap >= 7 ? ' lama' : ''}" title="Hari di tahap ini">${k.hari_di_tahap} hari</span></span></a>`;
}
function papan(baris, fase) {
  return `<div class="papan">${fase.map(([f, label, warna]) => { const isi = baris.filter(k => k.fase === f); return `<div class="kolom-papan">
    <div class="kolom-kepala w-${warna}"><span class="titik-warna"></span><b>${esc(label)}</b><span class="meta">${isi.length}</span></div>
    <div class="kolom-isi">${isi.map(kartu).join('') || '<p class="meta kosong-papan">Kosong</p>'}</div></div>`; }).join('')}</div>`;
}
function tabel(baris) {
  if (!baris.length) return '<p class="meta" style="padding:20px">Tidak ada usulan yang cocok.</p>';
  return `<div class="gulir-x"><table class="tabel tabel-kasus"><thead><tr><th style="width:36px"><input type="checkbox" id="pilih-semua" aria-label="Pilih semua"></th><th>Kode</th><th>Pengusul</th><th>Judul / mitra</th><th>Status</th><th>Menunggu</th><th>Dok</th><th>Nominal</th><th>Termin</th><th>Hari</th></tr></thead><tbody>
    ${baris.map(k => `<tr><td><input type="checkbox" data-pilih="${esc(k.id)}" ${st.pilih.has(k.id) ? 'checked' : ''} aria-label="Pilih ${esc(k.nama)}"></td>
      <td class="meta" style="white-space:nowrap">${esc(kodeTampil(k.kode_tampil))}</td><td><a class="perihal" href="#/usulan/${encodeURIComponent(k.id)}">${esc(k.nama)}</a><div class="meta">${esc(k.unit || k.pengusul_id || '')}</div></td>
      <td>${esc(k.judul)}<div class="meta">${esc([k.mitra, k.institusi, k.negara].filter(Boolean).join(' · '))}</div></td><td><span class="pil abu">${esc(k.status)}</span></td>
      <td>${k.menunggu ? `<span class="pil-menunggu ${mClass(k.menunggu)}">${esc(k.menunggu)}</span>` : ''}</td><td class="meta">${k.dok_beres}/${k.dok_total}</td>
      <td style="white-space:nowrap">${fRp(k.nominal_acc || k.nominal_usulan)}</td><td class="meta" style="white-space:nowrap">${k.termin.map(t => `${t.persen}% ${t.status || '–'}`).join(' · ') || '—'}</td><td class="meta${k.hari_di_tahap >= 7 ? ' lama' : ''}">${k.hari_di_tahap}</td></tr>`).join('')}</tbody></table></div>`;
}

export async function formUsulan(app, u = {}, selesai) {
  let skema = [];
  try { skema = (await api('konfigurasiHibah')).skema.filter(s => s.aktif !== 'tidak'); } catch (e) {}
  const s0 = skema.find(s => s.kode === u.skema) || skema[0] || {};
  const label = s => ({ p: s.label_pengusul || 'Pengusul', m: s.label_mitra || 'Mitra' });
  const v = await modal({ judul: u.id ? 'Ubah usulan' : 'Usulan baru', isi: `<div class="form-agenda">
    <div class="isian-grup" data-kolom="skema"><label for="u-skema">Skema</label><select id="u-skema" class="isian" ${u.id ? 'disabled' : ''}>${skema.map(s => `<option value="${esc(s.kode)}" ${s.kode === s0.kode ? 'selected' : ''}>${esc(s.nama)}</option>`).join('')}</select><span class="pesan-galat"></span></div>
    <p class="meta" id="u-aturan" style="margin:0"></p>
    <div class="isian-grup" data-kolom="judul"><label for="u-judul">Judul usulan (riset / program / summer course)</label><input id="u-judul" class="isian" value="${esc(u.judul || '')}"><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="pengusul_nama"><label for="u-nama" id="u-lbl-p">${esc(label(s0).p)}</label><input id="u-nama" class="isian" value="${esc(u.pengusul_nama || u.nama || '')}"><span class="pesan-galat"></span></div>
    <div class="grid-2"><div class="isian-grup"><label for="u-id">NIP / NIM</label><input id="u-id" class="isian" value="${esc(u.pengusul_id || '')}"></div><div class="isian-grup"><label for="u-unit">Unit / fakultas / prodi</label><input id="u-unit" class="isian" value="${esc(u.pengusul_unit || u.unit || '')}"></div></div>
    <div class="isian-grup" data-kolom="pengusul_email"><label for="u-email">Email pengusul (opsional)</label><input id="u-email" class="isian" type="email" value="${esc(u.pengusul_email || '')}"><span class="pesan-galat"></span></div>
    <div class="grid-2"><div class="isian-grup"><label for="u-mitra" id="u-lbl-m">${esc(label(s0).m)}</label><input id="u-mitra" class="isian" value="${esc(u.mitra_nama || u.mitra || '')}"></div><div class="isian-grup"><label for="u-inst">Institusi</label><input id="u-inst" class="isian" value="${esc(u.mitra_institusi || u.institusi || '')}"></div></div>
    <div class="grid-2"><div class="isian-grup"><label for="u-neg">Negara</label><input id="u-neg" class="isian" value="${esc(u.mitra_negara || u.negara || '')}"></div><div class="isian-grup"><label for="u-nom">Nominal diusulkan (Rp)</label><input id="u-nom" class="isian" inputmode="numeric" value="${esc(u.nominal_usulan || '')}"></div></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="tanggal_mulai"><label for="u-tm">Mulai kegiatan</label><input id="u-tm" type="date" class="isian" value="${esc(u.tanggal_mulai || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="tanggal_selesai"><label for="u-ts">Selesai kegiatan</label><input id="u-ts" type="date" class="isian" value="${esc(u.tanggal_selesai || '')}"><span class="pesan-galat"></span></div></div>
    <div class="isian-grup"><label for="u-cat">Catatan</label><textarea id="u-cat" class="isian" rows="2">${esc(u.catatan || '')}</textarea></div>
    <p class="meta" style="margin:0">Jangan menulis nomor rekening, paspor, NIK, atau WA pribadi di sini.</p></div>`,
    saatBuka: dl => { const segar = () => { const s = skema.find(x => x.kode === $('#u-skema', dl).value) || {}; $('#u-lbl-p', dl).textContent = label(s).p; $('#u-lbl-m', dl).textContent = label(s).m;
      $('#u-aturan', dl).textContent = [s.hitung === 'lumpsum' ? `Lumpsum maks. ${fRp(s.plafon_bulanan)}/bulan` : s.plafon ? `Plafon ${fRp(s.plafon)} per penerima` : '', s.termin ? `termin ${s.termin.replace(',', '/')}%` : '', s.luaran ? `luaran: ${s.luaran}` : ''].filter(Boolean).join(' · '); };
      $('#u-skema', dl).onchange = segar; segar(); },
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('simpanUsulan', { id: u.id, skema: u.id ? u.skema : $('#u-skema', dl).value, judul: $('#u-judul', dl).value, pengusul_nama: $('#u-nama', dl).value, pengusul_id: $('#u-id', dl).value,
        pengusul_unit: $('#u-unit', dl).value, pengusul_email: $('#u-email', dl).value, mitra_nama: $('#u-mitra', dl).value, mitra_institusi: $('#u-inst', dl).value, mitra_negara: $('#u-neg', dl).value,
        nominal_usulan: $('#u-nom', dl).value, tanggal_mulai: $('#u-tm', dl).value, tanggal_selesai: $('#u-ts', dl).value, catatan: $('#u-cat', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Usulan disimpan.'); selesai && selesai(v.id); }
}

// ---------------------------------------------------------------- SK Rektor
async function tabSK(isi, app, ulang) {
  const d = await api('daftarSKHibah');
  const kelola = d.bisa.kelola;
  const pilihAwal = JSON.parse(sessionStorage.getItem('copm_sk_pilih') || '[]'); sessionStorage.removeItem('copm_sk_pilih');
  isi.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">
    <p class="meta" style="margin:0">Usulan yang lolos seleksi dikumpulkan dalam SK Rektor per skema. Pita tahap: Draft → Paraf → Disposisi → TTD (menunggu pimpinan) → Final (nomor & tanggal SK). Kontrak dibuat setelah SK Final dan tidak boleh bertanggal sebelum SK.</p>
    ${kelola ? `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Lolos seleksi, belum masuk SK <span class="meta">(${d.siap.length})</span></h2><button class="tombol utama" id="sk-baru" ${d.siap.length ? '' : 'disabled'}>${ikon('tambah')} SK dari pilihan</button></div>
      ${d.siap.length ? `<div class="daftar-pilih">${d.siap.map(k => `<label><input type="checkbox" value="${esc(k.id)}" data-skema="${esc(k.skema)}" ${pilihAwal.includes(k.id) ? 'checked' : ''}> <span class="pil-skema">${esc(singkatSkema(k.skema))}</span> <b>${esc(k.nama)}</b> <span class="meta">${esc(k.judul)} · ${fRp(k.nominal_acc)}</span></label>`).join('')}</div>` : '<p class="meta">Belum ada usulan lolos yang menunggu SK.</p>'}</section>` : ''}
    ${d.sk.map(s => { const i = d.tahap.indexOf(s.tahap); return `<section class="kartu pad kartu-sk"><div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:240px"><h2>${esc(s.judul)}</h2>
        <p class="meta" style="margin:2px 0 0">Skema ${esc(singkatSkema(s.skema))}${s.gelombang ? ' · ' + esc(s.gelombang) : ''} · ${s.penerima.length} penerima · total ${fRp(s.penerima.reduce((a, k) => a + Number(k.nominal_acc || 0), 0))}${s.nomor ? ` · No. <b>${esc(s.nomor)}</b> (${esc(fTanggal(s.tanggal))})` : ''}</p></div>
        ${kelola && s.tahap !== 'Final' ? `<button class="tombol" data-maju="${esc(s.id)}" data-ke="${esc(d.tahap[i + 1])}">Ke ${esc(d.tahap[i + 1])} →</button>` : ''}</div>
      <ol class="pita-tahap">${d.tahap.map((t, j) => `<li class="${j < i || s.tahap === 'Final' ? 'lewat' : j === i ? 'kini' : ''}">${esc(t)}</li>`).join('')}</ol>
      <details><summary class="kecil">Penerima</summary><ul class="daftar-penerima">${s.penerima.map(k => `<li><a href="#/usulan/${encodeURIComponent(k.id)}">${esc(k.nama)}</a> <span class="meta">${esc(k.judul)} · ${fRp(k.nominal_acc)} · ${esc(k.status)}</span>
        ${kelola && s.tahap !== 'Final' ? `<button class="tombol-mini batal" data-keluar="${esc(k.id)}" data-sk="${esc(s.id)}">Keluarkan</button>` : ''}</li>`).join('') || '<li class="meta">Belum ada penerima.</li>'}</ul></details></section>`; }).join('') || '<div class="kartu pad"><p class="meta" style="margin:0">Belum ada SK.</p></div>'}</div>`;
  const bb = $('#sk-baru', isi); if (bb) bb.onclick = async () => {
    const pilih = $$('.daftar-pilih input:checked', isi);
    if (!pilih.length) return toast('Centang penerima dulu.', { galat: true });
    const skema = [...new Set(pilih.map(c => c.dataset.skema))];
    if (skema.length > 1) return toast('Satu SK untuk satu skema. Pilih penerima dengan skema yang sama.', { galat: true });
    const v = await modal({ judul: 'SK Rektor baru', isi: `<div class="form-agenda"><div class="isian-grup" data-kolom="judul"><label for="m-jdl">Judul SK</label><input id="m-jdl" class="isian" value="SK Rektor Penerima Hibah ${esc(skema[0])} 2026/2027"><span class="pesan-galat"></span></div>
      <div class="isian-grup"><label for="m-gel">Gelombang (opsional)</label><input id="m-gel" class="isian"></div><p class="meta" style="margin:0">${pilih.length} penerima.</p></div>`,
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Buat SK', gaya: 'utama', periksa: async dl => { try { return await api('simpanSKHibah', { judul: $('#m-jdl', dl).value, gelombang: $('#m-gel', dl).value, skema: skema[0], tambah: pilih.map(c => c.value) }); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true, lama: 8000 }); return false; } } }] });
    if (v) { toast('SK dibuat.'); ulang(); }
  };
  $$('[data-maju]', isi).forEach(b => b.onclick = async () => {
    let tambahan = {};
    if (b.dataset.ke === 'Final') {
      const v = await modal({ judul: 'SK Final', isi: `<div class="form-agenda"><div class="isian-grup" data-kolom="nomor"><label for="m-no">Nomor SK</label><input id="m-no" class="isian" placeholder="Nomor dari E-Office"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="tanggal"><label for="m-tg">Tanggal SK</label><input id="m-tg" type="date" class="isian"><span class="pesan-galat"></span></div><p class="meta" style="margin:0">Setelah Final, penerima terkunci. Kontrak tidak boleh bertanggal sebelum tanggal ini.</p></div>`,
        tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Tetapkan Final', gaya: 'utama', periksa: async dl => { try { return await api('simpanSKHibah', { id: b.dataset.maju, tahap: 'Final', nomor: $('#m-no', dl).value, tanggal: $('#m-tg', dl).value }); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
      if (v) { toast('SK Final.'); ulang(); } return;
    }
    try { await api('simpanSKHibah', { id: b.dataset.maju, tahap: b.dataset.ke, ...tambahan }); toast('SK ke tahap ' + b.dataset.ke); ulang(); } catch (e) { toast(e.message, { galat: true }); }
  });
  $$('[data-keluar]', isi).forEach(b => b.onclick = async () => { if (!(await konfirmasi('Keluarkan dari SK?', 'Usulan kembali ke daftar "lolos seleksi".', 'Keluarkan'))) return; try { await api('simpanSKHibah', { id: b.dataset.sk, keluarkan: [b.dataset.keluar] }); ulang(); } catch (e) { toast(e.message, { galat: true }); } });
}

// ---------------------------------------------------------------- Pencairan per termin
async function tabCair(isi, app, ulang) {
  const d = await api('daftarPencairan');
  const b = d.bisa;
  isi.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">
    <p class="meta" style="margin:0">Termin 1 siap setelah SK Final dan kontrak lengkap. Termin 2 siap setelah laporan akhir dan luaran sah. DPI mengajukan termin dalam batch; Keuangan mencatat tanggal transfer.</p>
    ${b.kelola ? `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Siap diajukan ke keuangan <span class="meta">(${d.siap.length})</span></h2><button class="tombol utama" id="batch-baru" ${d.siap.length ? '' : 'disabled'}>Ajukan batch</button></div>
      ${d.siap.length ? `<div class="daftar-pilih">${d.siap.map(t => `<label><input type="checkbox" value="${esc(t.id)}" checked> <span class="pil-skema">${esc(singkatSkema(t.skema))}</span> <b>${esc(t.nama)}</b> <span class="meta">Termin ${esc(t.ke)} (${esc(t.persen)}%) · ${fRp(t.nominal)} · ${esc(t.judul)}</span></label>`).join('')}</div>` : '<p class="meta">Belum ada termin yang siap.</p>'}</section>` : ''}
    ${d.gagal.length ? `<section class="kartu pad kartu-hangat"><h2 style="color:inherit">Kontrak berakhir tanpa luaran (${d.gagal.length})</h2><p class="kecil" style="margin:4px 0 8px">Sesuai panduan, termin 2 (20%) dikembalikan ke LPDP melalui IPB.</p>
      ${d.gagal.map(t => `<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><a href="#/usulan/${encodeURIComponent(t.usulan_id)}" style="color:inherit;flex:1"><b>${esc(t.nama)}</b> · ${esc(t.judul)} · ${fRp(t.nominal)}</a>${b.kelola ? `<button class="tombol-mini" data-kembali="${esc(t.id)}">Tandai dikembalikan</button>` : ''}</div>`).join('')}</section>` : ''}
    ${d.batch.map(x => `<section class="kartu pad"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div style="flex:1"><h2>${esc(x.judul)}</h2><p class="meta" style="margin:2px 0 0">Diajukan ${esc(fTanggal(x.tanggal_ajukan))} · ${x.item.length} termin · total <b>${fRp(x.total)}</b></p></div>
        <span class="pil biru">Diajukan ${x.item.filter(t => t.status === 'Diajukan').length}</span><span class="pil hijau">Cair ${x.item.filter(t => t.status === 'Cair').length}</span>
        ${b.cair && x.item.some(t => t.status === 'Diajukan') ? `<button class="tombol" data-cair-batch="${esc(x.id)}">Catat transfer (semua)</button>` : ''}</div>
      <div class="gulir-x"><table class="tabel"><thead><tr><th>Penerima</th><th>Skema</th><th>Termin</th><th>Nominal</th><th>Status</th><th>Tanggal</th>${b.cair ? '<th></th>' : ''}</tr></thead><tbody>${x.item.map(t => `<tr><td><a href="#/usulan/${encodeURIComponent(t.usulan_id)}">${esc(t.nama)}</a><div class="meta">${esc(kodeTampil(t.kode_tampil))}</div></td><td>${esc(singkatSkema(t.skema))}</td><td>${esc(t.ke)} (${esc(t.persen)}%)</td><td>${fRp(t.nominal)}</td>
        <td><span class="pil ${t.status === 'Cair' ? 'hijau' : 'biru'}">${esc(t.status)}</span></td><td class="meta">${t.status === 'Cair' ? esc(fTanggal(t.tanggal)) : ''}</td>${b.cair ? `<td>${t.status === 'Diajukan' ? `<button class="tombol-mini" data-cair="${esc(t.id)}">Cair</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div></section>`).join('') || '<div class="kartu pad"><p class="meta" style="margin:0">Belum ada batch pencairan.</p></div>'}</div>`;
  const bb = $('#batch-baru', isi); if (bb) bb.onclick = async () => {
    const ids = $$('.daftar-pilih input:checked', isi).map(c => c.value);
    if (!ids.length) return toast('Centang termin dulu.', { galat: true });
    try { await api('buatBatchHibah', { ids }); toast('Batch diajukan ke keuangan.'); ulang(); } catch (e) { toast(e.message, { galat: true, lama: 8000 }); }
  };
  $$('[data-cair]', isi).forEach(x => x.onclick = () => catatCair([x.dataset.cair], ulang));
  $$('[data-cair-batch]', isi).forEach(x => x.onclick = () => catatCair(d.batch.find(y => y.id === x.dataset.cairBatch).item.filter(t => t.status === 'Diajukan').map(t => t.id), ulang));
  $$('[data-kembali]', isi).forEach(x => x.onclick = async () => {
    const v = await modal({ judul: 'Termin 2 dikembalikan ke LPDP', isi: '<div class="isian-grup" data-kolom="catatan"><label for="m-k">Keterangan</label><textarea id="m-k" class="isian" rows="2" placeholder="Mis. luaran tidak tercapai hingga akhir kontrak"></textarea><span class="pesan-galat"></span></div>',
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { return await api('ubahTermin', { id: x.dataset.kembali, status: 'Dikembalikan', catatan: $('#m-k', dl).value }); } catch (e) { tampilkanGalat(dl, e.kolom || {}, e.message); return false; } } }] });
    if (v) { toast('Dicatat.'); ulang(); }
  });
}
export async function catatCair(ids, ulang) {
  const v = await modal({ judul: `Catat transfer (${ids.length} termin)`, isi: `<div class="form-agenda"><div class="isian-grup" data-kolom="tanggal"><label for="m-tgl">Tanggal transfer</label><input id="m-tgl" type="date" class="isian"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="m-cat">Catatan (opsional)</label><input id="m-cat" class="isian"></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('ubahTermin', { ids, status: 'Cair', tanggal: $('#m-tgl', dl).value, catatan: $('#m-cat', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Transfer dicatat.'); ulang(); }
}

// ---------------------------------------------------------------- Konfigurasi (tanpa kode)
async function tabKonfig(isi, app, ulang) {
  const d = await api('konfigurasiHibah');
  const ubah = d.bisaUbah, LF = Object.fromEntries(d.fase.map(([f, l]) => [f, l])); LF.penetapan = 'SK & kontrak';
  isi.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">
    <section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Skema hibah</h2>${ubah ? `<button class="tombol" id="skema-baru">${ikon('tambah')} Skema</button>` : ''}</div>
      <p class="meta" style="margin:4px 0 8px">Angka awal diambil dari KAK EQUITY 2026/2027. Keputusan yang sudah dibuat tidak berubah karena parameternya disalin ke usulan saat diputuskan.</p>
      <div class="gulir-x"><table class="tabel"><thead><tr><th>Kode</th><th>Nama</th><th>Perhitungan</th><th>Plafon</th><th>Termin</th><th>Luaran wajib</th><th>Target</th><th>Anggaran</th><th>Aktif</th>${ubah ? '<th></th>' : ''}</tr></thead><tbody>
      ${d.skema.map(s => `<tr><td><span class="pil-skema">${esc(singkatSkema(s.kode))}</span></td><td>${esc(s.nama)}<div class="meta">${esc(s.label_pengusul)}${s.label_mitra ? ' · ' + esc(s.label_mitra) : ''}</div></td>
        <td>${s.hitung === 'lumpsum' ? `Lumpsum ${fRp(s.plafon_bulanan)}/bln${s.maks_bulan ? ', maks ' + esc(s.maks_bulan) + ' bln' : ''}${s.plafon_lain ? `<div class="meta">+ transport/visa/asuransi maks. ${fRp(s.plafon_lain)}</div>` : ''}` : 'Plafon per penerima'}</td><td>${fRp(s.plafon || '')}</td><td>${esc(String(s.termin).replace(',', ' / '))}%</td>
        <td>${s.wajib_luaran === 'ya' ? '<span class="pil biru">ya</span>' : '—'}${s.syarat_peserta ? `<div class="meta">Peserta ${esc(s.syarat_peserta.replace(',', ', ≥'))}% LN</div>` : ''}</td><td>${esc(s.kuota || '—')}</td><td>${fRp(s.anggaran || '')}</td>
        <td>${s.aktif === 'tidak' ? '<span class="pil abu">tidak</span>' : '<span class="pil hijau">ya</span>'}</td>${ubah ? `<td><button class="tombol-mini" data-skema="${esc(s.kode)}" aria-label="Ubah ${esc(s.nama)}">${ikon('pena', 12)}</button></td>` : ''}</tr>`).join('')}</tbody></table></div></section>
    ${d.skema.map(s => `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Dokumen ${esc(s.nama)}</h2>${ubah ? `<button class="tombol-mini" data-ck-baru="${esc(s.kode)}">${ikon('tambah', 12)} Dokumen</button>` : ''}</div>
      ${s.keterangan ? `<details><summary class="meta">Ringkasan aturan</summary><p class="kecil" style="white-space:pre-wrap">${esc(s.keterangan)}</p></details>` : ''}
      ${d.faseDok.map(f => { const it = d.checklist.filter(c => c.skema === s.kode && c.fase === f && c.aktif !== 'tidak'); return it.length ? `<h3 class="kecil" style="margin:10px 0 4px">${esc(LF[f] || f)}</h3><ul class="daftar-ck">${it.map(c => `<li><b style="font-weight:500">${esc(c.nama)}</b> ${c.wajib === 'ya' ? '<span class="pil biru">wajib</span>' : '<span class="pil abu">opsional</span>'}${c.perlu_hc === 'ya' ? ' <span class="pil abu">HC</span>' : ''}${c.perlu_nominal === 'ya' ? ' <span class="pil abu">nominal</span>' : ''}
        ${c.keterangan ? `<div class="meta">${esc(c.keterangan)}</div>` : ''}${ubah ? ` <button class="tombol-mini" data-ck="${esc(c.id)}" aria-label="Ubah">${ikon('pena', 12)}</button>` : ''}</li>`).join('')}</ul>` : ''; }).join('')}</section>`).join('')}</div>`;
  const formSkema = async (s = { hitung: 'plafon', aktif: 'ya', warna: 'biru', termin: '100' }) => {
    const v = await modal({ judul: s.kode ? 'Ubah skema ' + s.kode : 'Skema baru', isi: `<div class="form-agenda">
      <div class="grid-2"><div class="isian-grup" data-kolom="kode"><label for="s-kode">Kode</label><input id="s-kode" class="isian" value="${esc(s.kode || '')}" ${s.kode ? 'readonly' : ''} placeholder="3.6"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="nama"><label for="s-nama">Nama</label><input id="s-nama" class="isian" value="${esc(s.nama || '')}"><span class="pesan-galat"></span></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-lp">Label pengusul</label><input id="s-lp" class="isian" value="${esc(s.label_pengusul || '')}" placeholder="Promotor IPB"></div><div class="isian-grup"><label for="s-lm">Label mitra</label><input id="s-lm" class="isian" value="${esc(s.label_mitra || '')}" placeholder="Co-supervisor"></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-sas">Sasaran</label><select id="s-sas" class="isian">${['dosen', 'mahasiswa', 'unit'].map(x => `<option ${x === s.sasaran ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="isian-grup"><label for="s-hit">Perhitungan</label><select id="s-hit" class="isian"><option value="plafon" ${s.hitung !== 'lumpsum' ? 'selected' : ''}>Plafon per penerima</option><option value="lumpsum" ${s.hitung === 'lumpsum' ? 'selected' : ''}>Lumpsum per bulan</option></select></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-pl">Plafon per penerima (Rp)</label><input id="s-pl" class="isian" inputmode="numeric" value="${esc(s.plafon || '')}"></div><div class="isian-grup"><label for="s-pb">Plafon per bulan (Rp)</label><input id="s-pb" class="isian" inputmode="numeric" value="${esc(s.plafon_bulanan || '')}"></div></div>
      <div class="isian-grup"><label for="s-plain">Batas komponen lain: transport, visa, asuransi (Rp, khusus lumpsum)</label><input id="s-plain" class="isian" inputmode="numeric" value="${esc(s.plafon_lain || '')}"></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-mb">Maks. bulan</label><input id="s-mb" class="isian" inputmode="numeric" value="${esc(s.maks_bulan || '')}"></div><div class="isian-grup" data-kolom="termin"><label for="s-tm">Termin (%)</label><input id="s-tm" class="isian" value="${esc(s.termin || '100')}" placeholder="80,20"><span class="pesan-galat"></span></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-kuota">Target penerima</label><input id="s-kuota" class="isian" inputmode="numeric" value="${esc(s.kuota || '')}"></div><div class="isian-grup"><label for="s-ang">Anggaran DAPT (Rp)</label><input id="s-ang" class="isian" inputmode="numeric" value="${esc(s.anggaran || '')}"></div></div>
      <div class="isian-grup"><label for="s-lu">Luaran</label><input id="s-lu" class="isian" value="${esc(s.luaran || '')}"></div>
      <div class="isian-grup" data-kolom="syarat_peserta"><label for="s-sp">Syarat peserta (min. peserta, % luar negeri)</label><input id="s-sp" class="isian" value="${esc(s.syarat_peserta || '')}" placeholder="20,25"><span class="pesan-galat"></span></div>
      <div class="chip-baris"><label class="kecil"><input type="checkbox" id="s-wl" ${s.wajib_luaran === 'ya' ? 'checked' : ''}> Luaran wajib sebelum termin terakhir</label><label class="kecil"><input type="checkbox" id="s-pk" ${s.perlu_kontrak === 'ya' ? 'checked' : ''}> Perlu kontrak</label><label class="kecil"><input type="checkbox" id="s-ak" ${s.aktif !== 'tidak' ? 'checked' : ''}> Aktif</label></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-w">Warna</label><select id="s-w" class="isian">${['langit', 'biru', 'indigo', 'hijau', 'kuning', 'oranye', 'merah', 'magenta'].map(x => `<option ${x === s.warna ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="isian-grup"><label for="s-ur">Urutan</label><input id="s-ur" class="isian" inputmode="numeric" value="${esc(s.urutan || '10')}"></div></div>
      <div class="isian-grup"><label for="s-ket">Ringkasan aturan</label><textarea id="s-ket" class="isian" rows="4">${esc(s.keterangan || '')}</textarea></div></div>`,
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { return await api('simpanSkemaHibah', { kode: $('#s-kode', dl).value, nama: $('#s-nama', dl).value, label_pengusul: $('#s-lp', dl).value, label_mitra: $('#s-lm', dl).value,
        sasaran: $('#s-sas', dl).value, hitung: $('#s-hit', dl).value, plafon: $('#s-pl', dl).value, plafon_bulanan: $('#s-pb', dl).value, plafon_lain: $('#s-plain', dl).value, maks_bulan: $('#s-mb', dl).value, termin: $('#s-tm', dl).value, kuota: $('#s-kuota', dl).value,
        anggaran: $('#s-ang', dl).value, luaran: $('#s-lu', dl).value, syarat_peserta: $('#s-sp', dl).value, wajib_luaran: $('#s-wl', dl).checked, perlu_kontrak: $('#s-pk', dl).checked, aktif: $('#s-ak', dl).checked,
        warna: $('#s-w', dl).value, urutan: $('#s-ur', dl).value, keterangan: $('#s-ket', dl).value }); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
    if (v) { toast('Skema disimpan.'); ulang(); }
  };
  const formCk = async c => {
    const v = await modal({ judul: c.id ? 'Ubah dokumen' : 'Dokumen baru', isi: `<div class="form-agenda">
      <div class="isian-grup" data-kolom="nama"><label for="c-nama">Nama dokumen</label><input id="c-nama" class="isian" value="${esc(c.nama || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup"><label for="c-fase">Tahap</label><select id="c-fase" class="isian">${d.faseDok.map(f => `<option value="${f}" ${f === c.fase ? 'selected' : ''}>${esc(LF[f] || f)}</option>`).join('')}</select></div>
      <div class="chip-baris"><label class="kecil"><input type="checkbox" id="c-wajib" ${c.wajib === 'ya' ? 'checked' : ''}> Wajib</label><label class="kecil"><input type="checkbox" id="c-hc" ${c.perlu_hc === 'ya' ? 'checked' : ''}> Perlu hard copy</label><label class="kecil"><input type="checkbox" id="c-nom" ${c.perlu_nominal === 'ya' ? 'checked' : ''}> Isi nominal (realisasi)</label></div>
      <div class="isian-grup"><label for="c-ket">Keterangan</label><input id="c-ket" class="isian" value="${esc(c.keterangan || '')}"></div>
      <div class="isian-grup"><label for="c-ur">Urutan</label><input id="c-ur" class="isian" inputmode="numeric" value="${esc(c.urutan || '100')}"></div></div>`,
      tombol: [...(c.id ? [{ label: 'Hapus', gaya: 'bahaya', periksa: async () => { try { return await api('simpanCkHibah', { ...c, wajib: c.wajib === 'ya', perlu_hc: c.perlu_hc === 'ya', perlu_nominal: c.perlu_nominal === 'ya', hapus: true }); } catch (e) { toast(e.message, { galat: true }); return false; } } }] : []),
        { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { return await api('simpanCkHibah', { id: c.id, skema: c.skema, nama: $('#c-nama', dl).value, fase: $('#c-fase', dl).value, wajib: $('#c-wajib', dl).checked,
          perlu_hc: $('#c-hc', dl).checked, perlu_nominal: $('#c-nom', dl).checked, keterangan: $('#c-ket', dl).value, urutan: $('#c-ur', dl).value }); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
    if (v) { toast('Dokumen disimpan.'); ulang(); }
  };
  const sb = $('#skema-baru', isi); if (sb) sb.onclick = () => formSkema();
  $$('[data-skema]', isi).forEach(b => b.onclick = () => formSkema(d.skema.find(s => s.kode === b.dataset.skema)));
  $$('[data-ck-baru]', isi).forEach(b => b.onclick = () => formCk({ skema: b.dataset.ckBaru, fase: 'pelaksanaan', wajib: 'ya' }));
  $$('[data-ck]', isi).forEach(b => b.onclick = () => formCk(d.checklist.find(c => c.id === b.dataset.ck)));
}
