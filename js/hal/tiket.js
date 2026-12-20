// Detail tiket: status + satu "langkah berikutnya", linimasa (Log + komentar), berkas, nomor, kelola admin (⋯),
// kartu "Kabari pemohon" (R7), "Salin per kotak" untuk E-Office, massal BULK (gabung → DiSign → pecah).
import { api, unggah, unduhZip, GalatApi } from '../api.js';
import * as cache from '../cache.js';
import { esc, ikon, $, $$, toast, modal, konfirmasi, salin, teksLabel, fTanggal, fTanggalWaktu, hariIni, pilStatus, pilPrioritas, tampilkanGalat } from '../ui.js';
import { pergi } from '../app.js';

const LABEL_AKSI = {
  buat_pengajuan: 'Diajukan', ubah_status: 'Status', ubah_substatus: 'Tahap', ambil_nomor: 'Nomor surat dipasang', lepas_nomor: 'Nomor dilepas', unggah_berkas: 'Berkas diunggah',
  tambah_tautan: 'Tautan ditambahkan', ubah_prioritas: 'Prioritas', ubah_batas_keperluan: 'Tenggat', isi_estimasi: 'Estimasi selesai', tandai_eoffice: 'Entri E-Office', mulai_kerjakan: 'Mulai dikerjakan',
  hapus_pengajuan: 'Dibatalkan', pulihkan_pengajuan: 'Dipulihkan', sunting_pengajuan: 'Disunting', ubah_sifat: 'Sifat', dibaca_pertama: 'Dibuka admin', unduh_berkas: 'Diunduh', ubah_catatan_admin: 'Catatan admin'
};
let timerKomentar = null;

export async function render(w, app, [tiket]) {
  clearInterval(timerKomentar);
  const lama = await cache.ambil('detail:' + tiket);
  if (lama) gambar(w, app, lama); else w.innerHTML = `<span class="kerangka" style="width:40%;height:34px"></span><span class="kerangka" style="width:100%;height:220px;border-radius:20px"></span>`;
  try {
    const d = await api('detailPengajuan', { tiket });
    await cache.simpan('detail:' + tiket, d);
    if (document.body.contains(w)) gambar(w, app, d);
  } catch (e) { if (!lama) w.innerHTML = `<div class="kartu pad"><h2>${esc(e.message)}</h2><p><a href="#/beranda">← Beranda</a></p></div>`; }
}

function gambar(w, app, d) {
  const p = d.pengajuan, izin = d.izin, surat = p.jenis === 'Surat';
  const berkasFinal = d.berkas.filter(b => /^Final|^E-meterai/.test(b.tahap));
  const linkFinal = berkasFinal[0] ? (berkasFinal[0].url || `https://drive.google.com/file/d/${berkasFinal[0].drive_id}/view`) : '';
  w.innerHTML = `
    <div class="atas"><a href="#/beranda" class="kecil">← Beranda</a><span class="meta" style="margin-left:auto">(${esc(p.tiket)})</span>${surat && p.nomor_surat ? `<button type="button" class="tombol hantu kecil-tombol" id="btn-salin-label" data-label="${esc(teksLabel(p))}" title="Salin label ${esc(teksLabel(p))}">${ikon('salin', 16)} Salin label</button>` : ''}
      ${izin.kelola ? `<button type="button" class="tombol ikon" id="btn-menu" aria-label="Menu kelola">${ikon('lain')}</button>` : ''}</div>
    <div style="display:flex;flex-direction:column;gap:10px">
      <div class="chip-baris" style="align-items:center">${pilStatus(p.status, p.substatus)} ${p.status !== 'Selesai' && p.status !== 'Dibatalkan' ? pilPrioritas(p.prioritas) : ''}${p.final_menyusul === 'ya' ? ' <span class="pil kuning">Berkas final menyusul</span>' : ''}
        <span class="meta">Pemohon: ${esc(p.pemohon)}${p.sumber === 'Sheet Keuangan' ? ' <span class="pil langit">dari sheet Kebutuhan Surat Keuangan</span>' : p.sumber && p.sumber !== 'COPM' ? ` (dicatat admin, sumber ${esc(p.sumber)})` : ''} · masuk ${fTanggalWaktu(p.dibuat_pada)}${p.antrean ? ` · antrean ke-${p.antrean}` : ''}</span></div>
      <h1>${esc(p.perihal)}</h1>
    </div>
    <div class="dua-kolom">
      <div class="lebar">
        <div id="langkah"></div>
        ${p.status === 'Selesai' && izin.kelola ? kartuKabari(p) : ''}
        ${p.status === 'Selesai' && !izin.kelola && linkFinal ? `<section class="kartu-gradien"><div class="isi"><h2>Hasil akhir</h2><a class="tombol utama" href="${esc(linkFinal)}" target="_blank" rel="noopener">${ikon('unduh')} Buka berkas final</a>${p.nomor_surat ? `<span class="meta">Nomor: ${esc(p.nomor_surat)}</span>` : ''}</div></section>` : ''}
        <section class="kartu pad" style="display:flex;flex-direction:column;gap:10px">${infoGrid(p)}</section>
        ${d.barisMassal.length ? tabelMassal(d, izin) : ''}
        <section class="kartu" style="overflow:hidden">
          <div class="kartu-kepala"><h2>Berkas</h2><span class="meta">(${d.berkas.length})</span>
            ${d.berkas.some(b => b.drive_id) ? '<button type="button" class="tombol hantu" id="btn-zip" style="margin-left:auto">' + ikon('unduh') + ' Unduh ZIP</button>' : ''}</div>
          ${d.berkas.map(b => `<a class="baris-berkas" href="#" data-berkas="${esc(b.id)}"><span class="ikon-berkas ${/^Final|E-meterai/.test(b.tahap) ? '' : 'hangat'}">${b.url ? 'URL' : (b.nama_file.split('.').pop() || 'FILE').slice(0, 4).toUpperCase()}</span>
            <span style="display:flex;flex-direction:column;min-width:0"><span class="potong" style="font-weight:500;font-size:14px">${esc(b.nama_file)}</span>
            <span class="meta">${esc(b.tahap)}${b.baris_massal ? ' · baris ' + esc(b.baris_massal) : ''} · v${esc(b.versi)} · ${esc(b.diunggah_oleh)} · ${fTanggalWaktu(b.diunggah_pada)}${b.tahap === 'Final' && d.barisMassal.length ? ' · salinan visual' : ''}${b.tahap === 'Final BULK' ? ' · bukti tanda tangan sah' : ''}</span></span></a>`).join('') || '<p class="redup" style="padding:4px 20px 16px;margin:0">Belum ada berkas.</p>'}
          ${izin.unggah && p.status !== 'Dibatalkan' ? `<div style="display:flex;flex-wrap:wrap;gap:8px;padding:14px 20px;border-top:1px solid var(--garis-lembut)">
            <label class="sr" for="tahap">Tahap berkas</label><select id="tahap" class="isian" style="width:auto;min-height:40px;font-size:13px">${(izin.kelola ? ['Draft', 'Lampiran', 'Siap TTD', 'Berkotak TTD', 'Final', 'E-meterai', 'Referensi'] : ['Draft', 'Lampiran', 'Referensi']).map(t => `<option>${t}</option>`).join('')}</select>
            <button type="button" class="tombol" id="btn-unggah">${ikon('unggah')} Unggah berkas</button><button type="button" class="tombol hantu" id="btn-tautan">${ikon('tautan')} Tambah tautan</button>
            <input type="file" id="f-unggah" multiple hidden></div>` : ''}
        </section>
        <section class="kartu pad" style="display:flex;flex-direction:column;gap:14px">
          <h2>Linimasa &amp; komentar</h2>
          <ol class="linimasa" id="linimasa">${linimasa(d)}</ol>
          ${p.status !== 'Dibatalkan' ? `<form id="f-komentar" style="display:flex;gap:8px;align-items:flex-end" data-kolom="teks"><label class="sr" for="komentar">Komentar</label>
            <textarea id="komentar" class="isian" rows="1" style="min-height:46px;border-radius:24px" placeholder="Tulis komentar… (Enter kirim, Shift+Enter baris baru)"></textarea>
            <button class="tombol utama" type="submit">Kirim</button></form>` : ''}
        </section>
      </div>
      <aside class="samping">${surat && izin.kelola ? panelSalin(p) : ''}${izin.kelola ? panelNomor(p) : ''}</aside>
    </div>`;
  langkahBerikut(w, app, d);
  pasang(w, app, d, linkFinal);
}

function infoGrid(p) {
  const baris = [];
  const t = (l, v) => v ? baris.push(`<div style="display:grid;grid-template-columns:150px 1fr;gap:12px"><span class="meta" style="padding-top:2px">${l}</span><span style="white-space:pre-wrap;min-width:0;overflow-wrap:anywhere">${v}</span></div>`) : 0;
  if (p.jenis === 'Surat') {
    t('Jalur', { buat_dari_nol: 'Surat baru', draft_saya: 'Draft jadi (Docs)', siap_disign: 'Draft jadi (PDF)', ttd_basah: 'Sudah TTD basah (data lama)' }[p.tipe] || esc(p.tipe));
    t('Jenis · Sifat', esc(p.kategori) + ' · ' + esc(p.sifat || 'Biasa'));
    t('Nomor surat', esc(p.nomor_surat)); t('Tujuan', esc(p.tujuan) || '<span class="redup">— (admin melengkapi)</span>'); t('Penandatangan', esc(p.penandatangan));
    t('Ringkasan', esc(p.ringkasan));
    if (p.acara) t('Acara', `${fTanggal(p.kegiatan_tanggal)} · ${esc(p.kegiatan_waktu_mulai)} · ${esc(p.kegiatan_lokasi)}`);
    const tanda = [p.perlu_eoffice && (p.dientri_eoffice ? 'E-Office ✓ sudah dientri' : 'Perlu entri E-Office'), p.emeterai && 'Perlu e-Meterai'].filter(Boolean);
    if (tanda.length) t('Kebutuhan', tanda.map(x => `<span class="pil biru">${x}</span>`).join(' '));
  } else {
    t('Format', esc(p.format_ukuran)); t('Penempatan', esc(p.penempatan)); t('Isi desain', esc(p.substansi)); t('Teks wajib (lama)', esc(p.teks_wajib));
    t('Gaya · bahasa', [p.gaya, p.bahasa_desain].filter(Boolean).map(esc).join(' · ')); t('Varian · durasi', [p.jumlah_varian, p.durasi_video].filter(Boolean).map(esc).join(' · '));
  }
  if (p.agenda_id) t('Kegiatan', `<a href="#/kegiatan/${encodeURIComponent(p.agenda_id)}"><span class="kd w-magenta">[AGN]</span> Buka kegiatan, dana &amp; keperluan</a>`);
  t('Tenggat', p.batas_keperluan ? fTanggal(p.batas_keperluan, true) : '');
  t('Estimasi selesai', p.estimasi_selesai ? fTanggal(p.estimasi_selesai) : '');
  // v3.4.1: isian asli dari sheet Kebutuhan Surat Keuangan
  if (p.jenis_sheet) t('Jenis (sheet)', esc(p.jenis_sheet));
  if (p.waktu_sheet) t('Waktu (sheet)', esc(p.waktu_sheet));
  if (p.tautan_sheet) t('Link Drive (sheet)', p.tautan_sheet.split('\n').map(u => /^https:\/\//i.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.length > 60 ? u.slice(0, 58) + '…' : u)}</a>` : esc(u)).join('<br>'));
  ['link_draft', 'link_referensi', 'link_bahan_mentah'].forEach(k => { if (p[k]) t({ link_draft: 'Tautan draf', link_referensi: 'Referensi', link_bahan_mentah: 'Bahan mentah' }[k], `<a href="${esc(p[k])}" target="_blank" rel="noopener">${esc(p[k])}</a>`); });
  t('Catatan pemohon', esc(p.catatan_pemohon)); t('Catatan admin', esc(p.catatan_admin));
  return baris.join('');
}

function linimasa(d) {
  const ev = [
    ...d.log.filter(l => !['unduh_berkas', 'komentar', 'minta_revisi'].includes(l.aksi)).map(l => ({ w: l.waktu, html: `<b style="font-weight:500">${esc(LABEL_AKSI[l.aksi] || l.aksi)}</b>${l.ke ? ' → ' + esc(l.ke) : ''}<span class="meta"> · ${esc(l.pelaku)} · ${fTanggalWaktu(l.waktu)}</span>${l.catatan && l.aksi !== 'buat_pengajuan' ? `<div class="meta">${esc(l.catatan)}</div>` : ''}`, k: l.aksi === 'ubah_status' && l.ke === 'Selesai' ? 's' : '' })),
    ...d.komentar.map(k => ({ w: k.waktu, html: `<div style="flex:1;min-width:0"><span class="meta">${esc(k.penulis)}${k.jenis === 'minta_revisi' ? ' · <b>minta revisi</b>' : ''} · ${fTanggalWaktu(k.waktu)}</span><div class="komentar ${k.peran === 'admin' ? 'admin' : ''}">${esc(k.teks)}</div></div>`, k: 'k', id: k.id }))
  ].sort((a, b) => String(a.w).localeCompare(String(b.w)));
  return ev.map(e => `<li ${e.id ? `data-k="${esc(e.id)}"` : ''}><span class="ttk ${e.k}"></span><div style="flex:1;min-width:0">${e.html}</div></li>`).join('');
}

function tabelMassal(d, izin) {
  return `<section class="kartu" style="overflow:hidden"><div class="kartu-kepala"><h2>Pengajuan massal</h2><span class="meta">(${d.barisMassal.filter(b => b.status_baris === 'Selesai').length}/${d.barisMassal.length} selesai)</span>
    ${izin.kelola && d.barisMassal.some(b => b.hal_awal) ? '<button type="button" class="tombol utama" id="btn-bulk" style="margin-left:auto">' + ikon('unggah') + ' Unggah PDF BULK bertanda tangan</button><input type="file" id="f-bulk" accept="application/pdf" hidden>' : ''}</div>
    <div class="gulir-x"><table class="tabel"><thead><tr><th>#</th><th>Tujuan</th><th>Berkas asal</th><th>Halaman</th><th>Nomor</th><th>Status</th></tr></thead><tbody>
    ${d.barisMassal.map(b => `<tr style="cursor:default"><td>${esc(b.urutan)}</td><td>${esc(b.tujuan) || '—'}</td><td class="potong" style="max-width:200px">${esc(b.nama_berkas_asal) || '—'}</td><td>${b.hal_awal ? esc(b.hal_awal) + '–' + esc(b.hal_akhir) : '—'}</td><td style="white-space:nowrap">${esc(b.nomor_surat) || (izin.kelola ? `<button type="button" class="chip" data-nomor-baris="${esc(b.urutan)}">Pasang</button>` : '—')}</td><td>${pilStatus(b.status_baris === 'Selesai' ? 'Selesai' : 'Antre').replace('Antre', esc(b.status_baris || 'Menunggu'))}</td></tr>`).join('')}
    </tbody></table></div></section>`;
}

function kartuKabari(p) {
  return `<section class="kartu-gradien" id="kabari"><div class="isi">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline"><h2 style="font-size:17px">Kabari pemohon</h2><span class="meta">(WhatsApp · tanpa email)</span></div>
    <p class="komentar" id="teks-kabari" style="margin:0;background:linear-gradient(180deg,var(--isian-b),var(--pil-abu-a))"></p>
    <div class="chip-baris"><button type="button" class="tombol" id="btn-salin-kabari">${ikon('salin')} Salin teks</button>
      ${p.wa_pemohon ? `<a class="tombol utama" id="btn-wa" target="_blank" rel="noopener">${ikon('wa')} Buka WA ${esc(p.pemohon.split(' ')[0])}</a>` : `<button type="button" class="tombol" disabled title="WA kosong">${ikon('wa')} WA belum diisi</button><span class="meta" style="align-self:center">Minta ${esc(p.pemohon.split(' ')[0])} mengisi WA di Lainnya → Akun.</span>`}</div></div></section>`;
}

function panelSalin(p) {
  const [urut, satker, klas, tahun] = String(p.nomor_surat || '').split('/');
  const m = [['Nomor urut', urut], ['Satker', satker], ['Klasifikasi', klas], ['Tahun', tahun], ['Nomor lengkap', p.nomor_surat], ['Perihal', p.perihal], ['Tujuan', p.tujuan], ['Tanggal surat', p.tanggal_surat ? fTanggal(p.tanggal_surat, true).split(', ')[1] : ''], ['Sifat', p.sifat || 'Biasa'], ['Jenis', p.kategori]];
  return `<section class="kartu pad kartu-langit" style="display:flex;flex-direction:column;gap:2px"><h2>Salin per kotak</h2><p class="meta" style="margin:0 0 6px">Untuk entri E-Office: satu klik per isian.</p>
    ${m.map(([l, v]) => `<button type="button" class="medan" data-salin="${esc(v || '')}" ${v ? '' : 'disabled'}><span><span class="meta">${l}</span><span class="potong" style="font-weight:500">${esc(v) || '—'}</span></span><span class="pil biru">Salin</span></button>`).join('')}
    ${p.perlu_eoffice ? `<label style="display:flex;gap:10px;align-items:center;padding-top:10px;font-size:14px;cursor:pointer"><input type="checkbox" id="c-eoffice" ${p.dientri_eoffice ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--utama-a)">Sudah dientri di E-Office</label>` : ''}</section>`;
}
function panelNomor(p) {
  if (p.jenis !== 'Surat' || p.massal) return '';
  return `<section class="kartu pad" style="display:flex;flex-direction:column;gap:10px"><h2>Nomor surat</h2>
    ${p.nomor_surat ? `<div style="display:flex;align-items:center;gap:8px"><b style="font-variant-numeric:tabular-nums">${esc(p.nomor_surat)}</b><button type="button" class="tombol ikon hantu" data-salin="${esc(p.nomor_surat)}" aria-label="Salin nomor">${ikon('salin')}</button></div>
      <button type="button" class="tombol hantu" id="btn-lepas" style="align-self:flex-start">Lepas nomor</button>` : '<p class="redup kecil" style="margin:0">Belum bernomor.</p>'}
    <button type="button" class="tombol" id="btn-nomor">${ikon('nomor')} ${p.nomor_surat ? 'Ganti nomor' : 'Pasang nomor'}</button></section>`;
}

function langkahBerikut(w, app, d) {
  const p = d.pengajuan, izin = d.izin, el = $('#langkah', w);
  let html = '';
  if (izin.kelola && p.status !== 'Dibatalkan') {
    if (['Baru', 'Antre'].includes(p.status)) html = `<button class="tombol utama besar" data-aksi="kerjakan">${ikon('pena')} Kerjakan sekarang</button><span class="meta">Membuka ${p.jenis === 'Desain' ? 'Canva' : 'Google Docs'}, menyalin data, status → Diproses</span>`;
    else if (p.status === 'Diproses' && p.jenis === 'Surat' && !p.nomor_surat && !p.massal) html = `<button class="tombol utama besar" data-aksi="nomor">${ikon('nomor')} Pasang nomor</button><button class="tombol" data-aksi="final">${ikon('unggah')} Unggah Final</button>`;
    else if (p.status === 'Diproses') html = `<button class="tombol utama besar" data-aksi="final">${ikon('unggah')} Unggah Final</button><button class="tombol" data-aksi="tahap">Ubah tahap</button><span class="meta">Final → otomatis Selesai</span>`;
    else if (p.status === 'Selesai' && p.perlu_eoffice && !p.dientri_eoffice) html = `<button class="tombol utama besar" data-aksi="eoffice">${ikon('cek')} Tandai sudah entri E-Office</button>`;
  } else if (izin.revisi) html = `<button class="tombol" data-aksi="revisi">Minta revisi</button>`;
  if (izin.sunting && !izin.kelola) html += `<button class="tombol" data-aksi="sunting">Sunting</button>`;
  if (izin.hapus && !izin.kelola) html += `<button class="tombol bahaya" data-aksi="batal">Batalkan</button>`;
  if (izin.pulihkan) html = `<button class="tombol utama" data-aksi="pulihkan">Pulihkan</button><span class="meta">Alasan batal: ${esc(p.alasan_hapus)}</span>`;
  el.innerHTML = html ? `<div class="chip-baris" style="align-items:center">${html}</div>` : '';
}

function pasang(w, app, d, linkFinal) {
  const p = d.pengajuan, tiket = p.tiket;
  const muatUlang = async aksi => { const nd = await aksi; if (nd && nd.pengajuan) { await cache.simpan('detail:' + tiket, nd); gambar(w, app, nd); } else { const x = await api('detailPengajuan', { tiket, tanpaBaca: true }); gambar(w, app, x); } };
  const jalan = async (fn, okPesan) => { try { await muatUlang(fn()); if (okPesan) toast(okPesan); } catch (e) { toast(e.message, { galat: true }); } };

  // salin per kotak & nomor
  $$('[data-salin]', w).forEach(b => b.addEventListener('click', () => { salin(b.dataset.salin, 'Tersalin: ' + b.dataset.salin.slice(0, 40), b); const pl = b.querySelector('.pil'); if (pl) { pl.className = 'pil hijau angka-pop'; pl.textContent = '✓ Tersalin'; } }));
  const sl = $('#btn-salin-label', w); if (sl) sl.onclick = () => salin(sl.dataset.label, 'Label tersalin', sl);
  const ce = $('#c-eoffice', w); if (ce) ce.addEventListener('change', () => jalan(() => api('tandaiEoffice', { tiket, nilai: ce.checked }), ce.checked ? 'Ditandai sudah entri E-Office' : 'Tanda dihapus'));

  // kartu Kabari (template dari Pengaturan)
  const tk = $('#teks-kabari', w);
  if (tk) {
    const tpl = (app.ref && app.ref.pengaturan.template_wa_selesai) || 'Halo {nama}, pengajuan "{perihal}" ({tiket}) sudah selesai.\nBerkas final: {link}\n{nomor}\nTerima kasih.';
    const teks = tpl.replace(/\\n/g, '\n').replace('{nama}', p.pemohon.split(' ')[0]).replace('{perihal}', p.perihal).replace('{tiket}', p.tiket).replace('{link}', linkFinal || '(belum ada)').replace('{nomor}', p.nomor_surat ? 'Nomor: ' + p.nomor_surat : '').replace(/\n{2,}/g, '\n');
    tk.textContent = teks;
    $('#btn-salin-kabari', w).onclick = e => salin(teks, 'Pesan tersalin', e.currentTarget);
    const wa = $('#btn-wa', w); if (wa) wa.href = 'https://wa.me/' + p.wa_pemohon + '?text=' + encodeURIComponent(teks);
  }

  // langkah berikutnya
  $$('#langkah [data-aksi]', w).forEach(b => b.addEventListener('click', async () => {
    const a = b.dataset.aksi;
    if (a === 'kerjakan') {
      const url = p.jenis === 'Desain' ? (app.ref.pengaturan.kerja_desain_url || 'https://www.canva.com/') : (app.ref.pengaturan.kerja_surat_url || 'https://docs.new');
      const ringkas = [p.perihal, p.tujuan && 'Yth. ' + p.tujuan, p.ringkasan || p.substansi, p.acara && `Acara: ${fTanggal(p.kegiatan_tanggal, true)}, ${p.kegiatan_waktu_mulai}, ${p.kegiatan_lokasi}`].filter(Boolean).join('\n');
      salin(ringkas, 'Data tiket tersalin — tempel di dokumen');
      window.open(p.link_draft || url, '_blank', 'noopener');
      return jalan(() => api('mulaiKerjakan', { tiket }));
    }
    if (a === 'nomor') return dialogNomor(w, app, p, jalan);
    if (a === 'final') { const s = $('#tahap', w); if (s) { s.value = 'Final'; $('#f-unggah', w).click(); } return; }
    if (a === 'tahap') return dialogTahap(p, jalan);
    if (a === 'eoffice') return jalan(() => api('tandaiEoffice', { tiket, nilai: true }), 'Ditandai sudah entri E-Office');
    if (a === 'revisi') {
      const teks = await modal({ judul: 'Minta revisi', isi: '<div class="isian-grup" data-kolom="teks"><label for="m-teks">Apa yang perlu diubah?</label><textarea id="m-teks" class="isian" rows="4"></textarea><span class="pesan-galat"></span></div>',
        tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Kirim permintaan', gaya: 'utama', periksa: dl => { const v = $('#m-teks', dl).value.trim(); if (!v) { tampilkanGalat(dl, { teks: 'Tuliskan apa yang perlu diubah.' }); return false; } return v; } }] });
      if (teks) jalan(() => api('mintaRevisi', { tiket, teks }), 'Permintaan revisi terkirim');
      return;
    }
    if (a === 'batal' || a === 'hapus') {
      const alasan = await modal({ judul: 'Batalkan pengajuan?', isi: '<p style="margin:0 0 10px" class="redup">Tiket dipindah ke arsip pembatalan. Admin bisa memulihkannya.</p><div class="isian-grup" data-kolom="alasan"><label for="m-alasan">Alasan</label><input id="m-alasan" class="isian"><span class="pesan-galat"></span></div>',
        tombol: [{ label: 'Tidak', nilai: null, gaya: 'hantu' }, { label: 'Ya, batalkan', gaya: 'bahaya', periksa: dl => { const v = $('#m-alasan', dl).value.trim(); if (!v) { tampilkanGalat(dl, { alasan: 'Alasan wajib diisi.' }); return false; } return v; } }] });
      if (alasan) { try { await api('hapusPengajuan', { tiket, alasan }); toast('Pengajuan dibatalkan'); pergi('beranda'); } catch (e) { toast(e.message, { galat: true }); } }
      return;
    }
    if (a === 'pulihkan') return jalan(() => api('pulihkanPengajuan', { tiket }), 'Dipulihkan');
    if (a === 'sunting') return dialogSunting(p, jalan);
  }));

  // menu admin ⋯
  const bm = $('#btn-menu', w);
  if (bm) bm.addEventListener('click', async () => {
    const pilih = await modal({ judul: 'Kelola ' + tiket, isi: `<div style="display:flex;flex-direction:column;gap:8px">${[['tahap', 'Ubah status / tahap'], ['tenggat', 'Ubah tenggat & prioritas'], ['estimasi', 'Isi estimasi selesai'], ['sifat', 'Ubah sifat surat'], ['catatan', 'Catatan admin'], ['sunting', 'Sunting isi pengajuan'], ['hapus', 'Batalkan / pindah ke arsip pembatalan']].filter(([k]) => p.jenis === 'Surat' || k !== 'sifat').map(([k, l]) => `<button type="button" class="tombol ${k === 'hapus' ? 'bahaya' : ''}" style="justify-content:flex-start" data-m="${k}">${l}</button>`).join('')}</div>`,
      tombol: [{ label: 'Tutup', nilai: null, gaya: 'hantu' }], saatBuka: (dl, tutup) => $$('[data-m]', dl).forEach(x => x.onclick = () => tutup(x.dataset.m)) });
    if (pilih) menuAdmin(pilih);
  });
  async function menuAdmin(k) {
    if (k === 'tahap') return dialogTahap(p, jalan);
    if (k === 'sunting') return dialogSunting(p, jalan);
    if (k === 'hapus') return (async () => { const alasan = await modal({ judul: 'Batalkan pengajuan?', isi: '<div class="isian-grup" data-kolom="alasan"><label for="m-alasan">Alasan</label><input id="m-alasan" class="isian"><span class="pesan-galat"></span></div>', tombol: [{ label: 'Tidak', nilai: null, gaya: 'hantu' }, { label: 'Ya, batalkan', gaya: 'bahaya', periksa: dl => $('#m-alasan', dl).value.trim() || (tampilkanGalat(dl, { alasan: 'Alasan wajib diisi.' }), false) }] }); if (alasan) jalan(() => api('hapusPengajuan', { tiket, alasan }), 'Dibatalkan'); })();
    const isi = {
      tenggat: `<div class="isian-grup" data-kolom="batas_keperluan"><label for="m1">Dibutuhkan paling lambat</label><input id="m1" type="date" class="isian" value="${esc(p.batas_keperluan)}"><span class="pesan-galat"></span></div><div class="isian-grup" data-kolom="alasan" style="margin-top:10px"><label for="m2">Alasan perubahan</label><input id="m2" class="isian"><span class="pesan-galat"></span></div>`,
      estimasi: `<div class="isian-grup"><label for="m1">Estimasi selesai</label><input id="m1" type="date" class="isian" value="${esc(p.estimasi_selesai)}"></div>`,
      sifat: `<div class="chip-baris">${['Biasa', 'Segera', 'Penting', 'Rahasia'].map(s => `<label class="chip" style="display:inline-flex;align-items:center;gap:6px"><input type="radio" name="sifat" value="${s}" ${p.sifat === s ? 'checked' : ''}>${s}</label>`).join('')}</div>`,
      catatan: `<div class="isian-grup"><label for="m1">Catatan admin (terlihat pemohon)</label><textarea id="m1" class="isian" rows="4">${esc(p.catatan_admin)}</textarea></div>`
    }[k];
    const v = await modal({ judul: { tenggat: 'Ubah tenggat', estimasi: 'Estimasi selesai', sifat: 'Sifat surat', catatan: 'Catatan admin' }[k], isi, tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => ({ m1: $('#m1', dl) && $('#m1', dl).value, m2: $('#m2', dl) && $('#m2', dl).value, sifat: (dl.querySelector('[name=sifat]:checked') || {}).value }) }] });
    if (!v) return;
    if (k === 'tenggat') jalan(() => api('ubahPrioritas', { tiket, batas_keperluan: v.m1, alasan: v.m2 }), 'Tenggat diperbarui');
    if (k === 'estimasi') jalan(() => api('isiEstimasi', { tiket, estimasi_selesai: v.m1 }), 'Estimasi disimpan');
    if (k === 'sifat') jalan(() => api('ubahSifat', { tiket, sifat: v.sifat }), 'Sifat diperbarui');
    if (k === 'catatan') { if (p.status === 'Dibatalkan') return toast('Pulihkan dulu sebelum mengubah catatan.', { galat: true }); jalan(() => api('ubahStatus', { tiket, status: p.status, substatus: p.substatus || 'Disusun', catatan_admin: v.m1 }), 'Catatan disimpan'); }
  }

  // nomor (panel samping)
  const bn = $('#btn-nomor', w); if (bn) bn.onclick = () => dialogNomor(w, app, p, jalan);
  const bl = $('#btn-lepas', w); if (bl) bl.onclick = async () => { if (await konfirmasi('Lepas nomor?', 'Nomor dikembalikan ke bank nomor dan bisa dipakai tiket lain.', 'Lepas nomor')) jalan(() => api('lepasNomor', { tiket }), 'Nomor dilepas'); };
  $$('[data-nomor-baris]', w).forEach(b => b.onclick = () => dialogNomor(w, app, p, jalan, b.dataset.nomorBaris));

  // berkas
  $$('[data-berkas]', w).forEach(a => a.addEventListener('click', async e => { e.preventDefault(); try { const r = await api('unduhBerkas', { berkas_id: a.dataset.berkas, lihat: true }); window.open(r.url_lihat, '_blank', 'noopener'); } catch (x) { toast(x.message, { galat: true }); } }));
  const bz = $('#btn-zip', w); if (bz) bz.onclick = async () => { bz.setAttribute('aria-busy', 'true'); try { const r = await unduhZip(tiket); location.href = r.url_unduh; } catch (e) { toast(e.message, { galat: true }); } bz.removeAttribute('aria-busy'); };
  const bu = $('#btn-unggah', w), fu = $('#f-unggah', w);
  if (bu) {
    bu.onclick = () => fu.click();
    fu.onchange = async () => {
      const daftar = [...fu.files]; fu.value = '';
      const tahap = $('#tahap', w).value;
      for (let i = 0; i < daftar.length; i++) {
        bu.setAttribute('aria-busy', 'true'); bu.textContent = `Mengunggah ${i + 1}/${daftar.length}…`;
        try { await unggah(tiket, daftar[i], tahap, { urutan: i }); } catch (e) { toast(daftar[i].name + ': ' + e.message, { galat: true }); }
      }
      toast(tahap === 'Final' ? 'Final terunggah → tiket Selesai' : 'Berkas terunggah');
      muatUlang(null);
    };
    $('#btn-tautan', w).onclick = async () => {
      const v = await modal({ judul: 'Tambah tautan', isi: `<div class="isian-grup" data-kolom="url"><label for="m-url">Tautan (Canva, Figma, Docs, Drive…)</label><input id="m-url" class="isian" type="url" placeholder="https://"><span class="pesan-galat"></span></div><div class="isian-grup" style="margin-top:10px"><label for="m-judul">Judul (opsional)</label><input id="m-judul" class="isian"></div>`,
        tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => { const u = $('#m-url', dl).value.trim(); if (!/^https:\/\//.test(u)) { tampilkanGalat(dl, { url: 'Tempel tautan lengkap yang diawali https://' }); return false; } return { url: u, judul: $('#m-judul', dl).value } } }] });
      if (v) jalan(() => api('tambahTautan', { tiket, tahap: $('#tahap', w).value, ...v }), $('#tahap', w).value === 'Final' ? 'Tautan Final → Selesai' : 'Tautan ditambahkan');
    };
  }

  // BULK: unggah PDF gabungan bertanda tangan → simpan utuh → pecah per rentang → unggah potongan Final per baris
  const bb = $('#btn-bulk', w), fb = $('#f-bulk', w);
  if (bb) {
    bb.onclick = () => fb.click();
    fb.onchange = async () => {
      const f = fb.files[0]; fb.value = ''; if (!f) return;
      const rentang = d.barisMassal.map(b => ({ awal: Number(b.hal_awal), akhir: Number(b.hal_akhir), urutan: b.urutan }));
      try {
        bb.setAttribute('aria-busy', 'true'); bb.textContent = 'Memeriksa halaman…';
        const { pecah } = await import('../pdf.js');
        const { hasil, peringatan } = await pecah(f, rentang);
        if (peringatan.length && !(await konfirmasi('Periksa urutan', `Halaman awal baris ${peringatan.join(', ')} tidak memuat baris "Nomor :". Mungkin urutan berubah. Tetap lanjut?`, 'Tetap lanjut'))) throw new Error('Dibatalkan.');
        bb.textContent = 'Menyimpan berkas BULK…';
        await unggah(tiket, f, 'Final BULK');
        for (let i = 0; i < hasil.length; i++) {
          bb.textContent = `Memecah & mengunggah ${i + 1}/${hasil.length}…`;
          await unggah(tiket, new File([hasil[i]], `potongan-${rentang[i].urutan}.pdf`, { type: 'application/pdf' }), 'Final', { baris_massal: rentang[i].urutan });
        }
        toast(`${hasil.length} surat dipecah & disimpan. Bukti tanda tangan sah = berkas BULK.`, { lama: 6000 });
        muatUlang(null);
      } catch (e) { toast(e.message, { galat: true }); bb.removeAttribute('aria-busy'); bb.textContent = 'Unggah PDF BULK bertanda tangan'; }
    };
  }

  // komentar: Enter kirim, optimis
  const fk = $('#f-komentar', w);
  if (fk) {
    const ta = $('#komentar', fk);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fk.requestSubmit(); } });
    fk.addEventListener('submit', async e => {
      e.preventDefault();
      const teks = ta.value.trim(); if (!teks) return;
      const li = document.createElement('li'); li.className = 'muncul'; li.style.opacity = '.6';
      li.innerHTML = `<span class="ttk k"></span><div style="flex:1"><span class="meta">${esc(app.nama)} · mengirim…</span><div class="komentar ${app.admin ? 'admin' : ''}">${esc(teks)}</div></div>`;
      $('#linimasa', w).appendChild(li); ta.value = '';
      try { const r = await api('tambahKomentar', { tiket, teks }); li.style.opacity = ''; li.dataset.k = r.komentar.id; li.querySelector('.meta').textContent = app.nama + ' · baru saja'; }
      catch (x) { li.remove(); ta.value = teks; toast('Gagal mengirim, dikembalikan. ' + x.message, { galat: true }); }
    });
  }
  // komentar baru (ringan) tiap 20 dtk saat tab terlihat
  let sejak = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19);
  timerKomentar = setInterval(async () => {
    if (document.hidden || !document.body.contains(w)) return;
    try {
      const r = await api('komentarBaru', { tiket, sejak });
      sejak = r.waktu.slice(0, 19);
      r.komentar.filter(k => !$(`[data-k="${CSS.escape(k.id)}"]`, w)).forEach(k => {
        const li = document.createElement('li'); li.className = 'muncul'; li.dataset.k = k.id;
        li.innerHTML = `<span class="ttk k"></span><div style="flex:1"><span class="meta">${esc(k.penulis)} · ${fTanggalWaktu(k.waktu)}</span><div class="komentar ${k.peran === 'admin' ? 'admin' : ''}">${esc(k.teks)}</div></div>`;
        $('#linimasa', w).appendChild(li);
      });
      if (r.status !== p.status) muatUlang(null);
    } catch (e) {}
  }, 20000);
}

async function dialogTahap(p, jalan) {
  const pil = [['Antre', ''], ['Diproses', 'Disusun'], ['Diproses', 'Menunggu paraf & TTD'], ['Diproses', 'Proses e-meterai'], ['Diproses', 'Revisi'], ['Selesai', '']];
  const v = await modal({ judul: 'Status / tahap', isi: `<div style="display:flex;flex-direction:column;gap:8px">${pil.map(([s, sub], i) => `<label class="chip" style="display:flex;align-items:center;gap:8px;min-height:44px"><input type="radio" name="st" value="${i}" ${p.status === s && (p.substatus || '') === sub ? 'checked' : ''}>${s}${sub ? ' · ' + sub : ''}</label>`).join('')}</div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: dl => { const x = dl.querySelector('[name=st]:checked'); return x ? pil[Number(x.value)] : false; } }] });
  if (v) jalan(() => api('ubahStatus', { tiket: p.tiket, status: v[0], substatus: v[1] }), 'Status diperbarui');
}
async function dialogSunting(p, jalan) {
  const v = await modal({ judul: 'Sunting pengajuan', isi: `<div style="display:flex;flex-direction:column;gap:10px">
    <div class="isian-grup" data-kolom="perihal"><label for="s1">${p.jenis === 'Surat' ? 'Perihal' : 'Judul'}</label><input id="s1" class="isian" value="${esc(p.perihal)}"><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="${p.jenis === 'Surat' ? 'ringkasan' : 'substansi'}"><label for="s2">${p.jenis === 'Surat' ? 'Ringkasan' : 'Isi desain'}</label><textarea id="s2" class="isian" rows="4">${esc(p.jenis === 'Surat' ? p.ringkasan : p.substansi)}</textarea><span class="pesan-galat"></span></div>
    ${p.jenis === 'Surat' ? `<div class="isian-grup"><label for="s3">Tujuan</label><input id="s3" class="isian" value="${esc(p.tujuan)}"></div>` : ''}
    <div class="isian-grup" data-kolom="batas_keperluan"><label for="s4">Dibutuhkan paling lambat</label><input id="s4" type="date" class="isian" value="${esc(p.batas_keperluan)}"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="s5">Catatan untuk admin</label><input id="s5" class="isian" value="${esc(p.catatan_pemohon)}"></div></div>`,
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
      const d = { tiket: p.tiket, perihal: $('#s1', dl).value, batas_keperluan: $('#s4', dl).value, catatan_pemohon: $('#s5', dl).value };
      if (p.jenis === 'Surat') { d.ringkasan = $('#s2', dl).value; d.tujuan = $('#s3', dl).value; } else d.substansi = $('#s2', dl).value;
      try { await api('suntingPengajuan', d); return true; } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); return false; }
    } }] });
  if (v) jalan(() => api('detailPengajuan', { tiket: p.tiket, tanpaBaca: true }), 'Perubahan disimpan');
}
async function dialogNomor(w, app, p, jalan, barisMassal) {
  const tgl = p.tanggal_surat || hariIni();
  let data;
  try { data = await api('daftarBankNomor', { tanggal: tgl }); } catch (e) { return toast(e.message, { galat: true }); }
  const sisa = data.baris.filter(b => !b.terpakai);
  const v = await modal({ judul: 'Pasang nomor surat' + (barisMassal ? ' · baris ' + barisMassal : ''), isi: `<div style="display:flex;flex-direction:column;gap:12px">
    <div class="grid-2"><div class="isian-grup" data-kolom="tanggal_surat"><label for="n-tgl">Tanggal surat</label><input id="n-tgl" type="date" class="isian" value="${esc(tgl)}"><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="kode_surat"><label for="n-kode">Kode</label><input id="n-kode" class="isian" value="${esc(p.kode_surat || 'TU')}" list="daftar-kode"><datalist id="daftar-kode">${((app.ref && app.ref.kodeSurat) || []).map(k => `<option value="${esc(k.kode)}">${esc(k.keterangan)}</option>`).join('')}</datalist><span class="pesan-galat"></span></div></div>
    <div class="isian-grup" data-kolom="nomor_urut"><span class="label">Nomor tersedia (${sisa.length})</span><div class="chip-baris" id="n-daftar" style="max-height:180px;overflow:auto">${sisa.map((b, i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-n="${esc(b.nomor)}">${esc(b.nomor)}</button>`).join('') || '<span class="redup kecil">Tidak ada jatah di tanggal ini. Tambah di halaman Nomor surat, atau isi manual.</span>'}</div>
    <label class="kecil" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="n-manual"> Nomor manual (di luar bank nomor):</label><input id="n-isi" class="isian" placeholder="Mis. 58300" hidden><span class="pesan-galat"></span></div></div>`,
    saatBuka: dl => {
      $$('#n-daftar [data-n]', dl).forEach(b => b.onclick = () => $$('#n-daftar [data-n]', dl).forEach(x => x.setAttribute('aria-pressed', x === b)));
      $('#n-manual', dl).onchange = e => { $('#n-isi', dl).hidden = !e.target.checked; };
      $('#n-tgl', dl).onchange = async e => { try { const x = await api('daftarBankNomor', { tanggal: e.target.value }); $('#n-daftar', dl).innerHTML = x.baris.filter(b => !b.terpakai).map((b, i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-n="${esc(b.nomor)}">${esc(b.nomor)}</button>`).join('') || '<span class="redup kecil">Tidak ada jatah di tanggal ini.</span>'; $$('#n-daftar [data-n]', dl).forEach(b => b.onclick = () => $$('#n-daftar [data-n]', dl).forEach(y => y.setAttribute('aria-pressed', y === b))); } catch (x) {} };
    },
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Pasang', gaya: 'utama', periksa: async dl => {
      const manual = $('#n-manual', dl).checked, pil = dl.querySelector('#n-daftar [aria-pressed="true"]');
      const d = { tiket: p.tiket, tanggal_surat: $('#n-tgl', dl).value, kode_surat: $('#n-kode', dl).value, nomor_urut: manual ? $('#n-isi', dl).value.trim() : (pil && pil.dataset.n), manual, baris_massal: barisMassal || '' };
      try { return await api('ambilNomor', d); } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); return false; }
    } }] });
  if (v) jalan(async () => v, 'Nomor dipasang: ' + (v.pengajuan.nomor_surat || ''));
}
