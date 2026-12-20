// v3.0 — Detail kasus: stepper 5 fase, checklist dokumen (versi, verifikasi SC/HC, Upload nanti), Aksi berikutnya, keputusan, catatan, linimasa.
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, konfirmasi, fTanggal } from '../ui.js';
import { fRp, formKasus } from './program.js';

const PIL_SC = { 'Sesuai': 'hijau', 'Menunggu': 'biru', 'Perlu revisi': 'kuning', 'Ditolak': 'merah', 'Upload nanti': 'abu' };
const LABEL_AKSI = { buat_kasus: 'Kasus dibuat', ubah_kasus: 'Data kasus diubah', dokumen_tambah: 'Dokumen ditambahkan', dokumen_verifikasi: 'Dokumen diperiksa', keputusan: 'Keputusan',
  setuju_pimpinan: 'Disetujui pimpinan', masuk_sk: 'Masuk SK', keluar_sk: 'Keluar dari SK', masuk_batch: 'Masuk batch pencairan', status_cair: 'Status pencairan',
  status_kasus: 'Status berubah', batalkan_kasus: 'Dibatalkan', pulihkan_kasus: 'Dipulihkan', catatan_kasus: 'Catatan' };

export async function render(w, app, [id]) {
  if (!app.fitur('modul_program')) { w.innerHTML = '<div class="kartu pad">Modul Program belum aktif.</div>'; return; }
  w.innerHTML = '<div class="kerangka" style="height:300px"></div>';
  let d;
  try { d = await api('detailKasus', { id }); } catch (e) { w.innerHTML = `<div class="kartu pad"><p>${esc(e.message)}</p><a href="#/program">← Program</a></div>`; return; }
  const k = d.kasus, b = d.bisa, ulang = () => render(w, app, [id]);
  const iFase = d.fase.findIndex(([f]) => f === k.fase);
  w.innerHTML = `<div class="atas"><a href="#/program/${esc(k.skema)}" class="kecil">← ${esc(d.skema ? d.skema.nama : 'Program')}</a></div>
    <div class="kepala-kasus"><div><h1 style="font-size:28px">${esc(k.mhs_nama)}</h1><p class="meta" style="margin:2px 0 0">${esc(k.nim)} · ${esc(k.fakultas || '')}${k.prodi ? ' · ' + esc(k.prodi) : ''} · ${esc(k.kode_tampil)}</p></div>
      <div class="chip-baris"><span class="pil-skema">${esc(k.skema)}</span><span class="pil ${['DITOLAK', 'DIBATALKAN'].includes(k.status) ? 'merah' : k.status === 'CAIR' ? 'hijau' : 'biru'}">${esc(k.status)}</span>
        ${k.menunggu ? `<span class="pil-menunggu m-${esc(k.menunggu.toLowerCase())}">Menunggu: ${esc(k.menunggu)}</span>` : ''}<span class="meta${k.hari_di_tahap >= 7 ? ' lama' : ''}">${k.hari_di_tahap} hari di tahap ini</span></div></div>
    <ol class="stepper-fase">${d.fase.map(([f, l, wr], i) => `<li class="w-${wr} ${i < iFase || k.status === 'CAIR' ? 'lewat' : i === iFase ? 'kini' : ''}"><span class="titik-warna"></span>${esc(l)}</li>`).join('')}</ol>
    <div class="grid-kasus">
      <div class="kolom-kiri">${d.fase.slice(0, 3).map(([f, l]) => { const item = d.checklist.filter(c => c.fase === f); if (!item.length) return ''; return `<section class="kartu pad blok-checklist"><h2>${esc(l)}</h2>
        ${item.map(c => { const v = c.versi.find(x => x.terbaru === 'ya'); return `<div class="item-ck">
          <div class="item-ck-kepala"><span class="cek-bulat ${v && v.status_sc === 'Sesuai' && (!c.perlu_hc || v.hc) ? 'beres' : ''}">${ikon('cek', 12)}</span>
            <b>${esc(c.nama)}</b>${c.wajib === 'ya' ? '' : '<span class="meta">opsional</span>'}${c.perlu_hc === 'ya' ? `<span class="pil ${v && v.hc ? 'hijau' : 'abu'}" title="Hard copy diterima di kantor">HC ${v && v.hc ? '✓' : ''}</span>` : ''}
            ${v ? `<span class="pil ${PIL_SC[v.status_sc] || 'abu'}">${esc(v.status_sc)}</span>` : '<span class="pil abu">Belum</span>'}</div>
          ${c.keterangan ? `<p class="meta" style="margin:2px 0 0 30px">${esc(c.keterangan)}</p>` : ''}
          ${v ? `<div class="item-ck-isi">${v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener">Buka berkas v${esc(v.versi)} ↗</a>` : `<span class="meta">v${esc(v.versi)} · belum diunggah</span>`}${v.nominal ? ` · <b>${fRp(v.nominal)}</b>` : ''}
            <span class="meta"> · ${esc(v.diunggah_oleh)}, ${esc(fTanggal(v.diunggah_pada.slice(0, 10)))}</span>${v.catatan ? `<div class="catatan-dok">${esc(v.catatan)}</div>` : ''}</div>` : ''}
          <div class="item-ck-aksi">${b.kelola ? `<button class="tombol-mini" data-tambah="${esc(c.id)}">${ikon('tambah', 12)} ${v ? 'Versi baru' : 'Tambah berkas'}</button>` : ''}
            ${b.verifikasi && v && v.status_sc !== 'Upload nanti' ? `<button class="tombol-mini ok" data-v="${esc(v.id)}" data-s="Sesuai">Sesuai</button><button class="tombol-mini" data-v="${esc(v.id)}" data-s="Perlu revisi">Perlu revisi</button><button class="tombol-mini batal" data-v="${esc(v.id)}" data-s="Ditolak">Tolak</button>` : ''}
            ${b.verifikasi && v && c.perlu_hc === 'ya' ? `<button class="tombol-mini" data-hc="${esc(v.id)}" data-nilai="${v.hc ? '' : '1'}">${v.hc ? 'Batalkan HC' : 'HC diterima'}</button>` : ''}
            ${c.versi.length > 1 ? `<details class="riwayat-versi"><summary class="meta">${c.versi.length} versi</summary>${c.versi.map(x => `<div class="meta">v${esc(x.versi)} · ${esc(x.status_sc)}${x.nominal ? ' · ' + fRp(x.nominal) : ''} · ${esc(x.diunggah_pada.slice(0, 10))}${x.url ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">buka</a>` : ''}</div>`).join('')}</details>` : ''}</div>
        </div>`; }).join('')}</section>`; }).join('')}</div>
      <aside class="kolom-kanan">
        <section class="kartu pad kartu-aksi"><span class="meta">Aksi berikutnya</span><h2 style="font-size:18px">${esc(k.aksi || (k.status === 'CAIR' ? 'Selesai — dana sudah ditransfer' : '—'))}</h2><div id="tombol-aksi" class="chip-baris"></div></section>
        <section class="kartu pad data-kasus"><h2>Data kasus</h2><dl>
          <dt>Program</dt><dd>${esc(k.program_nama)}${k.host ? ' · ' + esc(k.host) : ''}${k.negara ? ' · ' + esc(k.negara) : ''}</dd>
          <dt>Periode</dt><dd>${k.tanggal_mulai ? esc(fTanggal(k.tanggal_mulai)) + ' – ' + esc(fTanggal(k.tanggal_selesai || k.tanggal_mulai)) : '—'}</dd>
          <dt>Diajukan mahasiswa</dt><dd>${fRp(k.nominal_pengajuan)}</dd>
          <dt>Disetujui</dt><dd>${k.keputusan === 'APPROVE' ? fRp(k.nominal_acc) + (k.bulan_acc ? ` (${esc(k.bulan_acc)} bulan)` : '') : k.keputusan === 'TOLAK' ? 'Ditolak' : '—'}${k.alasan_override ? `<div class="meta">Di atas plafon: ${esc(k.alasan_override)}</div>` : ''}${k.catatan_keputusan ? `<div class="meta">${esc(k.catatan_keputusan)}</div>` : ''}</dd>
          <dt>Diajukan ke keuangan</dt><dd>${k.keputusan === 'APPROVE' ? fRp(k.nominal_diajukan) + (d.skema && d.skema.hitung === 'at_cost' ? ' <span class="meta">(MIN SK, bukti bayar)</span>' : '') : '—'}</dd>
          <dt>SK Rektor</dt><dd>${d.sk ? `${esc(d.sk.judul)} · <b>${esc(d.sk.tahap)}</b>${d.sk.nomor ? ' · ' + esc(d.sk.nomor) : ''}` : '—'}</dd>
          <dt>Pencairan</dt><dd>${d.batch ? `${esc(d.batch.judul)} · ${esc(k.status_cair)}${k.tanggal_cair ? ' ' + esc(fTanggal(k.tanggal_cair)) : ''}` : '—'}</dd></dl>
          ${b.kelola ? `<div class="chip-baris"><button class="tombol-mini" id="ubah-kasus">${ikon('pena', 12)} Ubah data</button><button class="tombol-mini batal" id="batal-kasus">${k.status === 'DIBATALKAN' ? 'Pulihkan' : 'Batalkan kasus'}</button></div>` : ''}</section>
        <section class="kartu pad"><h2>Catatan internal</h2><div class="daftar-catatan">${d.komentar.map(c => `<div class="catatan"><b>${esc(c.penulis)}</b> <span class="meta">${esc(c.waktu.slice(0, 16).replace('T', ' '))}</span><p>${esc(c.teks)}</p></div>`).join('') || '<p class="meta">Belum ada catatan.</p>'}</div>
          <form id="f-catatan" class="chip-baris" style="margin-top:8px"><input id="catatan-baru" class="isian" placeholder="Tulis catatan untuk tim DPI…" style="flex:1" aria-label="Catatan baru"><button class="tombol-mini" type="submit">Kirim</button></form></section>
        <section class="kartu pad"><h2>Linimasa</h2><ol class="linimasa-kasus">${d.log.map(l => `<li><b>${esc(LABEL_AKSI[l.aksi] || l.aksi)}</b>${l.ke ? ': ' + esc(l.ke) : ''}${l.catatan ? `<div class="meta">${esc(l.catatan)}</div>` : ''}<div class="meta">${esc(l.pelaku)} · ${esc(l.waktu.slice(0, 16).replace('T', ' '))}</div></li>`).join('')}</ol></section>
      </aside></div>`;

  // ---- tombol aksi berikutnya (satu tombol utama sesuai status & izin)
  const ta = $('#tombol-aksi', w), tombol = (label, fn, utama = true) => { const x = document.createElement('button'); x.className = 'tombol ' + (utama ? 'utama' : 'hantu'); x.textContent = label; x.onclick = fn; ta.appendChild(x); };
  if (k.status === 'EVALUASI' && b.keputusan) tombol('Isi keputusan', () => keputusan(d, ulang));
  if (k.status === 'MENUNGGU PIMPINAN' && b.setuju) tombol('Setujui', async () => { try { await api('setujuiKasus', { id: k.id }); toast('Disetujui.'); ulang(); } catch (e) { toast(e.message, { galat: true }); } });
  if (k.status === 'MENUNGGU PIMPINAN' && b.keputusan) tombol('Ubah keputusan', () => keputusan(d, ulang), false);
  if (k.status === 'SK REKTOR' && b.kelola) tombol(k.sk_id ? 'Buka SK' : 'Masukkan ke SK', () => { if (!k.sk_id) sessionStorage.setItem('copm_sk_pilih', JSON.stringify([k.id])); location.hash = '#/pusat/sk'; });
  if (k.status === 'SIAP DIAJUKAN' && b.kelola) tombol('Masukkan ke batch', () => { location.hash = '#/pusat/cair'; });
  if (k.status === 'DIAJUKAN KEUANGAN' && b.cair) tombol('Isi transfer', () => isiCair([k.id], ulang));
  if (['PRA-BERANGKAT', 'PELAPORAN'].includes(k.status) && k.menunggu === 'Mahasiswa') tombol('Salin pengingat untuk mahasiswa', () => {
    const kurang = d.checklist.filter(c => c.fase === k.fase && c.wajib === 'ya' && !c.versi.some(v => v.terbaru === 'ya' && v.status_sc === 'Sesuai')).map(c => '• ' + c.nama);
    navigator.clipboard.writeText(`Halo ${k.mhs_nama.split(' ')[0]}, mohon lengkapi dokumen ${d.skema.nama} berikut:\n${kurang.join('\n')}\nTerima kasih. — DPI IPB`).then(() => toast('Pengingat tersalin.'));
  }, false);
  if (!ta.children.length) ta.innerHTML = '<span class="meta">Tidak ada aksi untuk peranmu saat ini.</span>';

  // ---- dokumen
  $$('[data-tambah]', w).forEach(x => x.onclick = () => tambahDok(d, d.checklist.find(c => c.id === x.dataset.tambah), ulang));
  $$('[data-v]', w).forEach(x => x.onclick = async () => {
    let catatan = '';
    if (x.dataset.s !== 'Sesuai') { const v = await modal({ judul: x.dataset.s, isi: '<div class="isian-grup" data-kolom="catatan"><label for="m-cat">Catatan untuk mahasiswa</label><textarea id="m-cat" class="isian" rows="3"></textarea><span class="pesan-galat"></span></div>',
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => $('#m-cat', dl).value.trim() || (tampilkanGalat(dl, { catatan: 'Catatan wajib.' }), false) }] }); if (!v) return; catatan = v; }
    try { await api('verifikasiDokumen', { id: x.dataset.v, status_sc: x.dataset.s, catatan }); ulang(); } catch (e) { toast(e.message, { galat: true }); }
  });
  $$('[data-hc]', w).forEach(x => x.onclick = async () => { try { await api('verifikasiDokumen', { id: x.dataset.hc, hc: !!x.dataset.nilai }); ulang(); } catch (e) { toast(e.message, { galat: true }); } });
  const uk = $('#ubah-kasus', w); if (uk) uk.onclick = () => formKasus(app, { ...k, nama: k.mhs_nama }, ulang);
  const bk = $('#batal-kasus', w); if (bk) bk.onclick = async () => {
    if (k.status === 'DIBATALKAN') { try { await api('batalkanKasus', { id: k.id, pulihkan: true }); ulang(); } catch (e) { toast(e.message, { galat: true }); } return; }
    const v = await modal({ judul: 'Batalkan kasus?', isi: '<div class="isian-grup" data-kolom="alasan"><label for="m-al">Alasan</label><textarea id="m-al" class="isian" rows="2" placeholder="Mis. mahasiswa mundur"></textarea><span class="pesan-galat"></span></div>',
      tombol: [{ label: 'Kembali', nilai: null, gaya: 'hantu' }, { label: 'Batalkan kasus', gaya: 'bahaya', periksa: async dl => { try { await api('batalkanKasus', { id: k.id, alasan: $('#m-al', dl).value }); return true; } catch (e) { tampilkanGalat(dl, e.kolom || {}, e.message); return false; } } }] });
    if (v) ulang();
  };
  $('#f-catatan', w).addEventListener('submit', async e => { e.preventDefault(); try { await api('komentarKasus', { id: k.id, teks: $('#catatan-baru', w).value }); ulang(); } catch (x) { toast(x.message, { galat: true }); } });
}

async function tambahDok(d, c, ulang) {
  const v = await modal({ judul: c.nama, isi: `<div class="form-agenda">
    <div class="isian-grup" data-kolom="url"><label for="m-url">Tautan Google Drive berkas</label><input id="m-url" class="isian" placeholder="https://drive.google.com/file/d/…"><span class="pesan-galat"></span>
      <span class="meta">Unggah berkas ke folder kasus di Drive DPI, lalu tempel tautannya. (Unggah langsung dari COPM menyusul.)</span></div>
    ${c.perlu_nominal === 'ya' ? '<div class="isian-grup" data-kolom="nominal"><label for="m-nom">Nominal bukti bayar (Rp, angka saja)</label><input id="m-nom" class="isian" inputmode="numeric" placeholder="6250000"><span class="pesan-galat"></span></div>' : ''}
    ${c.perlu_hc === 'ya' ? '<label class="kecil" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="m-hc"> Hard copy sudah diterima di kantor</label>' : ''}
    <div class="isian-grup"><label for="m-cat2">Catatan (opsional)</label><input id="m-cat2" class="isian"></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' },
      { label: 'Upload nanti', periksa: async dl => { try { await api('tambahDokumen', { kasus_id: d.kasus.id, checklist_id: c.id, nanti: true, catatan: $('#m-cat2', dl).value }); return true; } catch (e) { toast(e.message, { galat: true }); return false; } } },
      { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { await api('tambahDokumen', { kasus_id: d.kasus.id, checklist_id: c.id, url: $('#m-url', dl).value, nominal: ($('#m-nom', dl) || {}).value, hc: !!($('#m-hc', dl) || {}).checked, catatan: $('#m-cat2', dl).value }); return true; }
        catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Dokumen ditambahkan.'); ulang(); }
}
async function keputusan(d, ulang) {
  const k = d.kasus, s = d.skema || {}, lump = s.hitung === 'lumpsum';
  const v = await modal({ judul: 'Keputusan ' + (s.nama || k.skema), isi: `<div class="form-agenda">
    <div class="chip-baris" role="radiogroup"><label class="chip"><input type="radio" name="kep" value="APPROVE" ${k.keputusan !== 'TOLAK' ? 'checked' : ''}> Setujui</label><label class="chip"><input type="radio" name="kep" value="TOLAK" ${k.keputusan === 'TOLAK' ? 'checked' : ''}> Tolak</label></div>
    <p class="meta" style="margin:0">Aturan ${esc(s.nama || '')}: ${lump ? `maks. ${fRp(s.plafon_bulanan)}/bulan, maks. ${esc(s.maks_bulan || '—')} bulan, tidak melebihi lama program` : s.plafon ? `plafon ${fRp(s.plafon)} (lebih tinggi wajib alasan)` : 'belum ada plafon'}. Diajukan mahasiswa: ${fRp(k.nominal_pengajuan)}.</p>
    <div class="grid-2"><div class="isian-grup" data-kolom="nominal_acc"><label for="m-acc">Nominal disetujui (Rp)</label><input id="m-acc" class="isian" inputmode="numeric" value="${esc(k.nominal_acc || '')}"><span class="pesan-galat"></span></div>
      ${lump ? `<div class="isian-grup" data-kolom="bulan_acc"><label for="m-bln">Jumlah bulan</label><input id="m-bln" class="isian" inputmode="numeric" value="${esc(k.bulan_acc || '')}"><span class="pesan-galat"></span></div>` : ''}</div>
    <div class="isian-grup" data-kolom="alasan_override"><label for="m-ovr">Alasan bila di atas plafon</label><input id="m-ovr" class="isian" value="${esc(k.alasan_override || '')}"><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="catatan"><label for="m-ck">Catatan / alasan penolakan</label><textarea id="m-ck" class="isian" rows="2">${esc(k.catatan_keputusan || '')}</textarea><span class="pesan-galat"></span></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan keputusan', gaya: 'utama', periksa: async dl => {
      try { return await api('putuskanKasus', { id: k.id, keputusan: dl.querySelector('[name=kep]:checked').value, nominal_acc: $('#m-acc', dl).value, bulan_acc: ($('#m-bln', dl) || {}).value, alasan_override: $('#m-ovr', dl).value, catatan: $('#m-ck', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Keputusan disimpan.' + (v.peringatan && v.peringatan.length ? ' ' + v.peringatan.join(' ') : '')); ulang(); }
}
export async function isiCair(ids, ulang) {
  const v = await modal({ judul: 'Status pencairan', isi: `<div class="form-agenda"><div class="chip-baris"><label class="chip"><input type="radio" name="sc" value="Ditransfer" checked> Ditransfer</label><label class="chip"><input type="radio" name="sc" value="Bukti diterima"> Bukti transfer diterima</label></div>
    <div class="isian-grup" data-kolom="tanggal_cair"><label for="m-tgl">Tanggal transfer</label><input id="m-tgl" type="date" class="isian"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="m-nt">Nominal ditransfer (opsional, Rp)</label><input id="m-nt" class="isian" inputmode="numeric"></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('ubahCair', { ids, status_cair: dl.querySelector('[name=sc]:checked').value, tanggal_cair: $('#m-tgl', dl).value, nominal_transfer: $('#m-nt', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Status pencairan disimpan.'); ulang(); }
}
