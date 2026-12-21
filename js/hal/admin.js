// v3.4 — Admin: semua pengaturan data, fitur, dan tampilan di satu tempat, bergaya menu "Settings" gim.
// Rel kiri = kategori (Tampilan · Fitur · Data · Komunikasi · Akses · Sistem); kanan = baris pengaturan (judul + penjelasan | kontrol).
// Sakelar tersimpan langsung saat diklik; isian teks memunculkan tombol Simpan saat diubah (Enter juga menyimpan).
import { api, GalatApi, urlFoto, sinkronSekarang, lingkunganUji } from '../api.js';
import { esc, ikon, $, $$, toast, tampilkanGalat, bersihkanGalat, tombolSibuk, hariIni, BULAN_P, salin, konfirmasi, bacaRka, chipRka, daftarEkosistem, fTanggalWaktu } from '../ui.js';

const TAB = [
  ['tampilan', 'Tampilan', 'layar', 'Halaman masuk, foto, salam'],
  ['fitur', 'Fitur', 'saklar', 'Nyalakan / sembunyikan modul'],
  ['data', 'Data', 'data', 'RKA, ekosistem, nama staf, nomor'],
  ['komunikasi', 'Komunikasi', 'wa', 'WhatsApp, E-Office, template'],
  ['akses', 'Akses', 'kunci', 'Pengguna, Pass Key, izin peran'],
  ['sistem', 'Sistem', 'sistem', 'Sinkron, rekap, log galat']
];
const st = { tab: 'tampilan', pengaturan: null, q: '' };
const yaNilai = v => /^(ya|true|1)$/i.test(String(v || ''));

export async function render(w, app, param = []) {
  if (!app.admin) { w.innerHTML = '<div class="kartu pad"><h2>Khusus admin</h2><p class="redup">Masuk dengan Pass Key admin untuk membuka halaman ini.</p><p><a href="#/beranda">← Beranda</a></p></div>'; return; }
  st.tab = TAB.some(t => t[0] === param[0]) ? param[0] : st.tab;
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Pengaturan <em>admin</em></h1>
      <div class="isian-bungkus" style="flex:0 1 280px"><label class="sr" for="adm-cari">Cari pengaturan</label><input id="adm-cari" class="isian" placeholder="Cari pengaturan…" value="${esc(st.q)}"></div></div>
    ${lingkunganUji ? '<p class="meta" style="margin:0">Kamu di <b>lingkungan uji</b>: perubahan di sini tidak memengaruhi DPI HUB yang dipakai staf.</p>' : ''}
    <div class="adm">
      <nav class="adm-rel" role="tablist" aria-label="Kategori pengaturan" aria-orientation="vertical">${TAB.map(([k, l, i, d]) => `<a role="tab" href="#/admin/${k}" id="adm-tab-${k}" aria-selected="${st.tab === k}" tabindex="${st.tab === k ? 0 : -1}">
        <span class="adm-ikon">${ikon(i, 18)}</span><span><b>${l}</b><span class="meta">${d}</span></span></a>`).join('')}</nav>
      <section class="adm-panel kartu" role="tabpanel" aria-labelledby="adm-tab-${st.tab}" id="adm-panel"><div class="kerangka" style="height:240px"></div></section>
    </div>`;
  // panah atas/bawah berpindah kategori (seperti menu gim)
  $('.adm-rel', w).addEventListener('keydown', e => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault(); const i = TAB.findIndex(t => t[0] === st.tab), n = TAB[(i + (e.key === 'ArrowDown' ? 1 : TAB.length - 1)) % TAB.length][0];
    location.hash = '#/admin/' + n; setTimeout(() => { const t = document.getElementById('adm-tab-' + n); if (t) t.focus(); }, 60);
  });
  $('#adm-cari', w).addEventListener('input', e => { st.q = e.target.value.trim().toLowerCase(); saring(w); });
  try { st.pengaturan = await api('daftarPengaturan'); } catch (e) { $('#adm-panel', w).innerHTML = `<p class="pad">${esc(e.message)}</p>`; return; }
  const panel = $('#adm-panel', w);
  const isi = { tampilan: panelTampilan, fitur: panelFitur, data: panelData, komunikasi: panelKomunikasi, akses: panelAkses, sistem: panelSistem }[st.tab];
  await isi(panel, app);
  saring(w);
}

// Pencarian: sembunyikan baris yang tidak cocok di panel aktif; bila kosong, beri petunjuk kategori lain yang memuatnya.
function saring(w) {
  const q = st.q, panel = $('#adm-panel', w); if (!panel) return;
  let ada = 0;
  $$('.adm-baris, .adm-blok', panel).forEach(b => { const cocok = !q || b.textContent.toLowerCase().includes(q); b.hidden = !cocok; if (cocok) ada++; });
  let p = $('#adm-kosong', panel);
  if (!p) { p = document.createElement('p'); p.id = 'adm-kosong'; p.className = 'meta pad'; panel.appendChild(p); }
  const lain = q && st.pengaturan ? [...new Set(st.pengaturan.baris.filter(x => (x.label + ' ' + x.kunci).toLowerCase().includes(q)).map(x => x.grup))].filter(g => g !== st.tab) : [];
  p.hidden = !q || ada > 0;
  p.innerHTML = `Tidak ada di kategori ini.${lain.length ? ' Coba ' + lain.map(g => `<a href="#/admin/${g}">${esc((TAB.find(t => t[0] === g) || [, g])[1])}</a>`).join(', ') + '.' : ''}`;
}

// ---------------------------------------------------------------- baris pengaturan generik
const def = k => (st.pengaturan.baris.find(x => x.kunci === k) || { kunci: k, label: k, jenis: 'teks', nilai: '' });
function barisPengaturan(k, opsi = {}) {
  const p = def(k), id = 'ps-' + k;
  const judul = opsi.judul || p.label, ket = opsi.ket || '';
  let kontrol;
  if (p.jenis === 'sakelar') kontrol = `<label class="sakelar-gim"><input type="checkbox" id="${id}" ${yaNilai(p.nilai) ? 'checked' : ''} aria-describedby="${id}-ket"><span class="rel" aria-hidden="true"><span class="kenop"></span></span><span class="teks-sakelar">${yaNilai(p.nilai) ? 'Menyala' : 'Mati'}</span></label>`;
  else if (p.jenis === 'panjang') kontrol = `<textarea id="${id}" class="isian" rows="3">${esc(p.nilai)}</textarea>`;
  else if (p.kunci === 'foto_masuk') kontrol = `<textarea id="${id}" class="isian" rows="3" placeholder="Satu tautan Google Drive per baris">${esc(String(p.nilai || '').split(', ').filter(Boolean).join('\n'))}</textarea>`;
  else kontrol = `<input id="${id}" class="isian" value="${esc(p.jenis === 'wa' && p.nilai ? '0' + String(p.nilai).slice(2) : p.nilai)}" ${p.jenis === 'angka' ? 'inputmode="numeric" style="max-width:120px"' : ''}>`;
  return `<form class="adm-baris${p.jenis === 'sakelar' ? ' sakelar-baris' : ''}" data-kunci="${esc(k)}" novalidate>
    <div class="adm-label"><label for="${id}">${esc(judul)}</label>${ket ? `<span class="meta" id="${id}-ket">${ket}</span>` : `<span id="${id}-ket" hidden></span>`}</div>
    <div class="isian-grup adm-kontrol" data-kolom="nilai">${kontrol}<span class="pesan-galat"></span>${p.jenis === 'sakelar' ? '' : '<button class="tombol-mini utama" type="submit" hidden>Simpan</button>'}</div></form>`;
}
function pasangBaris(wadah, app, setelah) {
  $$('.adm-baris[data-kunci]', wadah).forEach(f => {
    const el = f.querySelector('input, textarea'), kunci = f.dataset.kunci, tb = f.querySelector('[type=submit]');
    const simpan = async () => {
      bersihkanGalat(f);
      const sibuk = tb ? tombolSibuk(tb, 'Menyimpan…') : null;
      try {
        const r = await api('simpanPengaturan', { kunci, nilai: el.type === 'checkbox' ? (el.checked ? 'ya' : 'tidak') : el.value });
        const d = def(kunci); d.nilai = r.nilai;
        if (el.type === 'checkbox') f.querySelector('.teks-sakelar').textContent = el.checked ? 'Menyala' : 'Mati';
        else { el.value = kunci === 'foto_masuk' ? String(r.nilai || '').split(', ').filter(Boolean).join('\n') : /^62\d+$/.test(r.nilai) && /wa/.test(kunci) ? '0' + r.nilai.slice(2) : r.nilai; if (tb) tb.hidden = true; }
        sibuk ? sibuk.ok('Tersimpan') : null; tandaiTersimpan(f);
        await app.segarkanRef().catch(() => {}); perbaruiMenu(app);
        setelah && setelah(kunci, r.nilai);
      } catch (x) {
        if (sibuk) sibuk.gagal(); if (el.type === 'checkbox') el.checked = !el.checked;
        if (x instanceof GalatApi) tampilkanGalat(f, x.kolom || { nilai: x.message }, x.message); else toast(x.message, { galat: true });
      }
    };
    if (el.type === 'checkbox') el.addEventListener('change', simpan);
    else { el.addEventListener('input', () => { if (tb) tb.hidden = false; }); if (el.tagName === 'INPUT') el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); simpan(); } }); }
    f.addEventListener('submit', e => { e.preventDefault(); simpan(); });
  });
}
function tandaiTersimpan(el) { el.classList.remove('baru-simpan'); void el.offsetWidth; el.classList.add('baru-simpan'); }
/** Menu kiri ikut berubah saat sakelar modul diubah (tanpa muat ulang). */
function perbaruiMenu(app) { document.dispatchEvent(new CustomEvent('copm:menu-segar')); }
const judulBlok = (j, d) => `<div class="adm-kepala"><h2>${j}</h2>${d ? `<p class="meta">${d}</p>` : ''}</div>`;

// ---------------------------------------------------------------- Tampilan
async function panelTampilan(panel, app) {
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  panel.innerHTML = judulBlok('Tampilan', 'Yang dilihat semua orang saat membuka DPI HUB.') + `
    <div class="adm-baris"><div class="adm-label"><b>Animasi di perangkat ini</b><span class="meta">${tenang
      ? 'Perangkat ini meminta <b>kurangi gerak</b>, jadi semua animasi DPI HUB (aurora, halo, foto) sengaja diam. Untuk menyalakan: Ubuntu → Settings → Accessibility → <b>Animation Effects</b> nyala; Windows → Settings → Accessibility → Visual effects → <b>Animation effects</b> nyala; macOS → Accessibility → Display → <b>Reduce motion</b> mati. Lalu muat ulang halaman.'
      : 'Animasi menyala. Perangkat yang memilih "kurangi gerak" akan melihat versi diam.'}</span></div><span class="pil ${tenang ? 'kuning' : 'hijau'}">${tenang ? 'Diam (kurangi gerak)' : 'Bergerak'}</span></div>
    <div class="adm-blok" id="blok-foto"><div class="adm-label"><b>Foto halaman masuk</b><span class="meta">Pilih satu folder (atau beberapa foto) dari komputer. Foto diperkecil otomatis lalu tampil bergantian dengan gerak lembut. Tanpa batas jumlah. Jangan pakai foto mahasiswa tanpa izin.</span></div>
      <div class="chip-baris"><label class="tombol utama">${ikon('unggah', 16)} Pilih folder<input type="file" id="fm-folder" webkitdirectory directory multiple accept="image/*" hidden></label>
        <label class="tombol">${ikon('gambar', 16)} Pilih foto<input type="file" id="fm-berkas" multiple accept="image/jpeg,image/png,image/webp" hidden></label>
        <a class="tombol hantu" href="#/masuk/pratinjau" target="_blank" rel="noopener">Pratinjau halaman masuk ↗</a></div>
      <div id="fm-kemajuan" class="fm-kemajuan" hidden><div class="bar"><span></span></div><span class="meta" id="fm-teks"></span></div>
      <div id="fm-galeri" class="fm-galeri"><div class="kerangka" style="height:110px"></div></div></div>
    ${barisPengaturan('foto_masuk_detik', { judul: 'Lama satu foto tampil', ket: 'Detik, 4–30. Bawaan 8.' })}
    ${barisPengaturan('salam', { judul: 'Salam', ket: 'Muncul di halaman masuk, mis. "Assalamualaikum, selamat datang di".' })}
    <details class="adm-blok adm-lama"><summary class="kecil">Cara lama: tautan Google Drive</summary>${barisPengaturan('foto_masuk', { judul: 'Tautan foto Google Drive', ket: 'Hanya bila foto belum diunggah di atas. Tiap foto harus dibagikan "siapa saja yang punya link".' })}</details>`;
  pasangBaris(panel, app);
  const galeri = $('#fm-galeri', panel);
  const muatGaleri = async () => {
    let d; try { d = await api('daftarFotoMasuk'); } catch (e) { galeri.innerHTML = `<p class="meta">${esc(e.message)}</p>`; return; }
    galeri.innerHTML = d.foto.length ? `<div class="fm-kepala meta"><span>${d.foto.length} foto · ${d.foto.filter(f => f.aktif === 'ya').length} tampil</span>
        <button type="button" class="tombol-mini" id="fm-pilih-semua">Pilih semua</button><button type="button" class="tombol-mini" data-fm="tampil" disabled>Tampilkan</button><button type="button" class="tombol-mini" data-fm="sembunyi" disabled>Sembunyikan</button><button type="button" class="tombol-mini batal" data-fm="hapus" disabled>Hapus</button></div>
      <div class="fm-grid">${d.foto.map(f => `<label class="fm-ubin${f.aktif === 'ya' ? '' : ' mati'}" title="${esc(f.nama)} · ${Math.round(Number(f.ukuran) / 1024)} KB"><input type="checkbox" data-id="${esc(f.id)}"><img loading="lazy" alt="${esc(f.nama)}" src="${esc(urlFoto(f.id))}">${f.aktif === 'ya' ? '' : '<span class="fm-lencana">disembunyikan</span>'}</label>`).join('')}</div>`
      : '<p class="meta" style="margin:0">Belum ada foto. Halaman masuk memakai latar aurora.</p>';
    $$('.fm-grid img', galeri).forEach(i => i.addEventListener('error', () => { i.style.opacity = '.25'; }));
    const pilihan = () => $$('.fm-grid input:checked', galeri).map(c => c.dataset.id);
    const segarTombol = () => $$('[data-fm]', galeri).forEach(b => { b.disabled = !pilihan().length; });
    $$('.fm-grid input', galeri).forEach(c => c.onchange = segarTombol);
    const ps = $('#fm-pilih-semua', galeri); if (ps) ps.onclick = () => { const semua = $$('.fm-grid input', galeri), nyala = semua.some(c => !c.checked); semua.forEach(c => { c.checked = nyala; }); segarTombol(); };
    $$('[data-fm]', galeri).forEach(b => b.onclick = async () => {
      const ids = pilihan(); if (!ids.length) return;
      if (b.dataset.fm === 'hapus' && !(await konfirmasi(`Hapus ${ids.length} foto?`, 'Foto dihapus dari DPI HUB (berkas asli di komputermu tidak terpengaruh).', 'Hapus', true))) return;
      try { await api('aturFotoMasuk', b.dataset.fm === 'hapus' ? { ids, hapus: true } : { ids, aktif: b.dataset.fm === 'tampil' ? 'ya' : 'tidak' }); toast(`${ids.length} foto diperbarui.`); await app.segarkanRef().catch(() => {}); muatGaleri(); }
      catch (e) { toast(e.message, { galat: true }); }
    });
  };
  const unggah = async daftar => {
    const foto = [...daftar].filter(f => /^image\/(jpeg|png|webp)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name)).sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'id', { numeric: true }));
    const lewati = daftar.length - foto.length;
    if (!foto.length) { toast(`Tidak ada foto JPG/PNG/WEBP${lewati ? ` (${lewati} berkas lain dilewati, mis. HEIC/video)` : ''}.`, { galat: true }); return; }
    const k = $('#fm-kemajuan', panel), bar = $('.bar span', k), teks = $('#fm-teks', k);
    k.hidden = false; let ok = 0, gagal = [];
    for (let i = 0; i < foto.length; i++) {
      teks.textContent = `Mengunggah ${i + 1} dari ${foto.length}: ${foto[i].name}`; bar.style.transform = `scaleX(${i / foto.length})`;
      try { const h = await perkecil(foto[i]); await api('simpanFotoMasuk', { nama: foto[i].name, ...h }); ok++; }
      catch (e) { gagal.push(`${foto[i].name}: ${e.message}`); }
    }
    bar.style.transform = 'scaleX(1)';
    teks.textContent = `${ok} foto terunggah${gagal.length ? `, ${gagal.length} gagal` : ''}${lewati ? `, ${lewati} berkas bukan foto dilewati` : ''}.`;
    if (gagal.length) toast(gagal.slice(0, 3).join(' · '), { galat: true, lama: 9000 }); else toast(`${ok} foto siap tampil di halaman masuk.`);
    await app.segarkanRef().catch(() => {}); muatGaleri();
  };
  $('#fm-folder', panel).onchange = e => { if (e.target.files.length) unggah(e.target.files); e.target.value = ''; };
  $('#fm-berkas', panel).onchange = e => { if (e.target.files.length) unggah(e.target.files); e.target.value = ''; };
  muatGaleri();
}
/** Perkecil di browser: sisi terpanjang ≤ 1920 px, WebP (atau JPEG bila WebP tak didukung), target ≤ 600 KB. */
async function perkecil(berkas) {
  const bmp = await createImageBitmap(berkas, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bmp) throw new Error('Foto tidak bisa dibaca');
  let maks = 1920, kualitas = 0.82, hasil;
  for (let coba = 0; coba < 5; coba++) {
    const s = Math.min(1, maks / Math.max(bmp.width, bmp.height)), lebar = Math.round(bmp.width * s), tinggi = Math.round(bmp.height * s);
    const c = document.createElement('canvas'); c.width = lebar; c.height = tinggi;
    c.getContext('2d').drawImage(bmp, 0, 0, lebar, tinggi);
    let isi = c.toDataURL('image/webp', kualitas);
    if (!isi.startsWith('data:image/webp')) isi = c.toDataURL('image/jpeg', kualitas);
    hasil = { isi, lebar, tinggi };
    if (isi.length * 0.75 <= 600 * 1024) break;
    kualitas -= 0.12; maks = Math.round(maks * 0.85);
  }
  bmp.close && bmp.close();
  return hasil;
}

// ---------------------------------------------------------------- Fitur
async function panelFitur(panel, app) {
  panel.innerHTML = judulBlok('Fitur', 'Nyalakan hanya yang dipakai. Fitur yang dimatikan tersembunyi, datanya tetap aman dan muncul lagi saat dinyalakan.') + `
    ${barisPengaturan('modul_dana', { judul: 'Kegiatan & Dana', ket: 'Pengajuan dana internal (Ready/Done), kegiatan, dan kebutuhan surat kegiatan. Hanya terlihat bila masuk dengan Pass Key.' })}
    ${barisPengaturan('modul_program', { judul: 'Hibah EQUITY', ket: 'Usulan → seleksi → SK & kontrak → termin → luaran. Di produksi tetap mati sampai pimpinan menyetujui.' })}
    <div class="adm-pemisah"><b class="kecil">Disembunyikan</b><span class="meta">Hasil audit: manfaatnya sudah ada di fitur lain atau fondasinya belum kuat.</span></div>
    ${barisPengaturan('fitur_keperluan', { judul: 'Keperluan kegiatan', ket: 'Daftar ruang/konsumsi/transport per kegiatan. Tumpang tindih dengan rincian Pengajuan dana dan centang kebutuhan surat.' })}
    ${barisPengaturan('fitur_tautan_cepat', { judul: 'Tautan cepat di Beranda', ket: 'Isinya warisan v1.5 dan belum bisa diubah dari aplikasi. Menu samping dan Cari semua (Ctrl K) sudah menggantikannya.' })}`;
  pasangBaris(panel, app);
}

// ---------------------------------------------------------------- Data
async function panelData(panel, app) {
  panel.innerHTML = judulBlok('Data', 'Daftar pilihan yang dipakai di formulir. Perubahan langsung berlaku untuk semua pengguna.') + `
    <div class="adm-blok" id="blok-rka"><div class="adm-label"><b>Kode RKA</b><span class="meta">Muncul sebagai pilihan berwarna di Pengajuan dana. Kode yang sudah dipakai di baris lama tetap tersimpan.</span></div><div id="rka-editor"></div></div>
    <div class="adm-blok" id="blok-eko"><div class="adm-label"><b>Ekosistem / tim</b><span class="meta">Dipakai untuk filter Antrean/Arsip dan rekap. Mengganti nama ekosistem ikut memperbarui pengguna dan agendanya.</span></div><div id="eko-editor"></div></div>
    <div class="adm-blok" id="blok-staf"><div class="adm-label"><b>Nama staf & ekosistem</b><span class="meta">Ubah langsung di tabel lalu klik Simpan perubahan. Mengganti nama lengkap mengeluarkan sesi orang itu; nama di riwayat lama tidak berubah. WA, peran, dan Pass Key ada di <a href="#/pengguna">Kelola pengguna</a>.</span></div><div id="staf-editor"><div class="kerangka" style="height:120px"></div></div></div>
    ${barisPengaturan('pemakai_nomor', { judul: 'Pilihan "Nama Pemakai" nomor surat', ket: 'Pisah koma. Dipakai saat mencatat nomor terpakai manual.' })}
    ${barisPengaturan('jatah_nomor_harian', { judul: 'Jatah nomor surat per hari' })}
    ${barisPengaturan('batas_unggah_mb', { judul: 'Batas ukuran unggah (MB)' })}`;
  pasangBaris(panel, app);
  editorRka($('#rka-editor', panel), app);
  editorEkosistem($('#eko-editor', panel), app, () => editorStaf($('#staf-editor', panel), app));
  editorStaf($('#staf-editor', panel), app);
}
function editorRka(wadah, app) {
  const warna = st.pengaturan.warnaRka || [];
  let baris = bacaRka(def('rka_daftar').nilai);
  const gambar = () => {
    wadah.innerHTML = `<div class="rka-tabel">${baris.map((r, i) => `<div class="rka-baris" data-i="${i}">
        <input class="isian" aria-label="Kode RKA ${i + 1}" data-f="kode" value="${esc(r.kode)}" placeholder="A1.009.01" style="max-width:130px">
        <input class="isian" aria-label="Nama RKA ${i + 1}" data-f="nama" value="${esc(r.nama)}" placeholder="Program Mobility">
        <select class="isian" aria-label="Warna RKA ${i + 1}" data-f="warna" style="max-width:150px">${warna.map(x => `<option ${x === r.warna ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <span class="rka-pratinjau">${r.kode ? `<span class="chip-rka rka-${esc(r.warna)}">${esc(r.kode)} (${esc(r.nama)})</span>` : ''}</span>
        <button type="button" class="tombol-mini batal" data-hapus="${i}" aria-label="Hapus baris ${i + 1}">${ikon('tutup', 12)}</button></div>`).join('')}</div>
      <div class="chip-baris" style="margin-top:8px"><button type="button" class="tombol-mini" id="rka-tambah">${ikon('tambah', 12)} Tambah kode</button><span style="flex:1"></span>
        <span class="isian-grup" data-kolom="nilai" style="display:contents"><span class="pesan-galat"></span></span><button type="button" class="tombol-mini utama" id="rka-simpan">Simpan kode RKA</button></div>`;
    $$('.rka-baris', wadah).forEach(b => b.oninput = b.onchange = e => {
      const i = Number(b.dataset.i), f = e.target.dataset.f; if (!f) return;
      baris[i][f] = e.target.value; const r = baris[i];
      $('.rka-pratinjau', b).innerHTML = r.kode ? `<span class="chip-rka rka-${esc(r.warna)}">${esc(r.kode)} (${esc(r.nama)})</span>` : '';
    });
    $$('[data-hapus]', wadah).forEach(b => b.onclick = () => { baris.splice(Number(b.dataset.hapus), 1); gambar(); });
    $('#rka-tambah', wadah).onclick = () => { baris.push({ kode: '', nama: '', warna: 'abu' }); gambar(); const k = $$('[data-f="kode"]', wadah).pop(); k && k.focus(); };
    $('#rka-simpan', wadah).onclick = async e => {
      const sibuk = tombolSibuk(e.currentTarget, 'Menyimpan…'); bersihkanGalat(wadah);
      try {
        const r = await api('simpanPengaturan', { kunci: 'rka_daftar', nilai: baris.filter(x => x.kode.trim()).map(x => `${x.kode} | ${x.nama} | ${x.warna}`).join('\n') });
        def('rka_daftar').nilai = r.nilai; baris = bacaRka(r.nilai); sibuk.ok('Tersimpan'); await app.segarkanRef().catch(() => {}); gambar(); tandaiTersimpan(wadah.closest('.adm-blok'));
      } catch (x) { sibuk.gagal(); if (x instanceof GalatApi) tampilkanGalat(wadah, { nilai: x.message }, x.message); else toast(x.message, { galat: true }); }
    };
  };
  gambar();
}
function editorEkosistem(wadah, app, setelah) {
  const gambar = () => {
    const daftar = daftarEkosistem(app), pakai = {};
    ((app.ref && app.ref.pengguna) || []).forEach(u => { if (u.ekosistem) pakai[u.ekosistem] = (pakai[u.ekosistem] || 0) + 1; });
    wadah.innerHTML = `<div class="eko-daftar">${daftar.map(e => `<span class="eko-chip"><b>${esc(e)}</b><span class="meta">${pakai[e] || 0} orang</span>
        <button type="button" class="tombol-mini" data-ganti="${esc(e)}" aria-label="Ganti nama ${esc(e)}">${ikon('pena', 12)}</button><button type="button" class="tombol-mini batal" data-buang="${esc(e)}" aria-label="Hapus ${esc(e)}">${ikon('tutup', 12)}</button></span>`).join('') || '<span class="meta">Belum ada ekosistem.</span>'}</div>
      <form class="chip-baris" id="eko-tambah" style="margin-top:8px" novalidate><label class="sr" for="eko-baru">Ekosistem baru</label><input id="eko-baru" class="isian" placeholder="Mis. Mobility, Kerja Sama, Admisi" style="max-width:280px"><button class="tombol-mini utama" type="submit">${ikon('tambah', 12)} Tambah</button></form>`;
    $('#eko-tambah', wadah).onsubmit = async e => {
      e.preventDefault(); const v = $('#eko-baru', wadah).value.trim(); if (!v) return;
      try { await api('simpanPengaturan', { kunci: 'ekosistem_daftar', nilai: [...daftar, v].join(', ') }); await app.segarkanRef(); gambar(); setelah(); toast(`Ekosistem "${v}" ditambahkan.`); }
      catch (x) { toast(x.message, { galat: true }); }
    };
    $$('[data-ganti]', wadah).forEach(b => b.onclick = async () => {
      const lama = b.dataset.ganti, chip = b.closest('.eko-chip');
      chip.innerHTML = `<input class="isian" value="${esc(lama)}" aria-label="Nama baru untuk ${esc(lama)}" style="width:180px"><button type="button" class="tombol-mini utama">Simpan</button><button type="button" class="tombol-mini hantu">Batal</button>`;
      const i = chip.querySelector('input'); i.focus(); i.select();
      const [ok, batal] = chip.querySelectorAll('button');
      batal.onclick = gambar;
      const kirim = async () => { const baru = i.value.trim(); if (!baru || baru === lama) return gambar();
        try { await api('gantiEkosistem', { lama, baru }); await app.segarkanRef(); gambar(); setelah(); toast(`"${lama}" → "${baru}" (pengguna & agenda ikut diperbarui).`); } catch (x) { toast(x.message, { galat: true }); } };
      ok.onclick = kirim; i.onkeydown = e => { if (e.key === 'Enter') kirim(); if (e.key === 'Escape') gambar(); };
    });
    $$('[data-buang]', wadah).forEach(b => b.onclick = async () => {
      const e = b.dataset.buang;
      if (!(await konfirmasi(`Hapus ekosistem "${e}"?`, `${pakai[e] || 0} pengguna dengan ekosistem ini menjadi tanpa ekosistem.`, 'Hapus', true))) return;
      try { await api('gantiEkosistem', { lama: e, baru: '' }); await app.segarkanRef(); gambar(); setelah(); toast(`Ekosistem "${e}" dihapus.`); } catch (x) { toast(x.message, { galat: true }); }
    });
  };
  gambar();
}
async function editorStaf(wadah, app) {
  let d; try { d = await api('daftarPengguna'); } catch (e) { wadah.innerHTML = `<p class="meta">${esc(e.message)}</p>`; return; }
  const eko = daftarEkosistem(app), ubah = new Map();
  wadah.innerHTML = `<div class="gulir-x"><table class="tabel tabel-staf"><thead><tr><th>Nama lengkap</th><th>Panggilan</th><th>Ekosistem</th><th>Peran</th></tr></thead><tbody>
    ${d.pengguna.filter(u => u.aktif).map(u => `<tr data-id="${esc(u.id)}"><td><div class="isian-grup" data-kolom="nama_${esc(u.id)}"><input class="isian" data-f="nama" value="${esc(u.nama)}" aria-label="Nama lengkap ${esc(u.nama)}"><span class="pesan-galat"></span></div></td>
      <td><input class="isian" data-f="nama_panggilan" value="${esc(u.nama_panggilan || '')}" maxlength="20" aria-label="Panggilan ${esc(u.nama)}" style="max-width:140px"></td>
      <td><select class="isian" data-f="ekosistem" aria-label="Ekosistem ${esc(u.nama)}"><option value="">—</option>${[...new Set([...eko, u.ekosistem].filter(Boolean))].map(e => `<option ${e === u.ekosistem ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></td>
      <td class="meta">${esc(({ admin: 'Admin', pimpinan: 'Pimpinan', keuangan: 'Keuangan' })[u.peran] || 'Staf')}</td></tr>`).join('')}</tbody></table></div>
    <div class="chip-baris" style="margin-top:8px;justify-content:flex-end"><span class="meta" id="staf-n"></span><button type="button" class="tombol-mini utama" id="staf-simpan" disabled>Simpan perubahan</button></div>`;
  const tb = $('#staf-simpan', wadah);
  $$('tr[data-id]', wadah).forEach(tr => tr.oninput = tr.onchange = e => {
    const f = e.target.dataset.f; if (!f) return;
    const b = ubah.get(tr.dataset.id) || { id: tr.dataset.id }; b[f] = e.target.value; ubah.set(tr.dataset.id, b);
    tr.classList.add('diubah'); tb.disabled = false; $('#staf-n', wadah).textContent = `${ubah.size} baris diubah`;
  });
  tb.onclick = async () => {
    const sibuk = tombolSibuk(tb, 'Menyimpan…'); bersihkanGalat(wadah);
    try { const r = await api('ubahProfilMassal', { baris: [...ubah.values()] }); sibuk.ok('Tersimpan'); toast(`${r.diubah} pengguna diperbarui.`); await app.segarkanRef().catch(() => {}); editorStaf(wadah, app); }
    catch (x) { sibuk.gagal(); if (x instanceof GalatApi && x.kolom) tampilkanGalat(wadah, x.kolom, x.message); else toast(x.message, { galat: true }); }
  };
}

// ---------------------------------------------------------------- Komunikasi
async function panelKomunikasi(panel, app) {
  panel.innerHTML = judulBlok('Komunikasi', 'Nomor WhatsApp, teks pesan, dan tautan luar. {hari}, {tanggal}, {nama} diganti otomatis.') +
    ['eoffice_url', 'folder_template_url', 'wa_admin_nomor', 'wa_admin_nomor_teks', 'wa_nomor_surat', 'wa_nomor_surat_teks', 'template_wa_selesai'].map(k => barisPengaturan(k)).join('');
  pasangBaris(panel, app);
}

// ---------------------------------------------------------------- Akses
async function panelAkses(panel, app) {
  panel.innerHTML = judulBlok('Akses', 'Siapa bisa masuk dan melakukan apa.') + `
    <a class="adm-baris adm-tautan" href="#/pengguna"><div class="adm-label"><b>Kelola pengguna</b><span class="meta">Tambah orang, peran (admin/staf/pimpinan/keuangan), WA, Pass Key awal, akses tambahan per orang.</span></div><span class="tombol-mini">Buka →</span></a>
    <a class="adm-baris adm-tautan" href="#/pengguna"><div class="adm-label"><b>Pass Key wajib & izin per peran</b><span class="meta">Di bagian Keamanan halaman Kelola pengguna.</span></div><span class="tombol-mini">Buka →</span></a>
    <a class="adm-baris adm-tautan" href="#/ajukan/surat/catat"><div class="adm-label"><b>Catat surat atas nama</b><span class="meta">Untuk permintaan lewat WA/email/lisan.</span></div><span class="tombol-mini">Buka →</span></a>
    <a class="adm-baris adm-tautan" href="#/ajukan/desain/catat"><div class="adm-label"><b>Catat desain atas nama</b><span class="meta">Sama, untuk desain.</span></div><span class="tombol-mini">Buka →</span></a>
    <div class="adm-baris" id="akses-ringkas"><div class="adm-label"><b>Ringkasan</b><span class="meta" id="akses-teks">Memuat…</span></div></div>`;
  try {
    const d = await api('daftarPengguna'), aktif = d.pengguna.filter(u => u.aktif), tanpa = aktif.filter(u => !u.punya_passkey);
    $('#akses-teks', panel).innerHTML = `${aktif.length} pengguna aktif · Pass Key wajib <b>${d.wajib_passkey ? 'menyala' : 'mati'}</b>${tanpa.length ? ` · belum punya Pass Key: ${tanpa.map(u => esc(u.nama_panggilan || u.nama)).join(', ')}` : ' · semua sudah punya Pass Key'}`;
  } catch (e) { $('#akses-teks', panel).textContent = e.message; }
}

// ---------------------------------------------------------------- Sistem
async function panelSistem(panel, app) {
  panel.innerHTML = judulBlok('Sistem', 'Sinkron dengan Google Sheet, rekap, dan catatan galat.') + `
    <div class="adm-baris"><div class="adm-label"><b>Sinkronkan sekarang</b><span class="meta">Sekaligus: sheet nomor surat, sheet PENGAJUAN DANA (tab per bulan), sheet KEBUTUHAN SURAT Keuangan (tab tahun), lalu cermin data ke Sheet. Tanpa menunggu jadwal otomatis (5–10 menit). Butuh jembatan Apps Script DPI HUB 2.0.</span><span class="meta" id="sinkron-status"></span></div>
      <button type="button" class="tombol utama" id="btn-sinkron">${ikon('sinkron', 16)} Sinkronkan</button></div>
    <div class="adm-baris"><div class="adm-label"><b>Rekap bulanan (.xlsx)</b><span class="meta">Semua pengajuan satu bulan, satu tab per ekosistem.</span></div>
      <div class="chip-baris"><label class="sr" for="r-bulan">Bulan rekap</label><input id="r-bulan" type="month" class="isian" style="width:auto" value="${hariIni().slice(0, 7)}"><button class="tombol" id="btn-rekap">${ikon('unduh', 16)} Unduh</button></div></div>
    <div class="adm-baris"><div class="adm-label"><b>Status sistem</b><span class="meta" id="status-sistem">Versi, jumlah data, cermin & cadangan terakhir.</span></div><button type="button" class="tombol" id="btn-status">Periksa</button></div>
    <div class="adm-blok"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><div class="adm-label" style="flex:1"><b>Log galat</b><span class="meta">Galat server dan browser (maks. 500 terbaru). Salin lalu kirim ke chat saat melapor masalah.</span></div>
      <button class="tombol-mini" id="galat-muat">Muat</button><button class="tombol-mini" id="galat-salin">${ikon('salin', 14)} Salin semua</button><button class="tombol-mini batal" id="galat-bersih">Bersihkan</button></div>
      <div id="galat-daftar" class="galat-daftar meta">Klik Muat untuk melihat.</div></div>`;
  const statusSinkron = async () => {
    try { const s = await api('statusSistem'); let n = {}; try { n = JSON.parse(s.meta.sinkron_nomor || '{}'); } catch (e) {}
      const rin = (k, label, f) => { let x = {}; try { x = JSON.parse(s.meta[k] || '{}'); } catch (e) {} return x.waktu ? `<br>${label}: ${esc(fTanggalWaktu(x.waktu))} · ${x.ok ? f(x) : '<b>gagal</b> · ' + esc(x.pesan || '')}${x.mode ? ` · mode ${esc(x.mode)}` : ''}` : `<br>${label}: belum pernah`; };
      const tambahan = rin('sinkron_dana', 'Dana', x => `${x.dibaca} baris dibaca, ${x.baru} baru, ${x.diperbarui} diperbarui${x.terkunci ? `, ${x.terkunci} tab terkunci dilewati` : ''}${x.ditulis || x.ditambah ? `, ${x.ditulis} ditulis & ${x.ditambah} ditambah ke sheet` : ''}${x.bentrok ? `, ${x.bentrok} bentrok` : ''}`)
        + rin('sinkron_surat', 'Kebutuhan surat', x => `${x.dibaca} baris dibaca, ${x.baru} baru, ${x.diperbarui} diperbarui${x.ditulis ? `, ${x.ditulis} ditulis ke sheet` : ''}${x.bentrok ? `, ${x.bentrok} bentrok` : ''}`);
      $('#sinkron-status', panel).innerHTML = (n.waktu ? `Terakhir: ${esc(fTanggalWaktu(n.waktu))} · ${n.ok ? 'berhasil' : '<b>gagal</b>'}${n.ok ? ` · ${n.baru || 0} nomor baru, ${n.diperbarui || 0} diperbarui${n.ditulis ? `, ${n.ditulis} ditulis ke sheet` : ''}` : ' · ' + esc(n.pesan || '')}` : 'Nomor: belum pernah tercatat.') + tambahan;
      $('#status-sistem', panel).innerHTML = `Versi ${esc(s.versi)} · ${Object.entries(s.jumlah).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}<br>Cermin Sheet terakhir: ${esc(s.meta.cermin_terakhir || '—')} · Cadangan terakhir: ${esc(s.meta.cadangan_terakhir || '—')}`;
    } catch (e) { $('#sinkron-status', panel).textContent = e.message; }
  };
  statusSinkron();
  $('#btn-status', panel).onclick = statusSinkron;
  $('#btn-sinkron', panel).onclick = async e => {
    const sibuk = tombolSibuk(e.currentTarget, 'Menyinkronkan… (bisa ±1 menit)');
    try {
      const r = await sinkronSekarang(), n = r.nomor || {};
      sibuk.ok('Selesai');
      const ok = x => !x || typeof x === 'string' || x.ok;
      const ring = (x, label) => typeof x === 'string' ? `${label}: ${x}` : x ? `${label}: ${x.ok ? `${x.baru || 0} baru, ${x.diperbarui || 0} diperbarui${x.terkunci ? `, ${x.terkunci} tab terkunci dilewati` : ''}${x.ditulis ? `, ${x.ditulis} ditulis` : ''}` : 'gagal (' + x.pesan + ')'}` : '';
      toast(['Sinkron selesai.', ring(n, 'Nomor'), ring(r.dana, 'Dana'), ring(r.surat, 'Kebutuhan surat')].filter(Boolean).join(' · '), { galat: !(ok(n) && ok(r.dana) && ok(r.surat)), lama: 12000 });
      await app.segarkanRef().catch(() => {}); document.dispatchEvent(new CustomEvent('copm:data-berubah')); statusSinkron();
    } catch (x) { sibuk.gagal(); toast(x.message, { galat: true, lama: 9000 }); }
  };
  $('#btn-rekap', panel).onclick = async e => {
    const sibuk = tombolSibuk(e.currentTarget, 'Menyiapkan…');
    try {
      const bulan = $('#r-bulan', panel).value, d = await api('dataRekap', { bulan });
      await muatSkrip('vendor/xlsx.full.min.js');
      const X = window.XLSX, wb = X.utils.book_new();
      const kolom = ['Tanggal masuk', 'Tiket', 'Nomor surat', 'Perihal', 'Jenis', 'Jenis E-Office', 'Sifat', 'Pemohon', 'Ekosistem', 'Sumber', 'Prioritas', 'Status', 'Tanggal selesai', 'Lama (hari)'];
      const baris = x => [x.dibuat_pada.slice(0, 10), x.tiket, x.nomor_surat, x.perihal, x.jenis, x.kategori, x.sifat, x.pemohon, x.ekosistem, x.sumber, x.prioritas, x.status + (x.substatus ? ' / ' + x.substatus : ''), (x.selesai_pada || '').slice(0, 10),
        x.selesai_pada ? Math.max(0, Math.round((new Date(x.selesai_pada) - new Date(x.dibuat_pada)) / 864e5 * 10) / 10) : ''];
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([kolom, ...d.baris.map(baris)]), 'Gabungan');
      [...new Set(d.baris.map(x => x.ekosistem))].sort().forEach(ek => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([kolom, ...d.baris.filter(x => x.ekosistem === ek).map(baris)]), String(ek).slice(0, 31)));
      const [y, m] = bulan.split('-');
      X.writeFile(wb, `Rekap DPI HUB ${BULAN_P[Number(m) - 1]} ${y}.xlsx`);
      sibuk.ok('Terunduh'); toast(`${d.baris.length} pengajuan direkap`);
    } catch (x) { sibuk.gagal(); toast(x.message, { galat: true }); }
  };
  let galat = [];
  const teksGalat = () => galat.map(g => `[${g.waktu}] ${g.sumber}${g.pengguna ? ' · ' + g.pengguna : ''}${g.versi ? ' · v' + g.versi : ''} · ${g.halaman}\n${g.pesan}${g.detail ? '\n' + g.detail : ''}`).join('\n\n');
  $('#galat-muat', panel).onclick = async () => {
    try { galat = (await api('daftarGalat')).baris;
      $('#galat-daftar', panel).innerHTML = galat.length ? galat.map(g => `<details><summary><b>${esc(g.waktu.slice(5, 16).replace('T', ' '))}</b> · ${esc(g.sumber)} · ${esc(g.pesan.slice(0, 120))}</summary><pre>${esc(g.halaman + (g.pengguna ? ' · ' + g.pengguna : '') + (g.versi ? ' · v' + g.versi : '') + '\n' + g.pesan + '\n' + g.detail)}</pre></details>`).join('') : 'Tidak ada galat. 👍';
    } catch (e) { $('#galat-daftar', panel).textContent = e.message; } };
  $('#galat-salin', panel).onclick = e => { if (!galat.length) return toast('Muat dulu, atau belum ada galat.', { ok: false }); salin(teksGalat(), `${galat.length} galat tersalin`, e.currentTarget); };
  $('#galat-bersih', panel).onclick = async () => { if (!(await konfirmasi('Bersihkan log galat?', 'Semua catatan galat dihapus. Salin dulu bila perlu.', 'Bersihkan', true))) return; try { await api('bersihkanGalat'); galat = []; $('#galat-daftar', panel).textContent = 'Log galat dibersihkan.'; toast('Log galat dibersihkan.'); } catch (x) { toast(x.message, { galat: true }); } };
}
function muatSkrip(src) {
  return new Promise((ok, gagal) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Pustaka gagal dimuat.')); document.head.appendChild(s); });
}
