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
  w.innerHTML = `<div class="masuk-latar${foto.length ? ' mode-foto' : ''}" style="--d:${detik}s">
    ${pratinjau ? '<p class="pita-pratinjau" role="status">Pratinjau halaman masuk · tombol Masuk dimatikan · tutup tab ini untuk kembali</p>' : ''}
    ${foto.length ? `<div class="panggung-foto" aria-hidden="true"><div class="lapis"><img alt="" decoding="async" referrerpolicy="no-referrer"></div><div class="lapis"><img alt="" decoding="async" referrerpolicy="no-referrer"></div></div><div class="tirai-foto" aria-hidden="true"></div>
      ${foto.length > 1 && foto.length <= 24 ? `<div class="titik-foto" aria-hidden="true">${foto.map(() => '<i></i>').join('')}</div>` : ''}` : ''}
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
  if (foto.length) putarFoto(w, foto, detik);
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

/** Dua lapis gambar bergantian: lapis berikutnya dimuat dulu (tidak berkedip), lalu memudar masuk sambil bergerak pelan (Ken Burns).
 *  Urutan mulai acak supaya tiap kunjungan terasa baru. Berhenti sendiri saat halaman masuk ditinggalkan. "Kurangi gerak" → foto diam. */
function putarFoto(w, foto, detik) {
  const lapis = [...w.querySelectorAll('.panggung-foto .lapis')], titik = [...w.querySelectorAll('.titik-foto i')];
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = Math.floor(Math.random() * foto.length), aktif = 0, gerak = 0, waktu = null;
  const muat = src => new Promise(ok => { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => ok(true); im.onerror = () => ok(false); im.src = src; });
  const tampilkan = async () => {
    if (!document.body.contains(w)) return;
    let src = foto[i], ok = await muat(src), coba = 0;
    while (!ok && coba++ < foto.length) { i = (i + 1) % foto.length; src = foto[i]; ok = await muat(src); }
    if (!ok || !document.body.contains(w)) return;
    const baru = lapis[aktif], lama = lapis[1 - aktif];
    baru.querySelector('img').src = src;
    baru.classList.remove('gerak-a', 'gerak-b', 'gerak-c'); void baru.offsetWidth;
    if (!tenang) baru.classList.add(['gerak-a', 'gerak-b', 'gerak-c'][gerak++ % 3]);
    baru.style.setProperty('--d', (detik + 2) + 's'); baru.style.zIndex = 2; lama.style.zIndex = 1;
    baru.classList.add('tampil'); setTimeout(() => lama.classList.remove('tampil'), 1700);
    titik.forEach((t, n) => { t.classList.toggle('aktif', n === i); t.classList.toggle('lewat', false); });
    aktif = 1 - aktif; i = (i + 1) % foto.length;
    if (!tenang && foto.length > 1) { const lanjut = foto[i]; muat(lanjut); waktu = setTimeout(tampilkan, detik * 1000); }
  };
  tampilkan();
  window.addEventListener('hashchange', () => clearTimeout(waktu), { once: true });
}
