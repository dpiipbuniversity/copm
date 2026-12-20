// v3.0 — Pusat: SK Rektor (pita tahap Draft→Final, penerima) · Pencairan (tray siap diajukan, batch, status per penerima) · Konfigurasi (skema & checklist).
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, konfirmasi } from '../ui.js';
import { fRp } from './program.js';
import { isiCair } from './kasus.js';

export async function render(w, app, [tab = 'sk']) {
  if (!app.fitur('modul_program') || !app.izin('program_lihat')) { w.innerHTML = '<div class="kartu pad">Modul Program belum aktif.</div>'; return; }
  w.innerHTML = `<div class="atas"><a href="#/program" class="kecil">← Program</a><h1 style="margin-right:auto">SK &amp; <em>Pencairan</em></h1></div>
    <div class="tab" role="tablist" style="align-self:flex-start"><a role="tab" href="#/pusat/sk" aria-selected="${tab === 'sk'}">SK Rektor</a><a role="tab" href="#/pusat/cair" aria-selected="${tab === 'cair'}">Pencairan</a><a role="tab" href="#/pusat/konfigurasi" aria-selected="${tab === 'konfigurasi'}">Konfigurasi</a></div>
    <div id="isi-pusat"><div class="kerangka" style="height:200px"></div></div>`;
  const isi = $('#isi-pusat', w), ulang = () => render(w, app, [tab]);
  try { await (tab === 'cair' ? cair : tab === 'konfigurasi' ? konfig : sk)(isi, app, ulang); }
  catch (e) { isi.innerHTML = `<div class="kartu pad">${esc(e.message)}</div>`; }
}

async function sk(isi, app, ulang) {
  const d = await api('daftarSK');
  const kelola = app.izin('program_kelola');
  const pilihAwal = JSON.parse(sessionStorage.getItem('copm_sk_pilih') || '[]'); sessionStorage.removeItem('copm_sk_pilih');
  isi.innerHTML = `${kelola ? `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Siap masuk SK <span class="meta">(${d.siap.length})</span></h2><button class="tombol utama" id="sk-baru" ${d.siap.length ? '' : 'disabled'}>${ikon('tambah')} SK baru dari pilihan</button></div>
      ${d.siap.length ? `<div class="daftar-pilih">${d.siap.map(k => `<label><input type="checkbox" value="${esc(k.id)}" data-skema="${esc(k.skema)}" ${pilihAwal.includes(k.id) ? 'checked' : ''}> <b>${esc(k.nama)}</b> <span class="meta">${esc(k.skema)} · ${esc(k.nim)} · ${fRp(k.nominal_acc)}</span></label>`).join('')}</div>` : '<p class="meta">Belum ada kasus dengan dokumen lengkap yang menunggu SK.</p>'}</section>` : ''}
    ${d.sk.map(s => { const i = d.tahap.indexOf(s.tahap); return `<section class="kartu pad kartu-sk"><div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:240px"><h2>${esc(s.judul)}</h2>
        <p class="meta" style="margin:2px 0 0">${esc(s.skema)}${s.gelombang ? ' · ' + esc(s.gelombang) : ''} · ${s.penerima.length} penerima · total ${fRp(s.penerima.reduce((a, k) => a + Number(k.nominal_acc || 0), 0))}${s.nomor ? ' · No. ' + esc(s.nomor) : ''}</p></div>
        ${kelola && s.tahap !== 'Final' ? `<button class="tombol" data-maju="${esc(s.id)}" data-ke="${esc(d.tahap[i + 1])}">Ke ${esc(d.tahap[i + 1])} →</button>` : ''}</div>
      <ol class="pita-tahap">${d.tahap.map((t, j) => `<li class="${j < i || s.tahap === 'Final' ? 'lewat' : j === i ? 'kini' : ''}">${esc(t)}</li>`).join('')}</ol>
      <details><summary class="kecil">Penerima</summary><ul class="daftar-penerima">${s.penerima.map(k => `<li><a href="#/kasus/${encodeURIComponent(k.id)}">${esc(k.nama)}</a> <span class="meta">${esc(k.nim)} · ${fRp(k.nominal_acc)} · ${esc(k.status)}</span>
        ${kelola && s.tahap !== 'Final' ? `<button class="tombol-mini batal" data-keluar="${esc(k.id)}" data-sk="${esc(s.id)}">Keluarkan</button>` : ''}</li>`).join('') || '<li class="meta">Belum ada penerima.</li>'}</ul></details></section>`; }).join('') || '<div class="kartu pad"><p class="meta" style="margin:0">Belum ada SK.</p></div>'}`;
  const bb = $('#sk-baru', isi); if (bb) bb.onclick = async () => {
    const pilih = $$('.daftar-pilih input:checked', isi);
    if (!pilih.length) return toast('Centang penerima dulu.', { galat: true });
    const skema = [...new Set(pilih.map(c => c.dataset.skema))];
    if (skema.length > 1) return toast('Satu SK untuk satu skema. Pilih penerima dengan skema yang sama.', { galat: true });
    const v = await modal({ judul: 'SK Rektor baru', isi: `<div class="form-agenda"><div class="isian-grup" data-kolom="judul"><label for="m-jdl">Judul SK</label><input id="m-jdl" class="isian" value="SK Rektor Penerima ${esc(skema[0])} " ><span class="pesan-galat"></span></div>
      <div class="isian-grup"><label for="m-gel">Gelombang (opsional)</label><input id="m-gel" class="isian" placeholder="Mis. Gelombang 2 2027"></div><p class="meta" style="margin:0">${pilih.length} penerima. Draf suratnya tetap dibuat sebagai tiket surat COPM.</p></div>`,
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Buat SK', gaya: 'utama', periksa: async dl => { try { return await api('simpanSK', { judul: $('#m-jdl', dl).value, gelombang: $('#m-gel', dl).value, skema: skema[0], tambah: pilih.map(c => c.value) }); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true, lama: 8000 }); return false; } } }] });
    if (v) { toast('SK dibuat.'); ulang(); }
  };
  $$('[data-maju]', isi).forEach(b => b.onclick = async () => {
    let nomor = '';
    if (b.dataset.ke === 'Final') { const v = await modal({ judul: 'SK Final', isi: '<div class="isian-grup"><label for="m-no">Nomor SK</label><input id="m-no" class="isian" placeholder="Nomor dari E-Office/bank nomor"></div><p class="meta">Setelah Final, penerima tidak bisa diubah dan kasus siap diajukan ke keuangan.</p>', tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Tetapkan Final', gaya: 'utama', periksa: dl => $('#m-no', dl).value.trim() || '-' }] }); if (!v) return; nomor = v === '-' ? '' : v; }
    try { await api('simpanSK', { id: b.dataset.maju, tahap: b.dataset.ke, nomor }); toast('SK ke tahap ' + b.dataset.ke); ulang(); } catch (e) { toast(e.message, { galat: true }); }
  });
  $$('[data-keluar]', isi).forEach(b => b.onclick = async () => { if (!(await konfirmasi('Keluarkan dari SK?', 'Kasus kembali ke daftar "siap masuk SK".', 'Keluarkan'))) return; try { await api('simpanSK', { id: b.dataset.sk, keluarkan: [b.dataset.keluar] }); ulang(); } catch (e) { toast(e.message, { galat: true }); } });
}

async function cair(isi, app, ulang) {
  const d = await api('daftarBatch');
  const kelola = app.izin('program_kelola'), keu = app.izin('program_cair');
  isi.innerHTML = `${kelola ? `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Siap diajukan ke keuangan <span class="meta">(${d.siap.length})</span></h2>
      <button class="tombol utama" id="batch-baru" ${d.siap.length ? '' : 'disabled'}>Buat batch dari pilihan</button></div>
      ${d.siap.length ? `<div class="daftar-pilih">${d.siap.map(k => `<label><input type="checkbox" value="${esc(k.id)}" checked> <b>${esc(k.nama)}</b> <span class="meta">${esc(k.skema)} · ${esc(k.nim)} · diajukan ${fRp(k.nominal_diajukan)}</span></label>`).join('')}</div>` : '<p class="meta">Belum ada kasus dengan SK Final yang siap diajukan.</p>'}</section>` : ''}
    ${d.batch.map(b => `<section class="kartu pad"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div style="flex:1"><h2>${esc(b.judul)}</h2><p class="meta" style="margin:2px 0 0">Diajukan ${esc(b.tanggal_ajukan)} · ${b.item.length} penerima · total <b>${fRp(b.total)}</b></p></div>
        <span class="pil biru">Diajukan ${b.item.filter(k => k.status_cair === 'Diajukan').length}</span><span class="pil hijau">Ditransfer ${b.item.filter(k => k.status_cair !== 'Diajukan').length}</span>
        ${keu ? `<button class="tombol" data-cair-batch="${esc(b.id)}">Isi transfer (semua)</button>` : ''}</div>
      <div class="gulir-x"><table class="tabel"><thead><tr><th>Penerima</th><th>Skema</th><th>Diajukan</th><th>Status</th><th>Tanggal</th>${keu ? '<th></th>' : ''}</tr></thead><tbody>${b.item.map(k => `<tr><td><a href="#/kasus/${encodeURIComponent(k.id)}">${esc(k.nama)}</a><div class="meta">${esc(k.nim)}</div></td><td>${esc(k.skema)}</td><td>${fRp(k.nominal_diajukan)}</td>
        <td><span class="pil ${k.status_cair === 'Diajukan' ? 'biru' : 'hijau'}">${esc(k.status_cair)}</span></td><td class="meta">${esc(k.tanggal_cair || '')}</td>${keu ? `<td><button class="tombol-mini" data-cair="${esc(k.id)}">Isi</button></td>` : ''}</tr>`).join('')}</tbody></table></div></section>`).join('') || '<div class="kartu pad"><p class="meta" style="margin:0">Belum ada batch pencairan.</p></div>'}`;
  const bb = $('#batch-baru', isi); if (bb) bb.onclick = async () => {
    const ids = $$('.daftar-pilih input:checked', isi).map(c => c.value);
    if (!ids.length) return toast('Centang penerima dulu.', { galat: true });
    try { await api('buatBatch', { ids }); toast('Batch dibuat dan diajukan ke keuangan.'); ulang(); } catch (e) { toast(e.message, { galat: true, lama: 8000 }); }
  };
  $$('[data-cair]', isi).forEach(b => b.onclick = () => isiCair([b.dataset.cair], ulang));
  $$('[data-cair-batch]', isi).forEach(b => b.onclick = () => isiCair(d.batch.find(x => x.id === b.dataset.cairBatch).item.map(k => k.id), ulang));
}

async function konfig(isi, app, ulang) {
  const d = await api('konfigurasiProgram');
  const ubah = d.bisaUbah;
  isi.innerHTML = `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Skema dana</h2>${ubah ? `<button class="tombol" id="skema-baru">${ikon('tambah')} Skema</button>` : ''}</div>
      <div class="gulir-x"><table class="tabel"><thead><tr><th>Kode</th><th>Nama</th><th>Perhitungan</th><th>Plafon</th><th>Per bulan</th><th>Maks. bulan</th><th>Aktif</th>${ubah ? '<th></th>' : ''}</tr></thead><tbody>
      ${d.skema.map(s => `<tr><td><span class="pil-skema">${esc(s.kode)}</span></td><td>${esc(s.nama)}<div class="meta">${esc(s.keterangan || '')}</div></td><td>${({ at_cost: 'At cost (reimburse)', lumpsum: 'Lumpsum per bulan', tetap: 'Nominal tetap' })[s.hitung] || esc(s.hitung)}</td>
        <td>${fRp(s.plafon || '')}</td><td>${fRp(s.plafon_bulanan || '')}</td><td>${esc(s.maks_bulan || '—')}</td><td>${s.aktif === 'tidak' ? '<span class="pil abu">tidak</span>' : '<span class="pil hijau">ya</span>'}</td>${ubah ? `<td><button class="tombol-mini" data-skema="${esc(s.kode)}">${ikon('pena', 12)}</button></td>` : ''}</tr>`).join('')}</tbody></table></div></section>
    ${d.skema.map(s => `<section class="kartu pad"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1">Checklist ${esc(s.nama)}</h2>${ubah ? `<button class="tombol-mini" data-ck-baru="${esc(s.kode)}">${ikon('tambah', 12)} Dokumen</button>` : ''}</div>
      ${d.fase.slice(0, 3).map(([f, l]) => { const it = d.checklist.filter(c => c.skema === s.kode && c.fase === f && c.aktif !== 'tidak'); return it.length ? `<h3 class="kecil" style="margin:10px 0 4px">${esc(l)}</h3><ul class="daftar-ck">${it.map(c => `<li><b>${esc(c.nama)}</b> ${c.wajib === 'ya' ? '<span class="pil biru">wajib</span>' : '<span class="pil abu">opsional</span>'}${c.perlu_hc === 'ya' ? ' <span class="pil abu">HC</span>' : ''}${c.perlu_nominal === 'ya' ? ' <span class="pil abu">nominal</span>' : ''}
        ${c.keterangan ? `<div class="meta">${esc(c.keterangan)}</div>` : ''}${ubah ? ` <button class="tombol-mini" data-ck="${esc(c.id)}">${ikon('pena', 12)}</button>` : ''}</li>`).join('')}</ul>` : ''; }).join('') || '<p class="meta">Belum ada checklist.</p>'}</section>`).join('')}`;
  const formSkema = async (s = { hitung: 'tetap', aktif: 'ya', warna: 'biru' }) => {
    const v = await modal({ judul: s.kode ? 'Ubah skema ' + s.kode : 'Skema baru', isi: `<div class="form-agenda">
      <div class="grid-2"><div class="isian-grup" data-kolom="kode"><label for="s-kode">Kode</label><input id="s-kode" class="isian" value="${esc(s.kode || '')}" ${s.kode ? 'readonly' : ''} placeholder="TG"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="nama"><label for="s-nama">Nama</label><input id="s-nama" class="isian" value="${esc(s.nama || '')}"><span class="pesan-galat"></span></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-hit">Perhitungan</label><select id="s-hit" class="isian"><option value="at_cost">At cost (reimburse, MIN SK & bukti)</option><option value="lumpsum">Lumpsum per bulan</option><option value="tetap">Nominal tetap</option></select></div>
        <div class="isian-grup"><label for="s-warna">Warna</label><select id="s-warna" class="isian">${['langit', 'biru', 'indigo', 'hijau', 'kuning', 'oranye', 'merah'].map(x => `<option ${x === s.warna ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-pl">Plafon total (Rp)</label><input id="s-pl" class="isian" inputmode="numeric" value="${esc(s.plafon || '')}"></div><div class="isian-grup"><label for="s-pb">Plafon per bulan (Rp)</label><input id="s-pb" class="isian" inputmode="numeric" value="${esc(s.plafon_bulanan || '')}"></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="s-mb">Maks. bulan</label><input id="s-mb" class="isian" inputmode="numeric" value="${esc(s.maks_bulan || '')}"></div><div class="isian-grup"><label for="s-ur">Urutan</label><input id="s-ur" class="isian" inputmode="numeric" value="${esc(s.urutan || '10')}"></div></div>
      <div class="isian-grup"><label for="s-ket">Keterangan / dasar aturan</label><input id="s-ket" class="isian" value="${esc(s.keterangan || '')}"></div>
      <label class="kecil" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="s-aktif" ${s.aktif !== 'tidak' ? 'checked' : ''}> Aktif (tampil di Program)</label>
      <p class="meta" style="margin:0">Keputusan yang sudah dibuat tidak berubah: parameternya disalin ke kasus saat diputuskan.</p></div>`,
      saatBuka: dl => { $('#s-hit', dl).value = s.hitung || 'tetap'; },
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { return await api('simpanSkema', { kode: $('#s-kode', dl).value, nama: $('#s-nama', dl).value, hitung: $('#s-hit', dl).value, warna: $('#s-warna', dl).value,
        plafon: $('#s-pl', dl).value, plafon_bulanan: $('#s-pb', dl).value, maks_bulan: $('#s-mb', dl).value, urutan: $('#s-ur', dl).value, keterangan: $('#s-ket', dl).value, aktif: $('#s-aktif', dl).checked }); }
        catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
    if (v) { toast('Skema disimpan.'); ulang(); }
  };
  const formCk = async c => {
    const v = await modal({ judul: c.id ? 'Ubah dokumen checklist' : 'Dokumen checklist baru', isi: `<div class="form-agenda">
      <div class="isian-grup" data-kolom="nama"><label for="c-nama">Nama dokumen</label><input id="c-nama" class="isian" value="${esc(c.nama || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup"><label for="c-fase">Fase</label><select id="c-fase" class="isian">${d.fase.slice(0, 3).map(([f, l]) => `<option value="${f}" ${f === c.fase ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="chip-baris"><label class="kecil"><input type="checkbox" id="c-wajib" ${c.wajib !== '' ? 'checked' : ''}> Wajib</label><label class="kecil"><input type="checkbox" id="c-hc" ${c.perlu_hc === 'ya' ? 'checked' : ''}> Perlu hard copy</label><label class="kecil"><input type="checkbox" id="c-nom" ${c.perlu_nominal === 'ya' ? 'checked' : ''}> Bukti bayar (isi nominal)</label></div>
      <div class="isian-grup"><label for="c-ket">Keterangan / aturan</label><input id="c-ket" class="isian" value="${esc(c.keterangan || '')}"></div>
      <div class="isian-grup"><label for="c-ur">Urutan</label><input id="c-ur" class="isian" inputmode="numeric" value="${esc(c.urutan || '100')}"></div></div>`,
      tombol: [...(c.id ? [{ label: 'Hapus', gaya: 'bahaya', periksa: async () => { try { return await api('simpanChecklist', { ...c, wajib: c.wajib === 'ya', perlu_hc: c.perlu_hc === 'ya', perlu_nominal: c.perlu_nominal === 'ya', hapus: true }); } catch (e) { toast(e.message, { galat: true }); return false; } } }] : []),
        { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { return await api('simpanChecklist', { id: c.id, skema: c.skema, nama: $('#c-nama', dl).value, fase: $('#c-fase', dl).value, wajib: $('#c-wajib', dl).checked,
          perlu_hc: $('#c-hc', dl).checked, perlu_nominal: $('#c-nom', dl).checked, keterangan: $('#c-ket', dl).value, urutan: $('#c-ur', dl).value }); }
          catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
    if (v) { toast('Checklist disimpan.'); ulang(); }
  };
  const sb = $('#skema-baru', isi); if (sb) sb.onclick = () => formSkema();
  $$('[data-skema]', isi).forEach(b => b.onclick = () => formSkema(d.skema.find(s => s.kode === b.dataset.skema)));
  $$('[data-ck-baru]', isi).forEach(b => b.onclick = () => formCk({ skema: b.dataset.ckBaru, fase: 'laporan', wajib: 'ya' }));
  $$('[data-ck]', isi).forEach(b => b.onclick = () => formCk(d.checklist.find(c => c.id === b.dataset.ck)));
}
