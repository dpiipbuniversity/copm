// Ajukan surat (Jalur 1 "Surat baru" / Jalur 2 "Draft jadi", massal) dan desain. Catat atas nama untuk admin (#/ajukan/surat/catat).
import { api, unggah, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, tampilkanGalat, bersihkanGalat, fTanggal, hariIni, tambahHari, hitungPrioritas, pilPrioritas, pasangBersih, modal, tombolSibuk } from '../ui.js';
import { pergi } from '../app.js';
import { pasangPilihTujuan } from '../pilih-tujuan.js';

const JENIS = ['Surat Umum', 'Surat Keputusan', 'Surat Tugas', 'Memo', 'Permohonan', 'Pemberitahuan', 'Lain-lain'];
const SUMBER = ['WA', 'Email', 'Lisan', 'Sheet SPJ', 'Lainnya'];
const KUNCI_DRAF = 'copm_draf_';

export async function render(w, app, param) {
  const desain = param[0] === 'desain', catat = param.includes('catat') && app.admin;
  const ref = app.ref || { penandatangan: [], formatDesain: [], penempatan: [], saranTujuan: [], pengguna: [] };
  const st = Object.assign({ jalur: 1, jenis: 'Surat Umum', hari: 7, batas: tambahHari(hariIni(), 7), acara: false, eoffice: true, emeterai: false, opsi: false, massal: false },
    JSON.parse(localStorage.getItem(KUNCI_DRAF + (desain ? 'd' : 's')) || '{}'), { berkas: [], agenda_id: '' });
  // v3.3: #/ajukan/surat/kegiatan/AGD-… → surat ditautkan ke kegiatan (tampil di halaman Kegiatan)
  const iKeg = param.indexOf('kegiatan'); if (iKeg >= 0 && param[iKeg + 1]) st.agenda_id = param[iKeg + 1];
  // v3.4: …/kebutuhan/Surat tugas → pengajuan ini memenuhi kebutuhan surat kegiatan (chip ✓ di agenda)
  const iKeb = param.indexOf('kebutuhan'); st.kebutuhan = st.agenda_id && iKeb >= 0 ? (param[iKeb + 1] || '') : '';
  if (st.kebutuhan === 'Surat tugas' && !desain) st.jenis = 'Surat Tugas';
  const ttdTerakhir = localStorage.getItem('copm_ttd_terakhir') || (ref.penandatangan[0] && ref.penandatangan[0].jabatan) || '';
  const tenggatChip = [[2, '+2 hari'], [7, '+7 hari'], [14, '+14 hari']];

  w.innerHTML = `
    <div class="atas"><a href="#/beranda" class="kecil">← Beranda</a></div>
    <h1>${catat ? 'Catat <em>atas nama</em>' : desain ? 'Ajukan <em>desain</em>' : 'Ajukan <em>surat</em>'}</h1>
    ${st.agenda_id ? `<div class="kartu pad" id="info-kegiatan" style="display:flex;gap:10px;align-items:center"><span class="kd w-magenta">[AGN]</span><span class="kecil">${st.kebutuhan ? `<b>${esc(st.kebutuhan)}</b> untuk` : 'Untuk'} kegiatan <b id="nama-kegiatan">${esc(st.agenda_id)}</b>. Pengajuan ini akan tampil di halaman kegiatan${st.kebutuhan ? ' dan menandai kebutuhannya ✓' : ''}.</span><a class="tombol-mini" style="margin-left:auto" href="#/kegiatan/${encodeURIComponent(st.agenda_id)}">Kembali ke kegiatan</a></div>` : ''}
    <div class="dua-kolom">
      <form class="kartu lebar" style="padding:22px;gap:18px" novalidate>
        ${catat ? `<div class="grid-2">
          <div class="isian-grup" data-kolom="atas_nama"><label for="atas">Atas nama</label><select id="atas" class="isian"><option value="">Pilih…</option>${ref.pengguna.filter(u => u.aktif).map(u => `<option>${esc(u.nama)}</option>`).join('')}</select><span class="pesan-galat"></span></div>
          <div class="isian-grup" data-kolom="sumber"><label for="sumber">Sumber</label><select id="sumber" class="isian"><option value="">Pilih…</option>${SUMBER.map(s => `<option>${s}</option>`).join('')}</select><span class="pesan-galat"></span></div></div>` : ''}
        ${desain ? formDesain(ref, st) : formSurat(ref, st)}
        <div class="isian-grup" data-kolom="batas_keperluan"><span class="label">Dibutuhkan paling lambat</span>
          <div class="chip-baris" id="tenggat">${tenggatChip.map(([h, l]) => `<button type="button" class="chip" data-hari="${h}" aria-pressed="${st.hari === h}">${l}</button>`).join('')}
            <input type="date" id="batas" class="isian" style="width:auto;min-height:36px;font-size:13px" min="${hariIni()}" value="${esc(st.batas)}" aria-label="Pilih tanggal"></div>
          <span class="pesan-galat"></span></div>
        <button type="button" class="lipat" id="btn-opsi" aria-expanded="${st.opsi}"><span>Opsi lanjutan <span class="redup">· ${desain ? 'penempatan, gaya, referensi, tautan Canva/Figma' : 'tujuan, penandatangan, tautan Docs, catatan'}</span></span><span aria-hidden="true" style="font-size:20px" class="redup">${st.opsi ? '−' : '+'}</span></button>
        <div id="opsi" class="morph" ${st.opsi ? '' : 'hidden'}>${desain ? opsiDesain(ref, st) : opsiSurat(ref, st, ttdTerakhir)}</div>
        <div id="progres" class="kecil redup" hidden></div>
        <div class="chip-baris"><button type="submit" class="tombol utama besar">Kirim pengajuan</button>
          ${!desain ? `<button type="button" class="tombol besar" id="btn-massal" ${st.jalur === 2 ? 'hidden' : ''}>${st.massal ? 'Batalkan massal' : 'Pengajuan massal'}</button>` : ''}</div>
      </form>
      <aside class="samping">
        <section class="kartu pad kartu-langit" style="display:flex;flex-direction:column;gap:12px" aria-live="polite">
          <h2>Ringkasan</h2><div id="panel-ringkas" style="display:flex;flex-direction:column;gap:10px"></div></section>
        <section class="kartu pad kartu-hangat kecil">${desain ? 'Tulis teks yang wajib ada di desain pada kolom Isi desain. Referensi & tautan draf bisa ditambahkan di Opsi lanjutan.' : 'Tujuan &amp; penandatangan boleh kosong — admin yang melengkapi sebelum entri E-Office.'}</section>
      </aside>
    </div>`;
  const f = $('form', w);
  pasangBersih(f);
  if ($('#tujuan', f)) pasangPilihTujuan($('#tujuan', f));
  const simpanDraf = () => { const s = { ...st, berkas: undefined, agenda_id: undefined, kebutuhan: undefined }; ['perihal', 'ringkasan', 'substansi'].forEach(k => { const i = $('#' + k, f); if (i) s[k] = i.value; }); localStorage.setItem(KUNCI_DRAF + (desain ? 'd' : 's'), JSON.stringify(s)); };
  const segar = () => { ringkasan(w, st, desain); simpanDraf(); };

  // ---------- jalur
  $$('[data-jalur]', f).forEach(b => b.addEventListener('click', () => {
    st.jalur = Number(b.dataset.jalur);
    $$('[data-jalur]', f).forEach(x => x.setAttribute('aria-checked', x === b));
    $('#jalur1', f).hidden = st.jalur !== 1; $('#jalur2', f).hidden = st.jalur !== 2;
    const bm = $('#btn-massal', f); if (bm) bm.hidden = st.jalur === 2;
    segar();
  }));
  $$('[data-jenis]', f).forEach(b => b.addEventListener('click', () => { st.jenis = b.dataset.jenis; $$('[data-jenis]', f).forEach(x => x.setAttribute('aria-pressed', x === b)); segar(); }));
  // ---------- centang
  const c = (id, k, fn) => { const i = $('#' + id, f); if (i) i.addEventListener('change', () => { st[k] = i.checked; fn && fn(); segar(); }); };
  f.addEventListener('change', e => { if (e.target.id === 'k-tanggal' || e.target.id === 'c-acara') { tenggatIkutAcara(f, st); segar(); } });
  c('c-acara', 'acara', () => { $('#sub-acara', f).hidden = !st.acara; if (st.acara) $('#k-tanggal', f).focus(); });
  c('c-eoffice', 'eoffice'); c('c-emeterai', 'emeterai');
  // ---------- tenggat
  $$('#tenggat [data-hari]', f).forEach(b => b.addEventListener('click', () => {
    st.hari = Number(b.dataset.hari); st.batas = tambahHari(hariIni(), st.hari); $('#batas', f).value = st.batas;
    $$('#tenggat [data-hari]', f).forEach(x => x.setAttribute('aria-pressed', x === b)); segar();
  }));
  $('#batas', f).addEventListener('change', e => { st.batas = e.target.value; st.hari = 0; $$('#tenggat [data-hari]', f).forEach(x => x.setAttribute('aria-pressed', 'false')); segar(); });
  // ---------- opsi lanjutan (dropdown morph)
  $('#btn-opsi', f).addEventListener('click', e => { st.opsi = !st.opsi; $('#opsi', f).hidden = !st.opsi; e.currentTarget.setAttribute('aria-expanded', st.opsi); e.currentTarget.lastElementChild.textContent = st.opsi ? '−' : '+'; simpanDraf(); });
  $$('input,textarea,select', f).forEach(i => i.addEventListener('input', segar));
  // ---------- massal (Jalur 1: daftar tujuan)
  const bm = $('#btn-massal', f);
  if (bm) bm.addEventListener('click', () => { st.massal = !st.massal; bm.textContent = st.massal ? 'Batalkan massal' : 'Pengajuan massal'; $('#massal', f).hidden = !st.massal; if (st.massal && !$$('#massal-baris input', f).length) tambahTujuan(f); segar(); });
  const tm = $('#tambah-tujuan', f); if (tm) tm.addEventListener('click', () => tambahTujuan(f));
  // ---------- Jalur 2: berkas
  if (!desain) pasangZona(w, f, st, segar, Number(ref.pengaturan && ref.pengaturan.batas_unggah_mb) || 20);
  // ---------- kirim
  f.addEventListener('submit', e => { e.preventDefault(); kirim(w, f, st, desain, catat, app); });
  if (st.agenda_id) api('detailKegiatan', { id: st.agenda_id }).then(d => {
    const a = d.kegiatan, n = $('#nama-kegiatan', w); if (n) n.textContent = `${a.judul} (${a.tanggal_mulai})`;
    const pi = $('#perihal', f); if (pi && !pi.value) { if (st.kebutuhan) pi.value = `${st.kebutuhan} ${a.judul}`; else pi.placeholder = 'Mis. Undangan ' + a.judul; }
    const ca = $('#c-acara', f);
    if (ca && !desain) { st.acara = true; ca.checked = true; const sa = $('#sub-acara', f); if (sa) sa.hidden = false;
      const isi = (id, v) => { const i = $('#' + id, f); if (i && !i.value) i.value = v || ''; };
      isi('k-tanggal', a.tanggal_mulai); isi('k-waktu', a.jam_mulai ? a.jam_mulai.replace(':', '.') + ' WIB' : ''); isi('k-lokasi', a.lokasi); }
  }).catch(() => {});
  segar();
}

function formSurat(ref, st) {
  return `<div class="segmen" role="radiogroup" aria-label="Jalur pengajuan">
      <button type="button" role="radio" data-jalur="1" aria-checked="${st.jalur === 1}"><b>Surat baru</b><span>Belum ada berkas; admin menyusun</span></button>
      <button type="button" role="radio" data-jalur="2" aria-checked="${st.jalur === 2}"><b>Draft jadi</b><span>Sudah ada PDF atau Google Docs</span></button></div>
    <div id="jalur2" ${st.jalur === 2 ? '' : 'hidden'} style="display:flex;flex-direction:column;gap:12px">
      <div class="kartu-gradien" data-kolom="berkas"><button type="button" class="zona" id="zona">${ikon('unggah', 28)}<b>Tarik PDF/DOCX ke sini, atau klik untuk memilih</b>
        <span class="kecil redup">Perihal, tujuan, dan tanggal terbaca dari isi PDF. Banyak PDF sekaligus → otomatis digabung jadi pengajuan massal.</span></button>
        <input type="file" id="pilih-berkas" accept=".pdf,.doc,.docx,application/pdf" multiple hidden></div>
      <span class="pesan-galat" style="margin-top:-6px"></span>
      <div id="daftar-berkas" style="display:flex;flex-direction:column;gap:8px"></div>
      <div class="isian-grup" data-kolom="link_draft"><label for="link_docs">…atau tempel tautan Google Docs</label><div class="isian-bungkus"><input id="link_docs" class="isian" type="url" placeholder="https://docs.google.com/document/d/…" value="${esc(st.link_docs || '')}"></div><span class="pesan-galat"></span></div>
    </div>
    <div class="isian-grup" data-kolom="perihal"><label for="perihal">Perihal</label><div class="isian-bungkus"><input id="perihal" class="isian" maxlength="200" placeholder="Mis. Undangan rapat koordinasi mitra" value="${esc(st.perihal || '')}"></div><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="kategori"><span class="label" style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap">Jenis (sesuai E-Office)${ref.pengaturan && ref.pengaturan.folder_template_url ? `<a class="kecil lanjut" style="margin-left:auto" href="${esc(ref.pengaturan.folder_template_url)}" target="_blank" rel="noopener">Lihat format surat ↗</a>` : ''}</span><div class="chip-baris">${JENIS.map(j => `<button type="button" class="chip" data-jenis="${j}" aria-pressed="${st.jenis === j}">${j}</button>`).join('')}</div><span class="pesan-galat"></span></div>
    <div id="jalur1" ${st.jalur === 1 ? '' : 'hidden'} style="display:flex;flex-direction:column;gap:18px">
      <div class="isian-grup" data-kolom="ringkasan"><label for="ringkasan">Ringkasan isi</label><textarea id="ringkasan" class="isian" rows="3" placeholder="Isian ringkas yang memuat rincian agenda, tempat, jam, dan sebagainya">${esc(st.ringkasan || '')}</textarea><span class="pesan-galat"></span></div>
      <div id="massal" ${st.massal ? '' : 'hidden'} class="kartu pad" style="display:flex;flex-direction:column;gap:8px" data-kolom="massal">
        <span class="label">Pengajuan massal — satu baris per tujuan (isi surat sama)</span><div id="massal-baris" style="display:flex;flex-direction:column;gap:8px"></div>
        <button type="button" class="tombol hantu" id="tambah-tujuan" style="align-self:flex-start">${ikon('tambah')} Tambah tujuan</button><span class="pesan-galat"></span></div>
    </div>
    <div class="centang-daftar">
      <label><input type="checkbox" id="c-acara" ${st.acara ? 'checked' : ''}>Ada acara / undangan</label>
      <div class="sub morph" id="sub-acara" ${st.acara ? '' : 'hidden'}>
        <div class="isian-grup" data-kolom="kegiatan_tanggal"><input id="k-tanggal" class="isian" type="date" aria-label="Tanggal acara" value="${esc(st.k_tanggal || '')}"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="kegiatan_waktu_mulai"><input id="k-waktu" class="isian" placeholder="Waktu, mis. 09.00 WIB" aria-label="Waktu acara" value="${esc(st.k_waktu || '')}"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="kegiatan_lokasi"><input id="k-lokasi" class="isian" placeholder="Lokasi" aria-label="Lokasi acara" value="${esc(st.k_lokasi || '')}"><span class="pesan-galat"></span></div>
      </div>
      <label><input type="checkbox" id="c-eoffice" ${st.eoffice ? 'checked' : ''}>Perlu entri E-Office</label>
      <label><input type="checkbox" id="c-emeterai" ${st.emeterai ? 'checked' : ''}>Perlu e-Meterai</label>
    </div>`;
}
function opsiSurat(ref, st, ttd) {
  return `<div class="grid-2" style="padding-top:12px">
    <div class="isian-grup" data-kolom="tujuan"><label for="tujuan">Tujuan <span class="redup">(boleh kosong)</span></label><input id="tujuan" class="isian" value="${esc(st.tujuan || '')}" placeholder="Ketik jabatan, unit, atau nama dari Direktori"><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="penandatangan"><label for="ttd">Penandatangan</label><select id="ttd" class="isian"><option value="">— Admin menentukan —</option>${ref.penandatangan.map(t => `<option ${t.jabatan === (st.penandatangan ?? ttd) ? 'selected' : ''}>${esc(t.jabatan)}</option>`).join('')}</select><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="link_draft"><label for="link1">Tautan Google Docs <span class="redup">(opsional)</span></label><input id="link1" class="isian" type="url" placeholder="https://…" value="${esc(st.link1 || '')}"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="catatan">Catatan untuk admin</label><input id="catatan" class="isian" value="${esc(st.catatan || '')}"></div></div>`;
}
function formDesain(ref, st) {
  return `<div class="isian-grup" data-kolom="perihal"><label for="perihal">Judul</label><div class="isian-bungkus"><input id="perihal" class="isian" maxlength="200" placeholder="Mis. Feeds IG pembukaan program exchange" value="${esc(st.perihal || '')}"></div><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="format_ukuran"><label for="format">Format</label><select id="format" class="isian"><option value="">Pilih format…</option>${(ref.formatDesain || []).map(x => `<option value="${esc(x.nama)}" ${st.format === x.nama ? 'selected' : ''}>${esc(x.nama)}${x.ukuran ? ' · ' + esc(x.ukuran) : ''}</option>`).join('')}</select><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="substansi"><label for="substansi">Isi desain</label><textarea id="substansi" class="isian" rows="5" placeholder="Pesan utama + teks yang wajib ada (judul, tanggal, tempat, kontak…)">${esc(st.substansi || '')}</textarea><span class="pesan-galat"></span></div>`;
}
function opsiDesain(ref, st) {
  return `<div class="grid-2" style="padding-top:12px">
    <div class="isian-grup"><label for="penempatan">Penempatan</label><select id="penempatan" class="isian"><option value="">Ditebak dari format</option>${(ref.penempatan || []).map(p => `<option>${esc(p)}</option>`).join('')}</select></div>
    <div class="isian-grup"><label for="gaya">Gaya</label><input id="gaya" class="isian" placeholder="Mis. formal, ceria, minimalis"></div>
    <div class="isian-grup"><label for="bahasa">Bahasa</label><select id="bahasa" class="isian"><option>Indonesia</option><option>Inggris</option><option>Dwibahasa</option></select></div>
    <div class="isian-grup"><label for="varian">Jumlah varian</label><input id="varian" class="isian" type="number" min="1" max="5" value="1"></div>
    <div class="isian-grup"><label for="durasi">Durasi (video)</label><input id="durasi" class="isian" placeholder="Mis. 30 detik"></div>
    <div class="isian-grup"><label for="mentah">Bahan mentah (tautan)</label><input id="mentah" class="isian" type="url" placeholder="https://drive…"></div>
    <div class="isian-grup"><label for="refer">Referensi (tautan)</label><input id="refer" class="isian" type="url" placeholder="https://…"></div>
    <div class="isian-grup" data-kolom="link_draft"><label for="link1">Draf Canva/Figma</label><input id="link1" class="isian" type="url" placeholder="https://www.canva.com/…"><span class="pesan-galat"></span></div>
    <div class="isian-grup" style="grid-column:1/-1"><label for="catatan">Catatan untuk admin</label><input id="catatan" class="isian"></div></div>`;
}

function tambahTujuan(f, nilai = '', diam = false) {
  const d = document.createElement('div');
  d.className = 'isian-bungkus muncul';
  d.innerHTML = `<input class="isian" placeholder="Tujuan, mis. Dekan Fakultas Pertanian (bisa tempel banyak baris)" value="${esc(nilai)}" aria-label="Tujuan massal">`;
  $('#massal-baris', f).appendChild(d); pasangBersih(d.parentElement);
  const inp = d.querySelector('input');
  pasangPilihTujuan(inp);
  // Tempel banyak baris sekaligus (mis. dari Excel) → satu tujuan per baris
  inp.addEventListener('paste', e => {
    const teks = (e.clipboardData || window.clipboardData).getData('text');
    const baris = teks.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (baris.length < 2) return;
    e.preventDefault();
    inp.value = baris[0];
    baris.slice(1).forEach(b => tambahTujuan(f, b, true));
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  if (!diam) inp.focus();
}

function pasangZona(w, f, st, segar, batasMb) {
  const zona = $('#zona', f), pilih = $('#pilih-berkas', f);
  zona.addEventListener('click', () => pilih.click());
  ['dragenter', 'dragover'].forEach(n => zona.addEventListener(n, e => { e.preventDefault(); zona.classList.add('seret'); }));
  ['dragleave', 'drop'].forEach(n => zona.addEventListener(n, e => { e.preventDefault(); zona.classList.remove('seret'); }));
  zona.addEventListener('drop', e => tambah([...e.dataTransfer.files]));
  pilih.addEventListener('change', () => { tambah([...pilih.files]); pilih.value = ''; });
  async function tambah(berkas) {
    const ok = berkas.filter(b => /\.(pdf|docx?)$/i.test(b.name));
    if (ok.length < berkas.length) toast('Hanya PDF/DOC/DOCX yang diterima.', { galat: true });
    const batas = batasMb * 1048576;
    for (const b of ok) {
      if (b.size > batas) { toast(`${b.name} melebihi ${batas / 1048576} MB. Tempel tautan Drive sebagai gantinya.`, { galat: true }); continue; }
      const item = { file: b, tujuan: '', perihal: '', baca: null };
      st.berkas.push(item);
      if (/\.pdf$/i.test(b.name)) {
        try {
          const { bacaSurat, judulDariNama } = await import('../pdf.js');
          item.baca = await bacaSurat(b);
          item.perihal = item.baca.perihal || judulDariNama(b.name);
          item.tujuan = item.baca.tujuan || '';
        } catch (e) { const { judulDariNama } = await import('../pdf.js'); item.perihal = judulDariNama(b.name); }
      } else { const { judulDariNama } = await import('../pdf.js'); item.perihal = judulDariNama(b.name); }
    }
    // Prefill dari berkas pertama (C11): perihal, tujuan, acara — tetap bisa diedit
    const p = st.berkas[0];
    const i = $('#perihal', f);
    if (p && !i.value) i.value = p.perihal;
    if (p && p.baca) {
      if (p.baca.tujuan && st.berkas.length === 1 && $('#tujuan', f) && !$('#tujuan', f).value) $('#tujuan', f).value = p.baca.tujuan;
      if (p.baca.kegiatan_tanggal) { st.acara = true; $('#c-acara', f).checked = true; $('#sub-acara', f).hidden = false; $('#k-tanggal', f).value = p.baca.kegiatan_tanggal; $('#k-waktu', f).value = p.baca.kegiatan_waktu_mulai || ''; $('#k-lokasi', f).value = p.baca.kegiatan_lokasi || '';  tenggatIkutAcara(f, st); }
    }
    gambarBerkas(f, st, segar);
    segar();
  }
}
function gambarBerkas(f, st, segar) {
  const massal = st.berkas.filter(b => /\.pdf$/i.test(b.file.name)).length > 1;
  $('#daftar-berkas', f).innerHTML = (massal ? `<p class="pil biru" style="white-space:normal;align-self:flex-start">${st.berkas.length} PDF → digabung jadi 1 berkas untuk ditandatangani sekali di DiSign, lalu dipecah lagi per surat.</p>` : '') +
    st.berkas.map((b, i) => `<div class="kartu" style="display:flex;align-items:center;gap:10px;padding:10px 12px">
      <span class="ikon-berkas ${/\.pdf$/i.test(b.file.name) ? '' : 'hangat'}">${/\.pdf$/i.test(b.file.name) ? 'PDF' : 'DOC'}</span>
      <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><span class="potong kecil"><b>${i + 1}.</b> ${esc(b.file.name)} <span class="redup">· ${Math.max(1, Math.round(b.file.size / 1024))} KB${b.baca ? ' · ' + b.baca.halaman + ' hlm' : ''}</span></span>
      ${massal ? `<input class="isian" style="min-height:36px;font-size:13px" data-tujuan="${i}" placeholder="Tujuan surat ini" value="${esc(b.tujuan)}" aria-label="Tujuan berkas ${i + 1}">` : b.baca && b.baca.perihal ? `<span class="meta">Terbaca: Hal "${esc(b.baca.perihal)}"${b.baca.tujuan ? ' · Yth. ' + esc(b.baca.tujuan) : ''}</span>` : ''}</span>
      <button type="button" class="tombol ikon hantu" data-hapus="${i}" aria-label="Hapus ${esc(b.file.name)}">${ikon('tutup')}</button></div>`).join('');
  $$('[data-tujuan]', f).forEach(x => { x.addEventListener('input', () => { st.berkas[Number(x.dataset.tujuan)].tujuan = x.value; }); pasangPilihTujuan(x); });
  $$('[data-hapus]', f).forEach(x => x.addEventListener('click', () => { st.berkas.splice(Number(x.dataset.hapus), 1); gambarBerkas(f, st, segar); segar(); }));
}

function nilaiForm(f, st, desain) {
  const v = id => { const i = $('#' + id, f); return i ? i.value.trim() : ''; };
  if (desain) {
    const fmt = v('format');
    return { agenda_id: st.agenda_id || '', jenis: 'Desain', perihal: v('perihal'), format_ukuran: fmt, substansi: v('substansi'), batas_keperluan: st.batas,
      penempatan: v('penempatan') || (/IG|Instagram/i.test(fmt) ? 'Instagram feeds' : /Story|Reels/i.test(fmt) ? 'Instagram story/reels' : /Banner|Umbul/i.test(fmt) ? 'Backdrop/panggung' : ''),
      gaya: v('gaya'), bahasa_desain: v('bahasa'), jumlah_varian: v('varian'), durasi_video: v('durasi'), link_bahan_mentah: v('mentah'), link_referensi: v('refer'), link_draft: v('link1'), catatan_pemohon: v('catatan') };
  }
  const jalur2 = st.jalur === 2;
  const pdf = st.berkas.filter(b => /\.pdf$/i.test(b.file.name));
  const d = {
    agenda_id: st.agenda_id || '', kebutuhan_agenda: st.kebutuhan || '',
    jenis: 'Surat', tipe: jalur2 ? (pdf.length && pdf.length === st.berkas.length ? 'siap_disign' : 'draft_saya') : 'buat_dari_nol',
    perihal: v('perihal'), kategori: st.jenis, ringkasan: jalur2 ? '' : v('ringkasan'), acara: st.acara,
    kegiatan_tanggal: st.acara ? v('k-tanggal') : '', kegiatan_waktu_mulai: st.acara ? v('k-waktu') : '', kegiatan_lokasi: st.acara ? v('k-lokasi') : '', kegiatan_nama: st.acara ? v('perihal') : '',
    perlu_eoffice: st.eoffice, emeterai: st.emeterai, batas_keperluan: st.batas,
    tujuan: v('tujuan'), penandatangan: v('ttd'), link_draft: jalur2 ? v('link_docs') : v('link1'), catatan_pemohon: v('catatan'),
    ada_berkas: jalur2 && st.berkas.length > 0
  };
  if (!jalur2 && st.massal) {
    const t = $$('#massal-baris input', f).map(i => i.value.trim()).filter(Boolean);
    d.massal = true; d.baris_massal = t.map(x => ({ tujuan: x }));
  }
  if (jalur2 && pdf.length > 1) { d.massal = true; d.baris_massal = pdf.map(b => ({ nama_berkas_asal: b.file.name, tujuan: b.tujuan })); }
  return d;
}

function ringkasan(w, st, desain) {
  const f = $('form', w), d = nilaiForm(f, st, desain), p = hitungPrioritas(st.batas);
  const tanda = [];
  if (!desain && st.acara) tanda.push('Ada acara'); if (!desain && st.eoffice) tanda.push('Entri E-Office'); if (!desain && st.emeterai) tanda.push('e-Meterai');
  if (d.massal) tanda.push(`Massal · ${(d.baris_massal || []).length} surat`);
  $("#panel-ringkas", w).innerHTML = `
    <div><span class="meta">${desain ? 'Judul' : 'Perihal'}</span><div style="font-weight:500">${esc(d.perihal || '—')}</div></div>
    <div><span class="meta">${desain ? 'Format' : 'Jalur · Jenis · Sifat'}</span><div>${desain ? esc(d.format_ukuran || '—') : `${st.jalur === 2 ? 'Draft jadi' : 'Surat baru'} · ${esc(st.jenis)} · Biasa`}</div></div>
    <div><span class="meta">Tenggat</span><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>${fTanggal(st.batas)}</span><span class="angka-pop">${pilPrioritas(p)}</span></div></div>
    ${tanda.length ? `<div class="chip-baris">${tanda.map(t => `<span class="pil biru">${esc(t)}</span>`).join('')}</div>` : ''}
    ${st.berkas.length ? `<div class="meta">${st.berkas.length} berkas siap diunggah</div>` : ''}`;
}

async function kirim(w, f, st, desain, catat, app) {
  bersihkanGalat(f);
  const d = nilaiForm(f, st, desain);
  const lokal = {};
  if (!d.perihal) lokal.perihal = desain ? 'Isi judul.' : 'Isi perihal.';
  if (!desain && st.jalur === 2 && !st.berkas.length && !d.link_draft) lokal.berkas = 'Unggah berkas atau tempel tautan Google Docs.';
  if (!desain && st.massal && st.jalur === 1 && !(d.baris_massal || []).length) lokal.massal = 'Isi minimal satu tujuan.';
  if (catat) { d.atas_nama = $('#atas', f).value; d.sumber = $('#sumber', f).value; if (!d.atas_nama) lokal.atas_nama = 'Pilih nama.'; if (!d.sumber) lokal.sumber = 'Pilih sumber.'; }
  if (Object.keys(lokal).length) return tampilkanGalat(f, lokal);
  const sibuk = tombolSibuk($('[type=submit]', f), 'Mengirim…');
  const prog = $('#progres', f);
  try {
    // Massal PDF: gabung dulu di browser, simpan rentang halaman per baris
    const pdf = st.berkas.filter(b => /\.pdf$/i.test(b.file.name));
    let gabungan = null;
    if (d.massal && pdf.length > 1) {
      prog.hidden = false; prog.textContent = `Menggabungkan ${pdf.length} PDF…`;
      const { gabung } = await import('../pdf.js');
      gabungan = await gabung(pdf.map(b => b.file));
      d.baris_massal = d.baris_massal.map((b, i) => ({ ...b, hal_awal: gabungan.rentang[i].awal, hal_akhir: gabungan.rentang[i].akhir }));
    }
    const r = await api(catat ? 'catatPengajuan' : 'buatPengajuan', d);
    // Unggah berkas (Jalur 2): berkas gabungan + tiap berkas asli sebagai Draft
    const antre = [];
    if (gabungan) antre.push({ file: new File([gabungan.blob], `[BULK] ${d.perihal}.pdf`, { type: 'application/pdf' }), tahap: 'Draft' });
    st.berkas.forEach((b, i) => antre.push({ file: b.file, tahap: 'Draft', baris: gabungan ? String(i + 1) : '' }));
    const gagal = [];
    for (let i = 0; i < antre.length; i++) {
      prog.hidden = false; prog.textContent = `Mengunggah ${i + 1} dari ${antre.length}: ${antre[i].file.name}…`;
      try { await unggah(r.tiket, antre[i].file, antre[i].tahap, { baris_massal: antre[i].baris, urutan: 0 }); } catch (e) { gagal.push(antre[i].file.name + ' (' + e.message + ')'); }
    }
    localStorage.removeItem(KUNCI_DRAF + (desain ? 'd' : 's'));
    if (desain || st.jalur === 1) localStorage.setItem('copm_ttd_terakhir', d.penandatangan || '');
    w.innerHTML = `<section class="kartu-gradien muncul"><div class="isi" style="padding:32px;align-items:flex-start">
      <span class="centang-ok" style="color:#fff">${ikon('cek', 26)}</span>
      <h1 style="font-size:28px">Terkirim <span class="meta" style="font-size:14px">(${esc(r.tiket)})</span></h1>
      <p class="redup" style="margin:0">Prioritas: ${esc(r.prioritas)}. Admin melihatnya di antrean; kabar berikutnya muncul di lonceng.</p>
      ${gagal.length ? `<p class="pil kuning" style="white-space:normal">Pengajuan tersimpan, tetapi ${gagal.length} berkas gagal diunggah: ${esc(gagal.join(', '))}. Unggah ulang dari halaman tiket.</p>` : ''}
      <div class="chip-baris"><a class="tombol utama" href="#/tiket/${encodeURIComponent(r.tiket)}">Lihat tiket</a><a class="tombol" href="#/beranda">Ke Beranda</a></div></div></section>`;
  } catch (e) {
    sibuk.gagal(); prog.hidden = true;
    if (e instanceof GalatApi) tampilkanGalat(f, e.kolom, e.message); else { console.error(e); toast(e.message || 'Gagal mengirim.', { galat: true }); }
  }
}

/** Tenggat tidak boleh melewati tanggal acara: majukan otomatis ke tanggal acara (bila acara belum lewat). */
function tenggatIkutAcara(f, st) {
  const t = $('#k-tanggal', f) && $('#k-tanggal', f).value;
  if (!st.acara || !t || t < hariIni() || !(st.batas > t)) return;
  st.batas = t; st.hari = 0; $('#batas', f).value = t;
  $$('#tenggat [data-hari]', f).forEach(x => x.setAttribute('aria-pressed', 'false'));
  toast('Tenggat dimajukan ke tanggal acara: ' + fTanggal(t), { ok: false });
}
