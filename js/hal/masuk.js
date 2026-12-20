import { api, demo, GalatApi, urlFoto } from '../api.js';
import { esc, $, tampilkanGalat, bersihkanGalat, toast, tombolSibuk } from '../ui.js';
import { setelahMasuk } from '../app.js';
import { VERSI_WEB } from '../config.js';

export async function render(w, app, param = []) {
  const pratinjau = param[0] === 'pratinjau';
  const pengguna = ((app.ref && app.ref.pengguna) || []).filter(u => u.aktif);
  const terakhir = localStorage.getItem('copm_nama_terakhir') || '';
  let i = 0; const urut = () => `--i:${i++}`;
  // v3.4: foto layar penuh. Sumber: unggahan admin (tabel foto_masuk, tanpa batas) + cara lama (tautan Drive / web/img/kegiatan/).
  const pf = (app.ref && app.ref.pengaturan) || {};
  const lama = String(pf.foto_masuk || '').split(',').map(x => x.trim()).filter(x => /^[\w.-]+\.(webp|jpe?g|png)$/i.test(x) || /^https:\/\/drive\.google\.com\/thumbnail\?id=[\w-]+&sz=w\d+$/.test(x))
    .map(x => /^https:/.test(x) ? x.replace(/sz=w\d+$/, 'sz=w1920') : 'img/kegiatan/' + x);
  const foto = [...((app.ref && app.ref.fotoMasuk) || []).map(urlFoto).filter(Boolean), ...lama];
  const detik = Math.min(30, Math.max(4, Number(pf.foto_masuk_detik) || 8));
  w.innerHTML = `<div class="masuk-latar${foto.length ? ' mode-foto' : ''}">
    ${pratinjau ? '<p class="pita-pratinjau" role="status">Pratinjau halaman masuk · tombol Masuk dimatikan · tutup tab ini untuk kembali</p>' : ''}
    ${foto.length ? mozaik() : ''}
    <div class="aurora" aria-hidden="true"><span class="a1"></span><span class="a2"></span><span class="a3"></span></div>
    <div class="kilau-garis" aria-hidden="true"></div>
    <form class="kartu-masuk" novalidate>
      <div class="isi">
        <div class="masuk-kepala masuk-anak" style="${urut()}"><span class="emblem-bungkus"><img src="img/emblem.webp" alt="Emblem IPB" width="52" height="52"></span><span class="meta">v${VERSI_WEB.split('.').slice(0, 2).join('.')}${demo() ? ' · demo' : ''}</span></div>
        <h1 class="masuk-anak" style="${urut()};font-size:34px">Surat &amp; desain,<br>satu <em>pintu</em> untuk <em>DPI</em>.</h1>
        <p class="redup masuk-anak" style="${urut()};margin:0">${esc((app.ref && app.ref.pengaturan.salam) || 'Selamat datang di')} DPI HUB. Ajukan, pantau, dan terima hasilnya di satu tempat.</p>
        <div class="isian-grup masuk-anak" style="${urut()}" data-kolom="nama"><label for="nama">Nama</label>
          <select id="nama" class="isian" required><option value="">Pilih nama…</option>${pengguna.map(u => `<option ${u.nama === terakhir ? 'selected' : ''} value="${esc(u.nama)}" data-pk="${u.pakai_passkey ? 1 : 0}">${esc(u.nama)}</option>`).join('')}</select>
          <span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="passkey" hidden><label for="pk">Pass Key</label>
          <input id="pk" class="isian" type="password" autocomplete="current-password"><span class="pesan-galat"></span></div>
        <button class="tombol utama besar masuk-anak tombol-masuk" style="${urut()}" type="submit">Masuk</button>
        <p class="meta masuk-anak" style="${urut()};margin:0;text-align:center">Staf tanpa Pass Key cukup pilih nama. Pass Key bisa diatur di menu Lainnya → Akun.</p>
        ${!pengguna.length ? '<p class="pil kuning" style="white-space:normal">Daftar nama belum termuat. Periksa internet lalu muat ulang.</p>' : ''}
      </div></form></div>`;
  if (foto.length) putarUbin(w, foto, detik);
  const f = w.querySelector('form'), sel = $('#nama', f), gPk = f.querySelector('[data-kolom="passkey"]');
  if (pratinjau) { const t = f.querySelector('[type=submit]'); t.disabled = true; t.textContent = 'Masuk (pratinjau)'; }
  const segar = () => { const o = sel.selectedOptions[0]; gPk.hidden = !(o && o.dataset.pk === '1'); };
  sel.addEventListener('change', () => { segar(); if (!gPk.hidden) $('#pk', f).focus(); });
  segar();
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (pratinjau) return;
    bersihkanGalat(f);
    if (!sel.value) return tampilkanGalat(f, { nama: 'Pilih nama dari daftar.' });
    const sibuk = tombolSibuk(f.querySelector('[type=submit]'), 'Memeriksa…');
    try {
      const r = await api('masuk', { nama: sel.value, passkey: $('#pk', f).value });
      localStorage.setItem('copm_nama_terakhir', r.nama);
      await setelahMasuk({ nama: r.nama, peran: r.peran, token: r.token || '', wa: r.wa });
      toast('Selamat datang, ' + ((((app.ref && app.ref.pengguna) || []).find(u => u.nama === r.nama) || {}).nama_panggilan || r.nama.split(' ')[0]) + '.');
    } catch (err) {
      sibuk.gagal();
      if (err instanceof GalatApi) tampilkanGalat(f, err.kolom, err.message); else throw err;
    }
  });
}

/* v3.4.1: foto dalam ubin kecil di kiri & kanan kartu (latar tetap aurora gradien). Tiap ubin melayang dan berganti foto
 * dengan iramanya sendiri; tepi luar kelompok memudar ke latar supaya menyatu. Di layar sempit: satu pita ubin di atas kartu.
 * Hanya transform/opacity; "kurangi gerak" → ubin diam dengan satu foto. */
// [kiri %, atas %, lebar px, rasio] — kiri/atas relatif terhadap wadah sisi; kanan dicerminkan.
const SLOT = [[12, 5, 118, 1], [56, 3, 104, 1.2], [8, 29, 150, .8], [58, 27, 124, 1], [14, 58, 112, 1.15], [56, 55, 140, .8], [22, 84, 98, 1], [62, 83, 108, 1]];
const SLOT_KANAN = [[10, 7, 128, 1], [54, 3, 100, 1.25], [14, 33, 104, 1], [52, 30, 150, .8], [8, 57, 140, .8], [58, 60, 112, 1.1], [18, 85, 110, 1], [60, 86, 96, 1]];
const ubin = (sisi, i, [x, y, lebar, rasio]) => `<div class="ubin-foto" style="${sisi === 'kiri' ? 'left' : 'right'}:${x}%;top:${y}%;--w:${lebar}px;--r:${rasio};--i:${i}"><div class="ubin-gerak"><span class="lapis tampil"><img alt="" decoding="async" referrerpolicy="no-referrer"></span><span class="lapis"><img alt="" decoding="async" referrerpolicy="no-referrer"></span></div></div>`;
const mozaik = () => `<div class="mozaik kiri" aria-hidden="true">${SLOT.map((sl, i) => ubin('kiri', i, sl)).join('')}</div>
  <div class="mozaik kanan" aria-hidden="true">${SLOT_KANAN.map((sl, i) => ubin('kanan', i + SLOT.length, sl)).join('')}</div>
  <div class="mozaik pita" aria-hidden="true">${SLOT.slice(0, 6).map((sl, i) => ubin('kiri', i + 2 * SLOT.length, [i * 17 + 1, 0, 88, 1])).join('')}</div>`;

function putarUbin(w, foto, detik) {
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const daftar = [...w.querySelectorAll('.mozaik .ubin-foto')];
  const acak = Math.floor(Math.random() * foto.length);
  const muat = src => new Promise(ok => { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => ok(true); im.onerror = () => ok(false); im.src = src; });
  const waktu = [];
  daftar.forEach((u, n) => {
    // tiap ubin punya irama sendiri: melayang (durasi & tunda berbeda) dan berganti foto (detik ± acak)
    u.style.setProperty('--lama', (9 + (n * 7) % 9) + 's');
    u.style.setProperty('--tunda', (-(n * 1.7) % 9).toFixed(1) + 's');
    let k = (acak + n) % foto.length, aktif = 0;
    const lapis = [...u.querySelectorAll('.lapis')];
    const ganti = async (awal) => {
      if (!document.body.contains(w)) return;
      const src = foto[k]; k = (k + daftar.length) % foto.length;
      if (!(await muat(src))) { if (awal) u.classList.add('kosong'); return jadwal(); }
      const baru = awal ? lapis[0] : lapis[1 - aktif], lama = lapis[aktif];
      baru.querySelector('img').src = src;
      if (!awal) { baru.classList.add('tampil'); lama.classList.remove('tampil'); aktif = 1 - aktif; }
      u.classList.add('siap');
      jadwal();
    };
    const jadwal = () => { if (!tenang && foto.length > 1) waktu.push(setTimeout(() => ganti(false), (detik + (n * 2.3) % 6) * 1000)); };
    setTimeout(() => ganti(true), tenang ? 0 : 80 * n);
  });
  window.addEventListener('hashchange', () => waktu.forEach(clearTimeout), { once: true });
}
