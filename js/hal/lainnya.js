// Lainnya: Akun (WA, email, Pass Key), Tautan cepat (Format surat pindah ke halaman Ajukan surat, v3.3), dan untuk admin: Catat atas nama, Rekap bulanan, Status sistem.
import { api, GalatApi, simpanSesi, demo } from '../api.js';
import { esc, ikon, $, $$, toast, tampilkanGalat, bersihkanGalat, tombolSibuk, hariIni, BULAN_P, salin, konfirmasi } from '../ui.js';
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
      ${app.admin ? `<section class="kartu pad" style="display:flex;flex-direction:column;gap:12px"><h2>Admin</h2>
        <div class="chip-baris"><a class="tombol utama" href="#/pengguna">${ikon('orang')} Kelola pengguna (WA, peran, Pass Key)</a></div>
        <div class="chip-baris"><a class="tombol" href="#/ajukan/surat/catat">${ikon('surat')} Catat surat atas nama</a><a class="tombol" href="#/ajukan/desain/catat">${ikon('pena')} Catat desain atas nama</a></div>
        <div class="chip-baris" style="align-items:center"><label class="sr" for="r-bulan">Bulan rekap</label><input id="r-bulan" type="month" class="isian" style="width:auto" value="${hariIni().slice(0, 7)}">
          <button class="tombol" id="btn-rekap">${ikon('unduh')} Unduh rekap .xlsx</button></div>
        <div id="status-sistem" class="kecil redup"></div><button class="tombol hantu" id="btn-status" style="align-self:flex-start">Periksa status sistem</button></section>
      <section class="kartu pad" style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="flex:1">Log galat</h2>
        <button class="tombol-mini" id="galat-muat">Muat</button><button class="tombol-mini" id="galat-salin">${ikon('salin', 14)} Salin semua</button><button class="tombol-mini batal" id="galat-bersih">Bersihkan</button></div>
        <p class="meta" style="margin:0">Galat server dan browser tercatat otomatis (maks. 500 terbaru). Salin lalu kirim ke chat saat melapor masalah.</p>
        <div id="galat-daftar" class="galat-daftar meta">Klik Muat untuk melihat.</div></section>
      <section class="kartu pad" style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;align-items:center;gap:8px"><h2 style="flex:1">Pengaturan</h2><a class="tombol-mini" href="#/pengguna">Pengguna &amp; keamanan →</a></div>
        <p class="meta" style="margin:0">Ubah teks, nomor, dan sakelar tanpa mengubah kode. Setiap perubahan tercatat di Log.</p>
        <div id="daftar-pengaturan" class="daftar-pengaturan"><span class="kerangka" style="height:40px"></span></div></section>` : ''}
    </div><aside class="samping">
      <button class="tombol" id="btn-keluar" style="align-self:flex-start">${ikon('keluar')} Keluar</button>
    </aside></div>`;
  $('#btn-keluar', w).onclick = keluar;
  if (app.admin) {
    // ---- v2.6 editor pengaturan
    (async () => {
      const wadah = $('#daftar-pengaturan', w); if (!wadah) return;
      try {
        const d = await api('daftarPengaturan');
        wadah.innerHTML = d.baris.map(p => `<form class="baris-pengaturan" data-kunci="${esc(p.kunci)}" novalidate><label for="ps-${esc(p.kunci)}">${esc(p.label)}</label>
          <div class="isian-grup" data-kolom="nilai">${p.jenis === 'sakelar' ? `<label class="sakelar"><input type="checkbox" id="ps-${esc(p.kunci)}" ${/^(ya|true|1)$/i.test(p.nilai) ? 'checked' : ''}><span>${/^(ya|true|1)$/i.test(p.nilai) ? 'Menyala' : 'Mati'}</span></label>`
            : p.jenis === 'panjang' ? `<textarea id="ps-${esc(p.kunci)}" class="isian" rows="3">${esc(p.nilai)}</textarea>`
            : p.kunci === 'foto_masuk' ? `<textarea id="ps-${esc(p.kunci)}" class="isian" rows="4" placeholder="Satu tautan Google Drive atau nama berkas per baris">${esc(String(p.nilai || '').split(', ').join('\n'))}</textarea>`
            : `<input id="ps-${esc(p.kunci)}" class="isian" value="${esc(p.jenis === 'wa' && p.nilai ? '0' + String(p.nilai).slice(2) : p.nilai)}" ${p.jenis === 'angka' ? 'inputmode="numeric"' : ''}>`}<span class="pesan-galat"></span></div>
          <button class="tombol-mini" type="submit">Simpan</button></form>`).join('') + (d.lingkungan === 'uji' ? '<p class="meta">Kamu sedang di <b>lingkungan uji</b>: perubahan di sini tidak memengaruhi COPM yang dipakai staf.</p>' : '');
        $$('.baris-pengaturan', wadah).forEach(f => f.addEventListener('submit', async e => {
          e.preventDefault(); bersihkanGalat(f);
          const el = f.querySelector('input, textarea'), kunci = f.dataset.kunci;
          const sibuk = tombolSibuk(f.querySelector('[type=submit]'), 'Menyimpan…');
          try { const r = await api('simpanPengaturan', { kunci, nilai: el.type === 'checkbox' ? (el.checked ? 'ya' : 'tidak') : el.value }); sibuk.ok('Tersimpan'); app.segarkanRef().catch(() => {});
            if (el.type !== 'checkbox') el.value = kunci === 'foto_masuk' ? String(r.nilai || '').split(', ').join('\n') : /^62\d+$/.test(r.nilai) && /wa/.test(kunci) ? '0' + r.nilai.slice(2) : r.nilai;
            if (el.type === 'checkbox') f.querySelector('.sakelar span').textContent = el.checked ? 'Menyala' : 'Mati'; }
          catch (x) { sibuk.gagal(); if (x instanceof GalatApi) tampilkanGalat(f, x.kolom || { nilai: x.message }, x.message); else toast(x.message, { galat: true }); }
        }));
      } catch (e) { wadah.textContent = e.message; }
    })();
    let galat = [];
    const teksGalat = () => galat.map(g => `[${g.waktu}] ${g.sumber}${g.pengguna ? ' · ' + g.pengguna : ''}${g.versi ? ' · v' + g.versi : ''} · ${g.halaman}\n${g.pesan}${g.detail ? '\n' + g.detail : ''}`).join('\n\n');
    const muat = async () => {
      try { galat = (await api('daftarGalat')).baris;
        $('#galat-daftar', w).innerHTML = galat.length ? galat.map(g => `<details><summary><b>${esc(g.waktu.slice(5, 16).replace('T', ' '))}</b> · ${esc(g.sumber)} · ${esc(g.pesan.slice(0, 120))}</summary><pre>${esc(g.halaman + (g.pengguna ? ' · ' + g.pengguna : '') + (g.versi ? ' · v' + g.versi : '') + '\n' + g.pesan + '\n' + g.detail)}</pre></details>`).join('') : 'Tidak ada galat. 👍';
      } catch (e) { $('#galat-daftar', w).textContent = e.message; } };
    $('#galat-muat', w).onclick = muat;
    $('#galat-salin', w).onclick = e => { if (!galat.length) return toast('Muat dulu, atau belum ada galat.', { ok: false }); salin(teksGalat(), `${galat.length} galat tersalin`, e.currentTarget); };
    $('#galat-bersih', w).onclick = async () => { if (!(await konfirmasi('Bersihkan log galat?', 'Semua catatan galat dihapus. Salin dulu bila perlu.', 'Bersihkan', true))) return; try { await api('bersihkanGalat'); galat = []; $('#galat-daftar', w).textContent = 'Log galat dibersihkan.'; toast('Log galat dibersihkan.'); } catch (x) { toast(x.message, { galat: true }); } };
  }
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
  // rekap .xlsx dibuat di browser (SheetJS dimuat hanya saat dibutuhkan)
  const br = $('#btn-rekap', w);
  if (br) br.onclick = async () => {
    const sibuk = tombolSibuk(br, 'Menyiapkan…');
    try {
      const bulan = $('#r-bulan', w).value;
      const d = await api('dataRekap', { bulan });
      await muatSkrip('vendor/xlsx.full.min.js');
      const X = window.XLSX, wb = X.utils.book_new();
      const kolom = ['Tanggal masuk', 'Tiket', 'Nomor surat', 'Perihal', 'Jenis', 'Jenis E-Office', 'Sifat', 'Pemohon', 'Ekosistem', 'Sumber', 'Prioritas', 'Status', 'Tanggal selesai', 'Lama (hari)'];
      const baris = x => [x.dibuat_pada.slice(0, 10), x.tiket, x.nomor_surat, x.perihal, x.jenis, x.kategori, x.sifat, x.pemohon, x.ekosistem, x.sumber, x.prioritas, x.status + (x.substatus ? ' / ' + x.substatus : ''), (x.selesai_pada || '').slice(0, 10),
        x.selesai_pada ? Math.max(0, Math.round((new Date(x.selesai_pada) - new Date(x.dibuat_pada)) / 864e5 * 10) / 10) : ''];
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([kolom, ...d.baris.map(baris)]), 'Gabungan');
      [...new Set(d.baris.map(x => x.ekosistem))].sort().forEach(e => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([kolom, ...d.baris.filter(x => x.ekosistem === e).map(baris)]), String(e).slice(0, 31)));
      const [y, m] = bulan.split('-');
      X.writeFile(wb, `Rekap COPM DPI ${BULAN_P[Number(m) - 1]} ${y}.xlsx`);
      sibuk.ok('Terunduh'); toast(`${d.baris.length} pengajuan direkap`);
    } catch (e) { sibuk.gagal(); toast(e.message, { galat: true }); }
  };
  const bs = $('#btn-status', w);
  if (bs) bs.onclick = async () => {
    try { const s = await api('statusSistem'); $('#status-sistem', w).innerHTML = `Versi ${esc(s.versi)} · ${Object.entries(s.jumlah).map(([k, v]) => `${k} ${v}`).join(' · ')}<br>Cermin Sheet terakhir: ${esc(s.meta.cermin_terakhir || '—')} · Cadangan terakhir: ${esc(s.meta.cadangan_terakhir || '—')}`; }
    catch (e) { toast(e.message, { galat: true }); }
  };
}
function muatSkrip(src) {
  return new Promise((ok, gagal) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Pustaka gagal dimuat.')); document.head.appendChild(s); });
}
