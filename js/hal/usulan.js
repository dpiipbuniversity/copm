// v3.3 — Detail usulan hibah: stepper 5 tahap, dokumen per tahap (tautan Drive / unggah langsung / Upload nanti, versi, verifikasi SC & HC),
// aksi berikutnya sesuai status & akses, keputusan seleksi, kontrak, termin, luaran, pengembalian, catatan internal, linimasa.
import { api, GalatApi, unggahObjek } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, fTanggal, fRp, singkatSkema, kodeTampil } from '../ui.js';
import { formUsulan, catatCair } from './hibah.js';

const PIL_SC = { 'Sesuai': 'hijau', 'Menunggu': 'biru', 'Perlu revisi': 'kuning', 'Ditolak': 'merah', 'Upload nanti': 'abu' };
const LABEL_FASE = { usulan: 'Dokumen usulan', penetapan: 'SK & kontrak', pelaksanaan: 'Pelaksanaan', penutupan: 'Laporan akhir & penutupan' };
const LABEL_AKSI = { buat_usulan: 'Usulan dibuat', ubah_usulan: 'Data diubah', dokumen_tambah: 'Dokumen ditambahkan', dokumen_verifikasi: 'Dokumen diperiksa', keputusan: 'Keputusan seleksi',
  masuk_sk: 'Masuk SK', keluar_sk: 'Keluar dari SK', kontrak: 'Kontrak', termin_diajukan: 'Termin diajukan', termin_cair: 'Termin cair', termin_dikembalikan: 'Termin dikembalikan ke LPDP',
  termin_ditahan: 'Termin ditahan', luaran: 'Luaran diperbarui', verifikasi_luaran: 'Luaran diperiksa', pengembalian: 'Pengembalian dana', status_usulan: 'Status berubah',
  batalkan_usulan: 'Dibatalkan', pulihkan_usulan: 'Dipulihkan', catatan_usulan: 'Catatan' };
const mClass = m => 'm-' + String(m || '').toLowerCase().replace(/\s+/g, '-');

export async function render(w, app, [id]) {
  if (!app.fitur('modul_program')) { w.innerHTML = '<div class="kartu pad">Modul Hibah belum aktif.</div>'; return; }
  w.innerHTML = '<div class="kerangka" style="height:300px"></div>';
  let d;
  try { d = await api('detailUsulan', { id }); } catch (e) { w.innerHTML = `<div class="kartu pad"><p>${esc(e.message)}</p><a href="#/hibah">← Hibah</a></div>`; return; }
  const u = d.usulan, s = d.skema || {}, b = d.bisa, ulang = () => render(w, app, [id]);
  const iFase = d.fase.findIndex(([f]) => f === u.fase), selesai = u.status === 'SELESAI';
  const termin = d.termin;
  w.innerHTML = `<div class="atas"><a href="#/hibah/usulan/${esc(u.skema)}" class="kecil">← Hibah · ${esc(s.nama || '')}</a></div>
    <div class="kepala-kasus"><div><h1 style="font-size:26px">${esc(u.pengusul_nama)}</h1><p style="margin:2px 0 0">${esc(u.judul)}</p><p class="meta" style="margin:2px 0 0">${esc(kodeTampil(u.kode_tampil))}${u.pengusul_unit ? ' · ' + esc(u.pengusul_unit) : ''}${u.mitra_nama ? ' · ' + esc(s.label_mitra || 'Mitra') + ': ' + esc(u.mitra_nama) : ''}${u.mitra_institusi ? ', ' + esc(u.mitra_institusi) : ''}${u.mitra_negara ? ' (' + esc(u.mitra_negara) + ')' : ''}</p></div>
      <div class="chip-baris"><span class="pil-skema">${esc(singkatSkema(u.skema))}</span><span class="pil ${['DITOLAK', 'DIBATALKAN', 'GAGAL LUARAN'].includes(u.status) ? 'merah' : selesai ? 'hijau' : 'biru'}">${esc(u.status)}</span>
        ${u.menunggu ? `<span class="pil-menunggu ${mClass(u.menunggu)}">Menunggu: ${esc(u.menunggu)}</span>` : ''}<span class="meta${u.hari_di_tahap >= 7 ? ' lama' : ''}">${u.hari_di_tahap} hari di tahap ini</span></div></div>
    <ol class="stepper-fase lima">${d.fase.map(([f, l, wr], i) => `<li class="w-${wr} ${i < iFase || selesai ? 'lewat' : i === iFase ? 'kini' : ''}"><span class="titik-warna"></span>${esc(l)}</li>`).join('')}</ol>
    <div class="grid-kasus">
      <div class="kolom-kiri">
        ${termin.length ? `<section class="kartu pad"><h2>Termin pencairan</h2><div class="termin-baris" style="margin-top:8px">${termin.map(t => `<div class="termin"><span class="meta">Termin ${esc(t.ke)} · ${esc(t.persen)}%</span><b>${fRp(t.nominal)}</b>
          <span class="pil ${t.status === 'Cair' ? 'hijau' : t.status === 'Dikembalikan' ? 'merah' : t.status ? 'biru' : 'abu'}">${esc(t.status || 'Belum')}</span>${t.tanggal ? ` <span class="meta">${esc(fTanggal(t.tanggal))}</span>` : ''}<div class="meta">Syarat: ${esc(t.syarat)}</div></div>`).join('')}</div></section>` : ''}
        ${d.faseDok.map(f => { const item = d.checklist.filter(c => c.fase === f); if (!item.length) return ''; return `<section class="kartu pad blok-checklist"><h2>${esc(LABEL_FASE[f] || f)}</h2>
          ${item.map(c => { const v = c.versi.find(x => x.terbaru === 'ya'); return `<div class="item-ck">
            <div class="item-ck-kepala"><span class="cek-bulat ${v && v.status_sc === 'Sesuai' && (c.perlu_hc !== 'ya' || v.hc) ? 'beres' : ''}">${ikon('cek', 12)}</span>
              <b>${esc(c.nama)}</b>${c.wajib === 'ya' ? '' : '<span class="meta">opsional</span>'}${c.perlu_hc === 'ya' ? `<span class="pil ${v && v.hc ? 'hijau' : 'abu'}" title="Hard copy diterima di kantor">HC ${v && v.hc ? '✓' : ''}</span>` : ''}
              ${v ? `<span class="pil ${PIL_SC[v.status_sc] || 'abu'}">${esc(v.status_sc)}</span>` : '<span class="pil abu">Belum</span>'}</div>
            ${c.keterangan ? `<p class="meta" style="margin:2px 0 0 30px">${esc(c.keterangan)}</p>` : ''}
            ${v ? `<div class="item-ck-isi">${v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener">Buka berkas v${esc(v.versi)} ↗</a>` : `<span class="meta">v${esc(v.versi)} · belum diunggah</span>`}${v.nominal ? ` · <b>${fRp(v.nominal)}</b>` : ''}
              <span class="meta"> · ${esc(v.diunggah_oleh)}, ${esc(fTanggal(v.diunggah_pada.slice(0, 10)))}</span>${v.catatan ? `<div class="catatan-dok">${esc(v.catatan)}</div>` : ''}</div>` : ''}
            <div class="item-ck-aksi">${b.kelola ? `<button class="tombol-mini" data-tambah="${esc(c.id)}">${ikon('tambah', 12)} ${v ? 'Versi baru' : 'Tambah berkas'}</button>` : ''}
              ${b.verifikasi && v && v.status_sc !== 'Upload nanti' ? `<button class="tombol-mini ok" data-v="${esc(v.id)}" data-s="Sesuai">Sesuai</button><button class="tombol-mini" data-v="${esc(v.id)}" data-s="Perlu revisi">Perlu revisi</button><button class="tombol-mini batal" data-v="${esc(v.id)}" data-s="Ditolak">Tolak</button>` : ''}
              ${b.verifikasi && v && c.perlu_hc === 'ya' ? `<button class="tombol-mini" data-hc="${esc(v.id)}" data-nilai="${v.hc ? '' : '1'}">${v.hc ? 'Batalkan HC' : 'HC diterima'}</button>` : ''}
              ${c.versi.length > 1 ? `<details class="riwayat-versi"><summary class="meta">${c.versi.length} versi</summary>${c.versi.map(x => `<div class="meta">v${esc(x.versi)} · ${esc(x.status_sc)}${x.nominal ? ' · ' + fRp(x.nominal) : ''} · ${esc(x.diunggah_pada.slice(0, 10))}${x.url ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">buka</a>` : ''}</div>`).join('')}</details>` : ''}</div>
          </div>`; }).join('')}</section>`; }).join('')}
        ${u.keputusan === 'LOLOS' ? `<section class="kartu pad data-kasus"><h2>Luaran</h2><p class="meta" style="margin:2px 0 8px">${esc(s.luaran || '—')}</p><dl>
          ${s.wajib_luaran === 'ya' ? `<dt>Status artikel</dt><dd>${esc(u.luaran_status || '—')}${u.luaran_jurnal ? ' · ' + esc(u.luaran_jurnal) : ''}${u.luaran_judul ? `<div class="meta">${esc(u.luaran_judul)}</div>` : ''}${u.luaran_url ? `<div><a href="${esc(u.luaran_url)}" target="_blank" rel="noopener">Bukti ↗</a></div>` : ''}</dd>` : ''}
          ${s.syarat_peserta ? `<dt>Peserta</dt><dd>${esc(u.peserta_total || '—')} orang${u.peserta_ln ? `, ${esc(u.peserta_ln)} luar negeri (${Math.round(u.peserta_ln / u.peserta_total * 100)}%)` : ''} <span class="pil ${d.peserta && d.peserta.ok ? 'hijau' : 'kuning'}">${esc(d.peserta ? d.peserta.teks : '')}</span></dd>` : ''}
          <dt>Pemeriksaan</dt><dd>${u.luaran_sah === 'ya' ? `<span class="pil hijau">Sah</span> <span class="meta">${esc(u.luaran_diperiksa_oleh)}</span>` : '<span class="pil abu">Belum diperiksa</span>'}</dd></dl>
          <div class="chip-baris">${b.kelola ? `<button class="tombol-mini" id="isi-luaran">${ikon('pena', 12)} Perbarui luaran</button>` : ''}${b.verifikasi && (u.luaran_status || u.peserta_total) && u.luaran_sah !== 'ya' ? `<button class="tombol-mini ok" id="luaran-sah">Luaran sah</button><button class="tombol-mini" id="luaran-tolak">Belum sah</button>` : ''}</div></section>` : ''}
      </div>
      <aside class="kolom-kanan">
        <section class="kartu pad kartu-aksi"><span class="meta">Aksi berikutnya</span><h2 style="font-size:18px">${esc(u.aksi || (selesai ? 'Selesai' : '—'))}</h2><div id="tombol-aksi" class="chip-baris"></div></section>
        <section class="kartu pad data-kasus"><h2>Data usulan</h2><dl>
          <dt>${esc(s.label_pengusul || 'Pengusul')}</dt><dd>${esc(u.pengusul_nama)}${u.pengusul_id ? `<div class="meta">${esc(u.pengusul_id)}</div>` : ''}${u.pengusul_email ? `<div class="meta">${esc(u.pengusul_email)}</div>` : ''}</dd>
          <dt>Periode</dt><dd>${u.tanggal_mulai ? esc(fTanggal(u.tanggal_mulai)) + ' – ' + esc(fTanggal(u.tanggal_selesai || u.tanggal_mulai)) : '—'}</dd>
          <dt>Diusulkan</dt><dd>${fRp(u.nominal_usulan)}</dd>
          <dt>Keputusan</dt><dd>${u.keputusan === 'LOLOS' ? `Lolos · <b>${fRp(u.nominal_acc)}</b>${u.bulan_acc ? ` (${esc(u.bulan_acc)} bulan)` : ''}` : u.keputusan === 'TOLAK' ? 'Ditolak' : '—'}${u.catatan_keputusan ? `<div class="meta">${esc(u.catatan_keputusan)}</div>` : ''}${u.alasan_override ? `<div class="meta">⚠ ${esc(u.alasan_override)}</div>` : ''}${u.diputuskan_oleh ? `<div class="meta">${esc(u.diputuskan_oleh)}</div>` : ''}</dd>
          <dt>SK Rektor</dt><dd>${d.sk ? `${esc(d.sk.judul)} · <b>${esc(d.sk.tahap)}</b>${d.sk.nomor ? ` · ${esc(d.sk.nomor)} (${esc(fTanggal(d.sk.tanggal))})` : ''}` : '—'}</dd>
          ${s.perlu_kontrak === 'ya' ? `<dt>Kontrak</dt><dd>${u.nomor_kontrak ? `${esc(u.nomor_kontrak)}<div class="meta">${esc(fTanggal(u.tanggal_kontrak))} s.d. ${esc(fTanggal(u.akhir_kontrak))}</div>` : '—'}</dd>` : ''}
          ${d.sisa ? `<dt>Sisa dana</dt><dd><b>${fRp(d.sisa)}</b>${u.kembali_tanggal ? ` · dikembalikan ${esc(fTanggal(u.kembali_tanggal))}` : ' · wajib dikembalikan'}</dd>` : ''}</dl>
          ${b.kelola ? `<div class="chip-baris"><button class="tombol-mini" id="ubah-usulan">${ikon('pena', 12)} Ubah data</button><button class="tombol-mini batal" id="batal-usulan">${u.status === 'DIBATALKAN' ? 'Pulihkan' : 'Batalkan'}</button></div>` : ''}</section>
        <section class="kartu pad"><h2>Catatan internal</h2><div class="daftar-catatan">${d.komentar.map(c => `<div class="catatan"><b>${esc(c.penulis)}</b> <span class="meta">${esc(c.waktu.slice(0, 16).replace('T', ' '))}</span><p>${esc(c.teks)}</p></div>`).join('') || '<p class="meta">Belum ada catatan.</p>'}</div>
          <form id="f-catatan" class="chip-baris" style="margin-top:8px"><input id="catatan-baru" class="isian" placeholder="Tulis catatan untuk tim DPI…" style="flex:1" aria-label="Catatan baru"><button class="tombol-mini" type="submit">Kirim</button></form></section>
        <section class="kartu pad"><h2>Linimasa</h2><ol class="linimasa-kasus">${d.log.map(l => `<li><b>${esc(LABEL_AKSI[l.aksi] || l.aksi)}</b>${l.ke ? ': ' + esc(l.ke) : ''}${l.catatan ? `<div class="meta">${esc(l.catatan)}</div>` : ''}<div class="meta">${esc(l.pelaku)} · ${esc(l.waktu.slice(0, 16).replace('T', ' '))}</div></li>`).join('')}</ol></section>
      </aside></div>`;

  // ---- tombol aksi berikutnya
  const ta = $('#tombol-aksi', w), tombol = (label, fn, utama = true) => { const x = document.createElement('button'); x.className = 'tombol ' + (utama ? 'utama' : 'hantu'); x.textContent = label; x.onclick = fn; ta.appendChild(x); };
  if (u.status === 'SELEKSI' && b.keputusan) tombol('Putuskan', () => keputusan(d, ulang));
  if (u.status === 'PENETAPAN' && !u.sk_id && b.keputusan) tombol('Ubah keputusan', () => keputusan(d, ulang), false);
  if (u.status === 'PENETAPAN' && b.kelola) tombol(u.sk_id ? 'Buka SK' : 'Masukkan ke SK', () => { if (!u.sk_id) sessionStorage.setItem('copm_sk_pilih', JSON.stringify([u.id])); location.hash = '#/hibah/sk'; });
  if (u.status === 'KONTRAK' && b.kelola && (!u.nomor_kontrak || !u.akhir_kontrak)) tombol('Isi kontrak', () => kontrak(d, ulang));
  if (u.nomor_kontrak && b.kelola && ['KONTRAK', 'TERMIN 1', 'PELAKSANAAN', 'LUARAN'].includes(u.status)) tombol('Ubah kontrak', () => kontrak(d, ulang), false);
  if (['TERMIN 1', 'TERMIN 2'].includes(u.status) && u.menunggu === 'DPI' && b.kelola) tombol('Ajukan ke keuangan', () => { location.hash = '#/hibah/cair'; });
  if (['TERMIN 1', 'TERMIN 2'].includes(u.status) && u.menunggu === 'Keuangan' && b.cair) tombol('Catat transfer', () => catatCair(termin.filter(t => t.status === 'Diajukan').map(t => t.id), ulang));
  if (u.status === 'GAGAL LUARAN' && b.kelola) tombol('Tandai termin 2 dikembalikan', () => { location.hash = '#/hibah/cair'; });
  if (u.status === 'PENGEMBALIAN' && b.kelola) tombol('Catat pengembalian', () => pengembalian(d, ulang));
  if (u.menunggu === 'Pengusul') tombol('Salin pengingat untuk pengusul', () => {
    const kurang = d.checklist.filter(c => c.fase === (u.fase === 'seleksi' ? 'usulan' : u.fase) && c.wajib === 'ya' && !c.versi.some(v => v.terbaru === 'ya' && v.status_sc === 'Sesuai')).map(c => '• ' + c.nama);
    navigator.clipboard.writeText(`Yth. ${u.pengusul_nama},\nmohon melengkapi ${s.nama || 'hibah'} (${kodeTampil(u.kode_tampil)}):\n${kurang.length ? kurang.join('\n') : '• ' + u.aksi}\nTerima kasih. — DPI IPB University`).then(() => toast('Pengingat tersalin.'));
  }, false);
  if (!ta.children.length) ta.innerHTML = '<span class="meta">Tidak ada aksi untuk aksesmu saat ini.</span>';

  // ---- dokumen
  $$('[data-tambah]', w).forEach(x => x.onclick = () => tambahDok(d, d.checklist.find(c => c.id === x.dataset.tambah), ulang));
  $$('[data-v]', w).forEach(x => x.onclick = async () => {
    let catatan = '';
    if (x.dataset.s !== 'Sesuai') { const v = await modal({ judul: x.dataset.s, isi: '<div class="isian-grup" data-kolom="catatan"><label for="m-cat">Catatan untuk pengusul</label><textarea id="m-cat" class="isian" rows="3"></textarea><span class="pesan-galat"></span></div>',
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => $('#m-cat', dl).value.trim() || (tampilkanGalat(dl, { catatan: 'Catatan wajib.' }), false) }] }); if (!v) return; catatan = v; }
    try { await api('verifikasiDokHibah', { id: x.dataset.v, status_sc: x.dataset.s, catatan }); ulang(); } catch (e) { toast(e.message, { galat: true }); }
  });
  $$('[data-hc]', w).forEach(x => x.onclick = async () => { try { await api('verifikasiDokHibah', { id: x.dataset.hc, hc: !!x.dataset.nilai }); ulang(); } catch (e) { toast(e.message, { galat: true }); } });
  const il = $('#isi-luaran', w); if (il) il.onclick = () => luaran(d, ulang);
  const ls = $('#luaran-sah', w); if (ls) ls.onclick = async () => { try { await api('simpanLuaran', { id: u.id, sah: true }); toast('Luaran sah.'); ulang(); } catch (e) { toast(e.message, { galat: true }); } };
  const lt = $('#luaran-tolak', w); if (lt) lt.onclick = async () => {
    const v = await modal({ judul: 'Luaran belum sah', isi: '<div class="isian-grup" data-kolom="catatan"><label for="m-c">Alasan</label><textarea id="m-c" class="isian" rows="2" placeholder="Mis. jurnal bukan Top 10% pada kategori subjek terkait"></textarea><span class="pesan-galat"></span></div>',
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => { try { return await api('simpanLuaran', { id: u.id, sah: false, catatan: $('#m-c', dl).value }); } catch (e) { tampilkanGalat(dl, e.kolom || {}, e.message); return false; } } }] });
    if (v) ulang();
  };
  const uu = $('#ubah-usulan', w); if (uu) uu.onclick = () => formUsulan(app, u, ulang);
  const bu = $('#batal-usulan', w); if (bu) bu.onclick = async () => {
    if (u.status === 'DIBATALKAN') { try { await api('batalkanUsulan', { id: u.id, pulihkan: true }); ulang(); } catch (e) { toast(e.message, { galat: true }); } return; }
    const v = await modal({ judul: 'Batalkan usulan?', isi: '<div class="isian-grup" data-kolom="alasan"><label for="m-al">Alasan</label><textarea id="m-al" class="isian" rows="2" placeholder="Mis. pengusul mengundurkan diri"></textarea><span class="pesan-galat"></span></div>',
      tombol: [{ label: 'Kembali', nilai: null, gaya: 'hantu' }, { label: 'Batalkan usulan', gaya: 'bahaya', periksa: async dl => { try { await api('batalkanUsulan', { id: u.id, alasan: $('#m-al', dl).value }); return true; } catch (e) { tampilkanGalat(dl, e.kolom || {}, e.message); return false; } } }] });
    if (v) ulang();
  };
  $('#f-catatan', w).addEventListener('submit', async e => { e.preventDefault(); try { await api('komentarUsulan', { id: u.id, teks: $('#catatan-baru', w).value }); ulang(); } catch (x) { toast(x.message, { galat: true }); } });
}

async function tambahDok(d, c, ulang) {
  const v = await modal({ judul: c.nama, isi: `<div class="form-agenda">
    <div class="isian-grup" data-kolom="berkas"><label for="m-berkas">Unggah berkas (masuk ke folder Hibah di Drive DPI)</label><input id="m-berkas" type="file" class="isian" accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.zip"><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="url"><label for="m-url">…atau tempel tautan Google Drive</label><input id="m-url" class="isian" placeholder="https://drive.google.com/file/d/…"><span class="pesan-galat"></span></div>
    ${c.perlu_nominal === 'ya' ? '<div class="isian-grup" data-kolom="nominal"><label for="m-nom">Nominal (Rp, angka saja)</label><input id="m-nom" class="isian" inputmode="numeric" placeholder="6250000"><span class="pesan-galat"></span></div>' : ''}
    ${c.perlu_hc === 'ya' ? '<label class="kecil" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="m-hc"> Hard copy sudah diterima di kantor</label>' : ''}
    <div class="isian-grup"><label for="m-cat2">Catatan (opsional)</label><input id="m-cat2" class="isian"></div>
    <p class="meta" style="margin:0">Paspor, rekening, dan NIK cukup ditandai "diterima": simpan berkasnya di folder terbatas, jangan diunggah ke sini.</p></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' },
      { label: 'Upload nanti', periksa: async dl => { try { await api('tambahDokHibah', { usulan_id: d.usulan.id, ck_id: c.id, nanti: true, catatan: $('#m-cat2', dl).value }); return true; } catch (e) { toast(e.message, { galat: true }); return false; } } },
      { label: 'Simpan', gaya: 'utama', periksa: async dl => {
        const f = $('#m-berkas', dl).files[0], nominal = ($('#m-nom', dl) || {}).value, hc = !!($('#m-hc', dl) || {}).checked, catatan = $('#m-cat2', dl).value;
        try {
          if (f) {
            if (c.perlu_nominal === 'ya' && !String(nominal || '').replace(/\D/g, '')) { tampilkanGalat(dl, { nominal: 'Isi nominal.' }); return false; }
            const tb = dl.querySelectorAll('.aksi .tombol'); tb[tb.length - 1].textContent = 'Mengunggah…';
            await unggahObjek({ tujuan: 'hibah', objek: d.usulan.id, ck_id: c.id, nominal, hc, catatan }, f); return true;
          }
          await api('tambahDokHibah', { usulan_id: d.usulan.id, ck_id: c.id, url: $('#m-url', dl).value, nominal, hc, catatan }); return true;
        } catch (e) { if (e instanceof GalatApi && e.kolom) tampilkanGalat(dl, e.kolom, e.message); else tampilkanGalat(dl, { berkas: e.message }, e.message); return false; } } }] });
  if (v) { toast('Dokumen ditambahkan.'); ulang(); }
}
async function keputusan(d, ulang) {
  const u = d.usulan, s = d.skema || {}, lump = s.hitung === 'lumpsum';
  const kirim = async (dl, terima) => api('putuskanUsulan', { id: u.id, keputusan: dl.querySelector('[name=kep]:checked').value, nominal_acc: $('#m-acc', dl).value, bulan_acc: ($('#m-bln', dl) || {}).value, nominal_lain: ($('#m-lain', dl) || {}).value, catatan: $('#m-ck', dl).value, terima_peringatan: terima });
  const v = await modal({ judul: 'Keputusan seleksi · ' + (s.nama || u.skema), isi: `<div class="form-agenda">
    <div class="chip-baris" role="radiogroup"><label class="chip"><input type="radio" name="kep" value="LOLOS" ${u.keputusan !== 'TOLAK' ? 'checked' : ''}> Lolos</label><label class="chip"><input type="radio" name="kep" value="TOLAK" ${u.keputusan === 'TOLAK' ? 'checked' : ''}> Tolak</label></div>
    <p class="meta" style="margin:0">Aturan ${esc(s.kode || '')}: ${lump ? `biaya hidup maks. ${fRp(s.plafon_bulanan)}/bulan${s.maks_bulan ? ', maks. ' + esc(s.maks_bulan) + ' bulan' : ''}, tidak melebihi lama kegiatan; transport/visa/asuransi masuk "komponen lain"${s.plafon_lain ? ' (maks. ' + fRp(s.plafon_lain) + ')' : ''}` : `plafon ${fRp(s.plafon)} per penerima (batas panduan)`}. Termin ${esc(String(s.termin || '100').replace(',', '/'))}%. Diusulkan: ${fRp(u.nominal_usulan)}.</p>
    <div class="grid-2"><div class="isian-grup" data-kolom="nominal_acc"><label for="m-acc">Nominal disetujui (Rp)</label><input id="m-acc" class="isian" inputmode="numeric" value="${esc(u.nominal_acc || u.nominal_usulan || '')}"><span class="pesan-galat"></span></div>
      ${lump ? `<div class="isian-grup" data-kolom="bulan_acc"><label for="m-bln">Jumlah bulan</label><input id="m-bln" class="isian" inputmode="numeric" value="${esc(u.bulan_acc || '')}"><span class="pesan-galat"></span></div>` : ''}</div>
    ${lump ? '<div class="isian-grup" data-kolom="nominal_lain"><label for="m-lain">Komponen lain di luar biaya bulanan (Rp)</label><input id="m-lain" class="isian" inputmode="numeric" placeholder="Transport PP + visa + asuransi"><span class="pesan-galat"></span></div>' : ''}
    <div class="isian-grup" data-kolom="catatan"><label for="m-ck">Catatan / alasan penolakan</label><textarea id="m-ck" class="isian" rows="2">${esc(u.catatan_keputusan || '')}</textarea><span class="pesan-galat"></span></div>
    <div id="m-peringatan"></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan keputusan', gaya: 'utama', periksa: async dl => {
      try {
        const terima = !!dl.dataset.terima;
        const r = await kirim(dl, terima);
        if (r.perlu_konfirmasi) { dl.dataset.terima = '1'; $('#m-peringatan', dl).innerHTML = `<div class="catatan-dok">⚠ ${r.peringatan.map(esc).join('<br>')}<br>Klik <b>Simpan keputusan</b> sekali lagi untuk tetap menyimpan.</div>`; return false; }
        return r;
      } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Keputusan disimpan.' + (v.peringatan && v.peringatan.length ? ' ' + v.peringatan.join(' ') : '')); ulang(); }
}
async function kontrak(d, ulang) {
  const u = d.usulan;
  const v = await modal({ judul: 'Kontrak / perjanjian', isi: `<div class="form-agenda">
    <div class="isian-grup" data-kolom="nomor_kontrak"><label for="m-no">Nomor kontrak</label><input id="m-no" class="isian" value="${esc(u.nomor_kontrak || '')}"><span class="pesan-galat"></span></div>
    <div class="grid-2"><div class="isian-grup" data-kolom="tanggal_kontrak"><label for="m-tk">Tanggal kontrak</label><input id="m-tk" type="date" class="isian" value="${esc(u.tanggal_kontrak || '')}" min="${esc((d.sk && d.sk.tanggal) || '')}"><span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="akhir_kontrak"><label for="m-ak">Akhir kontrak</label><input id="m-ak" type="date" class="isian" value="${esc(u.akhir_kontrak || '')}"><span class="pesan-galat"></span></div></div>
    <p class="meta" style="margin:0">Kontrak tidak berlaku surut${d.sk && d.sk.tanggal ? ` (paling awal ${esc(fTanggal(d.sk.tanggal))}, tanggal SK)` : ''}. Akhir kontrak dipakai untuk memeriksa luaran: bila lewat tanpa luaran, termin 2 dikembalikan ke LPDP. Unggah kontrak bertanda tangan di bagian SK &amp; kontrak.</p></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('simpanKontrak', { id: u.id, nomor_kontrak: $('#m-no', dl).value, tanggal_kontrak: $('#m-tk', dl).value, akhir_kontrak: $('#m-ak', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Kontrak disimpan.'); ulang(); }
}
async function luaran(d, ulang) {
  const u = d.usulan, s = d.skema || {};
  const v = await modal({ judul: 'Luaran', isi: `<div class="form-agenda"><p class="meta" style="margin:0">${esc(s.luaran || '')}</p>
    ${s.wajib_luaran === 'ya' ? `<div class="grid-2"><div class="isian-grup"><label for="m-st">Status artikel</label><select id="m-st" class="isian">${d.statusLuaran.map(x => `<option value="${esc(x)}" ${x === u.luaran_status ? 'selected' : ''}>${esc(x || '—')}</option>`).join('')}</select></div>
      <div class="isian-grup"><label for="m-jr">Jurnal</label><input id="m-jr" class="isian" value="${esc(u.luaran_jurnal || '')}" placeholder="Nama jurnal (Top 10% Scopus)"></div></div>
      <div class="isian-grup"><label for="m-jd">Judul artikel</label><input id="m-jd" class="isian" value="${esc(u.luaran_judul || '')}"></div>
      <div class="isian-grup" data-kolom="luaran_url"><label for="m-url">Tautan bukti (email under review, halaman jurnal, Drive)</label><input id="m-url" class="isian" value="${esc(u.luaran_url || '')}"><span class="pesan-galat"></span></div>` : ''}
    ${s.syarat_peserta ? `<div class="grid-2"><div class="isian-grup"><label for="m-pt">Jumlah peserta</label><input id="m-pt" class="isian" inputmode="numeric" value="${esc(u.peserta_total || '')}"></div><div class="isian-grup"><label for="m-pl">Peserta luar negeri</label><input id="m-pl" class="isian" inputmode="numeric" value="${esc(u.peserta_ln || '')}"></div></div>` : ''}
    <p class="meta" style="margin:0">Setelah disimpan, DPI memeriksa dan menandai luaran sah.</p></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('simpanLuaran', { id: u.id, luaran_status: ($('#m-st', dl) || {}).value || '', luaran_jurnal: ($('#m-jr', dl) || {}).value || '', luaran_judul: ($('#m-jd', dl) || {}).value || '', luaran_url: ($('#m-url', dl) || {}).value || '',
        peserta_total: ($('#m-pt', dl) || {}).value || u.peserta_total, peserta_ln: ($('#m-pl', dl) || {}).value || u.peserta_ln }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Luaran disimpan.'); ulang(); }
}
async function pengembalian(d, ulang) {
  const u = d.usulan;
  const v = await modal({ judul: 'Pengembalian sisa dana', isi: `<div class="form-agenda"><p class="meta" style="margin:0">Sisa dana menurut laporan realisasi: <b>${fRp(d.sisa)}</b>.</p>
    <div class="grid-2"><div class="isian-grup"><label for="m-n">Nominal dikembalikan (Rp)</label><input id="m-n" class="isian" inputmode="numeric" value="${esc(String(d.sisa || ''))}"></div>
      <div class="isian-grup" data-kolom="tanggal"><label for="m-t">Tanggal</label><input id="m-t" type="date" class="isian"><span class="pesan-galat"></span></div></div>
    <div class="isian-grup"><label for="m-c">Catatan</label><input id="m-c" class="isian" placeholder="Mis. bukti setor ke rekening IPB"></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      try { return await api('catatPengembalian', { id: u.id, nominal: $('#m-n', dl).value, tanggal: $('#m-t', dl).value, catatan: $('#m-c', dl).value }); }
      catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast('Pengembalian dicatat.'); ulang(); }
}
