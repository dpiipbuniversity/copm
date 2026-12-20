// Kelola pengguna (khusus admin): tambah/ubah, peran, aktif, WA (untuk kabar via WA), email, nama panggilan, Pass Key awal.
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, inisial, konfirmasi } from '../ui.js';

const LABEL_PERAN = { staf: 'Staf', admin: 'Admin', pimpinan: 'Pimpinan', keuangan: 'Keuangan' };
const pilPeran = p => `<span class="pil ${p === 'admin' ? 'biru' : p === 'staf' ? 'abu' : 'kuning'}">${LABEL_PERAN[p] || 'Staf'}</span>`;

export async function render(w, app) {
  if (!app.admin) { w.innerHTML = '<div class="kartu pad"><h2>Khusus admin</h2><p><a href="#/beranda">← Beranda</a></p></div>'; return; }
  w.innerHTML = `<div class="atas"><a href="#/admin/akses" class="kecil">← Admin</a><h1 style="margin-right:auto">Pengguna</h1>
      <button class="tombol utama" id="btn-tambah">${ikon('tambah')} Tambah pengguna</button></div>
    <p class="redup kecil" style="margin:0">Nama panggilan dipakai untuk sapaan di Beranda dan kolom "Nama Pemakai" di sheet nomor surat (mis. Rafi, Mira). Nomor WA dipakai untuk kartu "Kabari pemohon".</p>
    <section class="kartu pad" id="keamanan" style="display:flex;flex-direction:column;gap:12px"><span class="kerangka" style="height:40px"></span></section>
    <section class="kartu" style="overflow:hidden"><div class="gulir-x"><table class="tabel"><thead><tr><th>Nama</th><th>Panggilan</th><th>Ekosistem</th><th>Peran</th><th>WhatsApp</th><th>Email</th><th>Status</th><th></th></tr></thead>
      <tbody id="daftar"><tr><td colspan="8"><span class="kerangka" style="width:50%;height:14px"></span></td></tr></tbody></table></div></section>`;
  let data = [], labelIzin = {};
  const gambar = d => {
    data = d.pengguna; labelIzin = d.labelIzin || {};
    $('#daftar', w).innerHTML = data.map(u => `<tr style="cursor:default">
      <td><span style="display:flex;align-items:center;gap:10px"><span class="avatar">${esc(inisial(u.nama))}</span><span><b style="font-weight:500">${esc(u.nama)}</b>${u.jabatan ? `<div class="meta">${esc(u.jabatan)}</div>` : ''}</span></span></td>
      <td>${esc(u.nama_panggilan) || '<span class="redup">—</span>'}</td>
      <td>${esc(u.ekosistem) || '<span class="redup">—</span>'}</td>
      <td>${pilPeran(u.peran)}${(u.izin_tambah || []).length ? ` <span class="pil biru" title="${esc(u.izin_tambah.map(k => (labelIzin[k] || k)).join(', '))}">+${u.izin_tambah.length} akses</span>` : ''}${u.punya_passkey ? ' <span class="meta" title="Memakai Pass Key">🔑</span>' : (u.aktif ? ' <span class="pil kuning" title="Belum punya Pass Key">tanpa Pass Key</span>' : '')}</td>
      <td style="white-space:nowrap">${u.wa ? esc('0' + u.wa.slice(2)) : '<span class="pil kuning">kosong</span>'}</td>
      <td class="potong" style="max-width:200px">${esc(u.email) || '—'}</td>
      <td>${u.aktif ? '<span class="pil hijau">Aktif</span>' : '<span class="pil abu">Nonaktif</span>'}</td>
      <td><button class="tombol ikon hantu" data-ubah="${esc(u.id)}" aria-label="Ubah ${esc(u.nama)}">${ikon('pena')}</button></td></tr>`).join('');
    $$('[data-ubah]', w).forEach(b => b.onclick = () => dialog(data.find(u => u.id === b.dataset.ubah)));
    gambarKeamanan(d);
  };
  // ---- v2.5 Keamanan: Pass Key wajib untuk semua + matriks izin per peran
  function gambarKeamanan(d) {
    const belum = d.pengguna.filter(u => u.aktif && !u.punya_passkey);
    const peran = d.peranDaftar || ['admin', 'staf'];
    $('#keamanan', w).innerHTML = `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h2 style="flex:1">Keamanan</h2>
        <label class="sakelar"><input type="checkbox" id="wajib-pk" ${d.wajib_passkey ? 'checked' : ''}><span>Pass Key wajib untuk semua pengguna</span></label></div>
      <p class="meta" style="margin:0">${d.wajib_passkey ? 'Aktif: semua orang masuk dengan Pass Key, sehingga setiap tindakan jelas pelakunya.' : 'Belum aktif: staf tanpa Pass Key masih bisa masuk hanya dengan memilih nama.'}
        ${belum.length ? `<b>${belum.length} pengguna aktif belum punya Pass Key:</b> ${belum.map(u => esc(u.nama_panggilan || u.nama)).join(', ')}. Buatkan Pass Key awal lewat tombol ubah (pena).` : 'Semua pengguna aktif sudah punya Pass Key.'}</p>
      <details><summary class="kecil" style="cursor:pointer;font-weight:500">Izin per peran (Kegiatan & Dana, Hibah)</summary>
        <div class="gulir-x" style="margin-top:10px"><table class="tabel tabel-izin"><thead><tr><th>Izin</th>${peran.map(p => `<th>${esc(LABEL_PERAN[p] || p)}</th>`).join('')}</tr></thead><tbody>
        ${Object.keys(d.izin || {}).map(k => `<tr><td>${esc((d.labelIzin || {})[k] || k)}</td>${peran.map(p => `<td style="text-align:center"><input type="checkbox" data-izin="${esc(k)}" data-peran="${esc(p)}" ${d.izin[k].includes(p) ? 'checked' : ''} aria-label="${esc(((d.labelIzin || {})[k] || k) + ' – ' + (LABEL_PERAN[p] || p))}"></td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
        <div style="display:flex;gap:8px;margin-top:10px"><button class="tombol utama" id="simpan-izin">Simpan izin</button><button class="tombol hantu" id="izin-bawaan">Kembalikan bawaan</button></div></details>`;
    $('#wajib-pk', w).onchange = async e => {
      const nyala = e.target.checked;
      try {
        let r = await api('aturKeamanan', { wajib_passkey: nyala });
        if (r.perlu_konfirmasi) {
          const ok = await konfirmasi('Aktifkan Pass Key wajib?', `${r.belum.length} pengguna belum punya Pass Key dan tidak bisa masuk sampai dibuatkan: ${r.belum.join(', ')}.`, 'Tetap aktifkan', true);
          if (!ok) { e.target.checked = false; return; }
          r = await api('aturKeamanan', { wajib_passkey: true, paksa: true });
        }
        toast(r.wajib_passkey ? 'Pass Key kini wajib untuk semua.' : 'Pass Key wajib dimatikan.'); gambar(await api('daftarPengguna'));
      } catch (x) { e.target.checked = !nyala; toast(x.message, { galat: true }); }
    };
    const kumpul = () => { const iz = {}; Object.keys(d.izin).forEach(k => { iz[k] = $$(`[data-izin="${k}"]:checked`, w).map(c => c.dataset.peran); }); return iz; };
    $('#simpan-izin', w).onclick = async () => { try { await api('aturKeamanan', { izin: kumpul() }); toast('Izin disimpan.'); gambar(await api('daftarPengguna')); } catch (x) { toast(x.message, { galat: true }); } };
    $('#izin-bawaan', w).onclick = async () => { try { await api('aturKeamanan', { izin: d.izinBawaan }); toast('Izin dikembalikan ke bawaan.'); gambar(await api('daftarPengguna')); } catch (x) { toast(x.message, { galat: true }); } };
  }
  async function dialog(u = { aktif: true, peran: 'staf' }) {
    const v = await modal({ judul: u.id ? 'Ubah pengguna' : 'Tambah pengguna', isi: `<div style="display:flex;flex-direction:column;gap:10px">
      <div class="isian-grup" data-kolom="nama"><label for="u-nama">Nama lengkap (tampil di daftar masuk)</label><input id="u-nama" class="isian" value="${esc(u.nama || '')}"><span class="pesan-galat"></span></div>
      <div class="grid-2"><div class="isian-grup"><label for="u-panggil">Nama panggilan</label><input id="u-panggil" class="isian" maxlength="20" value="${esc(u.nama_panggilan || '')}" placeholder="Mis. Rafi"></div>
        <div class="isian-grup"><label for="u-jab">Jabatan / posisi</label><input id="u-jab" class="isian" value="${esc(u.jabatan || '')}"></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="u-eko">Ekosistem / tim</label><input id="u-eko" class="isian" value="${esc(u.ekosistem || '')}" list="u-eko-daftar"><datalist id="u-eko-daftar">${[...new Set(data.map(x => x.ekosistem).filter(Boolean))].map(e => `<option value="${esc(e)}">`).join('')}</datalist></div>
        <div class="isian-grup" data-kolom="peran"><label for="u-peran">Peran</label><select id="u-peran" class="isian">${Object.entries(LABEL_PERAN).map(([k, l]) => `<option value="${k}">${l}${k === 'admin' ? ' (hak penuh)' : ''}</option>`).join('')}</select><span class="pesan-galat"></span></div></div>
      <div class="grid-2"><div class="isian-grup" data-kolom="wa"><label for="u-wa">WhatsApp</label><input id="u-wa" class="isian" inputmode="tel" placeholder="0812 3456 7890" value="${u.wa ? esc('0' + u.wa.slice(2)) : ''}"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="email"><label for="u-email">Email</label><input id="u-email" class="isian" type="email" value="${esc(u.email || '')}"><span class="pesan-galat"></span></div></div>
      <div class="isian-grup" data-kolom="passkey_baru"><label for="u-pk">${u.punya_passkey ? 'Atur ulang Pass Key (kosongkan bila tidak diubah)' : 'Pass Key awal (wajib untuk peran selain staf, atau bila Pass Key wajib untuk semua)'}</label>
        <input id="u-pk" class="isian" type="text" autocomplete="off" placeholder="4–32 karakter"><span class="pesan-galat"></span>
        <span class="meta">Sampaikan langsung ke orangnya (bukan lewat grup). Ia bisa menggantinya sendiri di Lainnya → Akun.</span></div>
      <label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="u-aktif" ${u.aktif ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--utama-a)"> Aktif (muncul di daftar masuk)</label>
      ${u.punya_passkey && u.peran !== 'admin' ? '<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="u-hapuspk" style="width:20px;height:20px"> Hapus Pass Key (staf masuk cukup dengan nama)</label>' : ''}
      <details ${(u.izin_tambah || []).length ? 'open' : ''}><summary class="kecil" style="cursor:pointer;font-weight:500">Akses tambahan untuk orang ini${(u.izin_tambah || []).length ? ` (${u.izin_tambah.length})` : ''}</summary>
        <p class="meta" style="margin:6px 0">Di luar izin perannya. Mis. staf keuangan yang ikut memutuskan seleksi hibah. Butuh Pass Key.</p>
        <div class="akses-tambah">${Object.entries(labelIzin).map(([k, l]) => `<label><input type="checkbox" data-akses="${esc(k)}" ${(u.izin_tambah || []).includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div></details>
    </div>`,
      saatBuka: dl => { $('#u-peran', dl).value = u.peran || 'staf'; },
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
        try {
          return await api('simpanPengguna', { id: u.id || '', nama: $('#u-nama', dl).value, nama_panggilan: $('#u-panggil', dl).value, jabatan: $('#u-jab', dl).value,
            ekosistem: $('#u-eko', dl).value, peran: $('#u-peran', dl).value, wa: $('#u-wa', dl).value, email: $('#u-email', dl).value,
            passkey_baru: $('#u-pk', dl).value, aktif: $('#u-aktif', dl).checked, hapus_passkey: !!($('#u-hapuspk', dl) && $('#u-hapuspk', dl).checked), pantau: u.pantau || '',
            izin_tambah: $$('[data-akses]:checked', dl).map(c => c.dataset.akses) });
        } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; }
      } }] });
    if (v) { gambar(v); toast('Pengguna disimpan'); app.segarkanRef().catch(() => {}); }
  }
  $('#btn-tambah', w).onclick = () => dialog();
  try { gambar(await api('daftarPengguna')); } catch (e) { $('#daftar', w).innerHTML = `<tr><td colspan="8" class="redup">${esc(e.message)}</td></tr>`; }
}
