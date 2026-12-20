import { api, demo, GalatApi } from '../api.js';
import { esc, $, tampilkanGalat, bersihkanGalat, toast, tombolSibuk } from '../ui.js';
import { setelahMasuk } from '../app.js';
import { VERSI_WEB } from '../config.js';

export async function render(w, app) {
  const pengguna = ((app.ref && app.ref.pengguna) || []).filter(u => u.aktif);
  const terakhir = localStorage.getItem('copm_nama_terakhir') || '';
  let i = 0; const urut = () => `--i:${i++}`;
  // v2.6: foto kegiatan (Pengaturan → foto_masuk, berkas di web/img/kegiatan/). Kosong = latar aurora.
  const pf = (app.ref && app.ref.pengaturan) || {};
  // v3.3: boleh tautan Drive (dinormalkan server jadi thumbnail w1200) atau nama berkas di web/img/kegiatan/
  const foto = String(pf.foto_masuk || '').split(',').map(x => x.trim()).filter(x => /^[\w.-]+\.(webp|jpe?g|png)$/i.test(x) || /^https:\/\/drive\.google\.com\/thumbnail\?id=[\w-]+&sz=w\d+$/.test(x)).slice(0, 12);
  const srcFoto = x => /^https:/.test(x) ? x : 'img/kegiatan/' + x;
  const detik = Math.min(30, Math.max(6, Number(pf.foto_masuk_detik) || 10));
  const kolomFoto = sisi => { const f = foto.filter((_, i) => (i % 2 === 0) === (sisi === 'kiri')); if (!f.length) return '';
    return `<div class="foto-masuk ${sisi} n${Math.min(6, f.length)}" aria-hidden="true" style="--d:${detik}s;--n:${f.length}">${f.map((x, i) => `<img src="${esc(srcFoto(x))}" referrerpolicy="no-referrer" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" style="animation-delay:${-(i * detik) + (sisi === 'kanan' ? detik / 2 : 0)}s">`).join('')}</div>`; };
  w.innerHTML = `<div class="masuk-latar${foto.length ? ' mode-foto' : ''}">
    ${foto.length ? kolomFoto('kiri') + kolomFoto('kanan') : ''}
    <div class="aurora" aria-hidden="true"><span class="a1"></span><span class="a2"></span><span class="a3"></span></div>
    <div class="kilau-garis" aria-hidden="true"></div>
    <form class="kartu-masuk" novalidate>
      <div class="isi">
        <div class="masuk-kepala masuk-anak" style="${urut()}"><span class="emblem-bungkus"><img src="img/emblem.webp" alt="Emblem IPB" width="52" height="52"></span><span class="meta">v${VERSI_WEB.split('.').slice(0, 2).join('.')}${demo() ? ' · demo' : ''}</span></div>
        <h1 class="masuk-anak" style="${urut()};font-size:34px">Surat &amp; desain,<br>satu <em>pintu</em> untuk <em>DPI</em>.</h1>
        <p class="redup masuk-anak" style="${urut()};margin:0">${esc((app.ref && app.ref.pengaturan.salam) || 'Selamat datang di')} COPM. Ajukan, pantau, dan terima hasilnya di satu tempat.</p>
        <div class="isian-grup masuk-anak" style="${urut()}" data-kolom="nama"><label for="nama">Nama</label>
          <select id="nama" class="isian" required><option value="">Pilih nama…</option>${pengguna.map(u => `<option ${u.nama === terakhir ? 'selected' : ''} value="${esc(u.nama)}" data-pk="${u.pakai_passkey ? 1 : 0}">${esc(u.nama)}</option>`).join('')}</select>
          <span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="passkey" hidden><label for="pk">Pass Key</label>
          <input id="pk" class="isian" type="password" autocomplete="current-password"><span class="pesan-galat"></span></div>
        <button class="tombol utama besar masuk-anak tombol-masuk" style="${urut()}" type="submit">Masuk</button>
        <p class="meta masuk-anak" style="${urut()};margin:0;text-align:center">Staf tanpa Pass Key cukup pilih nama. Pass Key bisa diatur di menu Lainnya → Akun.</p>
        ${!pengguna.length ? '<p class="pil kuning" style="white-space:normal">Daftar nama belum termuat. Periksa internet lalu muat ulang.</p>' : ''}
      </div></form></div>`;
  const f = w.querySelector('form'), sel = $('#nama', f), gPk = f.querySelector('[data-kolom="passkey"]');
  const segar = () => { const o = sel.selectedOptions[0]; gPk.hidden = !(o && o.dataset.pk === '1'); };
  sel.addEventListener('change', () => { segar(); if (!gPk.hidden) $('#pk', f).focus(); });
  segar();
  f.addEventListener('submit', async e => {
    e.preventDefault();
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
