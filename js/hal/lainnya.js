// Lainnya: Akun (WA, email, nama sapaan, Pass Key) dan keluar. v3.4: semua pengaturan admin pindah ke halaman Admin (#/admin).
import { api, GalatApi, simpanSesi, demo } from '../api.js';
import { esc, ikon, $, toast, tampilkanGalat, bersihkanGalat, tombolSibuk } from '../ui.js';
import { keluar } from '../app.js';

export async function render(w, app) {
  const p = (app.ref && app.ref.pengaturan) || {};
  w.innerHTML = `<h1>Lainnya</h1>
    <div class="dua-kolom"><div class="lebar">
      <form class="kartu pad" id="f-akun" novalidate style="display:flex;flex-direction:column;gap:12px"><h2>Akun saya</h2>
        <div class="isian-grup" data-kolom="nama_panggilan"><label for="a-panggil">Nama sapaan di Beranda (dan "Nama Pemakai" di sheet nomor)</label><input id="a-panggil" class="isian" maxlength="20" placeholder="Mis. Rafi"><span class="pesan-galat"></span></div>
        <div class="grid-2"><div class="isian-grup" data-kolom="wa"><label for="a-wa">WhatsApp</label><input id="a-wa" class="isian" inputmode="tel" placeholder="0812 3456 7890"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="email"><label for="a-email">Email</label><input id="a-email" class="isian" type="email"><span class="pesan-galat"></span></div></div>
        <p class="meta" style="margin:0">Nomor WA dipakai admin untuk mengabari saat pengajuan selesai.</p>
        <button class="tombol utama" type="submit" style="align-self:flex-start">Simpan</button></form>
      <form class="kartu pad" id="f-pk" novalidate style="display:flex;flex-direction:column;gap:12px"><h2>Pass Key</h2><p class="redup kecil" id="pk-info" style="margin:0"></p>
        <div class="isian-grup" data-kolom="lama" id="g-lama"><label for="k-lama">Pass Key lama</label><input id="k-lama" class="isian" type="password" autocomplete="current-password"><span class="pesan-galat"></span></div>
        <div class="grid-2"><div class="isian-grup" data-kolom="baru"><label for="k-baru">Pass Key baru (4–32 karakter)</label><input id="k-baru" class="isian" type="password" autocomplete="new-password"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="ulang"><label for="k-ulang">Ulangi</label><input id="k-ulang" class="isian" type="password" autocomplete="new-password"><span class="pesan-galat"></span></div></div>
        <div class="chip-baris"><button class="tombol utama" type="submit">Simpan Pass Key</button>${app.admin ? '' : '<button class="tombol hantu" type="button" id="pk-hapus" hidden>Hapus Pass Key</button>'}</div></form>
      ${app.admin ? `<a class="kartu pad kartu-ke-admin" href="#/admin"><span class="adm-ikon">${ikon('gir', 20)}</span><span style="flex:1"><b>Pengaturan admin</b><span class="meta" style="display:block">Tampilan & foto halaman masuk, fitur, kode RKA, ekosistem & nama staf, WA, sinkron Sheet, rekap, log galat.</span></span><span class="tombol-mini">Buka →</span></a>` : ''}
    </div><aside class="samping">
      <button class="tombol" id="btn-keluar" style="align-self:flex-start">${ikon('keluar')} Keluar</button>
    </aside></div>`;
  $('#btn-keluar', w).onclick = keluar;
  // akun
  try {
    const a = await api('akun');
    $('#a-wa', w).value = a.wa ? '0' + a.wa.slice(2) : ''; $('#a-email', w).value = a.email; $('#a-panggil', w).value = a.nama_panggilan || '';
    $('#pk-info', w).textContent = a.pakai_passkey ? 'Anda masuk dengan Pass Key. Ganti di sini bila perlu.' : 'Opsional untuk staf: dengan Pass Key, orang lain tidak bisa masuk memakai nama Anda.';
    $('#g-lama', w).hidden = !a.pakai_passkey;
    const h = $('#pk-hapus', w); if (h) h.hidden = !a.pakai_passkey;
  } catch (e) { toast(e.message, { galat: true }); }
  const fa = $('#f-akun', w);
  fa.addEventListener('submit', async e => { e.preventDefault(); bersihkanGalat(fa); const sibuk = tombolSibuk($('[type=submit]', fa), 'Menyimpan…'); try { await api('simpanAkun', { wa: $('#a-wa', w).value, email: $('#a-email', w).value, nama_panggilan: $('#a-panggil', w).value }); sibuk.ok('Tersimpan'); toast('Akun disimpan'); app.segarkanRef().catch(() => {}); } catch (x) { sibuk.gagal(); if (x instanceof GalatApi) tampilkanGalat(fa, x.kolom, x.message); else toast(x.message, { galat: true }); } });
  const fp = $('#f-pk', w);
  const simpanPk = async hapus => {
    bersihkanGalat(fp);
    const sibuk = tombolSibuk(hapus ? $('#pk-hapus', w) : $('[type=submit]', fp), hapus ? 'Menghapus…' : 'Menyimpan…');
    try {
      const r = await api('ubahPasskey', { lama: $('#k-lama', w).value, baru: $('#k-baru', w).value, ulang: $('#k-ulang', w).value, hapus });
      simpanSesi({ ...app.sesi, token: r.token || '' }); app.sesi = { ...app.sesi, token: r.token || '' };
      toast(hapus ? 'Pass Key dihapus' : 'Pass Key disimpan. Sesi di perangkat lain berakhir.'); render(w, app);
    } catch (x) { sibuk.gagal(); if (x instanceof GalatApi) tampilkanGalat(fp, x.kolom, x.message); else toast(x.message, { galat: true }); }
  };
  fp.addEventListener('submit', e => { e.preventDefault(); simpanPk(false); });
  const h = $('#pk-hapus', w); if (h) h.onclick = () => simpanPk(true);
}
