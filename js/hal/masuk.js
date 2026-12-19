import { api, demo, GalatApi } from '../api.js';
import { esc, $, tampilkanGalat, bersihkanGalat, toast, tombolSibuk } from '../ui.js';
import { setelahMasuk } from '../app.js';
import { logoSvg } from '../logo.js';
import { VERSI_WEB } from '../config.js';

export async function render(w, app) {
  const pengguna = ((app.ref && app.ref.pengguna) || []).filter(u => u.aktif);
  const terakhir = localStorage.getItem('copm_nama_terakhir') || '';
  w.innerHTML = `<div class="masuk-latar">
    <div class="latar-logo" aria-hidden="true">
      ${logoSvg('logo-besar')}
      <div class="orbit-logo"><span class="o1">${logoSvg()}</span><span class="o2">${logoSvg()}</span><span class="o3">${logoSvg()}</span></div>
    </div>
    <form class="kartu-gradien muncul" style="width:min(100%,460px);position:relative" novalidate>
      <div class="isi" style="padding:32px 30px;gap:18px;position:relative;overflow:hidden">
        <div style="display:flex;justify-content:flex-end" class="meta"><span>(v${VERSI_WEB.split('.').slice(0, 2).join('.')}${demo() ? ' · demo' : ''})</span></div>
        <img src="img/emblem.webp" alt="Emblem IPB" width="56" height="56">
        <h1 style="font-size:34px">Surat &amp; desain,<br>satu <em>pintu</em> untuk <em>DPI</em>.</h1>
        <p class="redup" style="margin:0">${esc((app.ref && app.ref.pengaturan.salam) || 'Selamat datang di')} COPM. Ajukan, pantau, dan terima hasilnya di satu tempat.</p>
        <div class="isian-grup" data-kolom="nama"><label for="nama">Nama</label>
          <select id="nama" class="isian" required><option value="">Pilih nama…</option>${pengguna.map(u => `<option ${u.nama === terakhir ? 'selected' : ''} value="${esc(u.nama)}" data-pk="${u.pakai_passkey ? 1 : 0}">${esc(u.nama)}</option>`).join('')}</select>
          <span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="passkey" hidden><label for="pk">Pass Key</label>
          <input id="pk" class="isian" type="password" autocomplete="current-password"><span class="pesan-galat"></span></div>
        <button class="tombol utama besar" type="submit">Masuk</button>
        <p class="meta" style="margin:0;text-align:center">Staf tanpa Pass Key cukup pilih nama. Pass Key bisa diatur di menu Lainnya → Akun.</p>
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
