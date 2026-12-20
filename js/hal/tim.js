// v2.6 — Tim DPI: kartu anggota (pimpinan sampai tenaga pendukung), ulang tahun bulan ini, ekspor kolom pilihan (salin / CSV).
// NIP & WA hanya datang dari API untuk pengguna yang sudah masuk; tahun lahir tidak disimpan (hanya bulan-tanggal).
import { api, GalatApi, unggahObjek } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, inisial, salin, BULAN_P, hariIni, konfirmasi } from '../ui.js';

const PRESET = {
  'Nama + NIP + Jabatan': ['nama', 'nip', 'jabatan'],
  'Nama + WhatsApp': ['nama', 'wa'],
  'Nama + Ulang tahun': ['nama', 'ulang_tahun'],
  'Nama + Email': ['nama', 'email'],
  'Semua kolom': ['nama', 'jabatan', 'unit_kerja', 'nip', 'wa', 'email', 'ulang_tahun']
};
const LABEL = { nama: 'Nama', jabatan: 'Jabatan', unit_kerja: 'Unit kerja', nip: 'NIP', wa: 'WhatsApp', email: 'Email', ulang_tahun: 'Ulang tahun' };
const tampilUT = v => { if (!v) return ''; const [m, d] = v.split('-').map(Number); return `${d} ${BULAN_P[m - 1]}`; };
const tampilWa = v => v ? '0' + String(v).slice(2) : '';

export async function render(w, app, param = []) {
  let q = param[0] ? String(param[0]).toLowerCase() : '';
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Tim <em>DPI</em></h1>
      <button class="tombol hantu" id="btn-ekspor">${ikon('salin')} Ekspor</button>${app.admin ? `<button class="tombol utama" id="btn-tambah">${ikon('tambah')} Tambah anggota</button>` : ''}</div>
    <div class="isian-bungkus"><label class="sr" for="q-tim">Cari</label><input id="q-tim" class="isian" placeholder="Cari nama, jabatan, unit…" value="${esc(q)}"></div>
    <section id="ut-bulan" class="kartu pad kartu-ut" hidden></section>
    <div id="grid-tim" class="grid-tim"><div class="kerangka" style="height:160px"></div></div>`;
  let data = [];
  const gambar = () => {
    const bln = hariIni().slice(5, 7);
    const cocok = t => !q || [t.nama, t.jabatan, t.unit_kerja].join(' ').toLowerCase().includes(q);
    const ut = data.filter(t => t.ulang_tahun && t.ulang_tahun.slice(0, 2) === bln).sort((a, b) => a.ulang_tahun.localeCompare(b.ulang_tahun));
    const kut = $('#ut-bulan', w);
    kut.hidden = !ut.length;
    kut.innerHTML = `<b>Ulang tahun bulan ini</b> <span class="meta">${ut.map(t => `${esc(t.nama.split(',')[0])} (${esc(tampilUT(t.ulang_tahun))})`).join(' · ')}</span>`;
    const isi = data.filter(cocok);
    $('#grid-tim', w).innerHTML = isi.length ? isi.map(t => `<article class="kartu-tim">
      ${t.foto_penuh ? `<a class="avatar-tim" href="${esc(t.foto_penuh)}" target="_blank" rel="noopener" title="Lihat foto kualitas penuh"><img src="${esc(t.foto)}" alt="Foto ${esc(t.nama)}" loading="lazy" referrerpolicy="no-referrer"></a>`
        : `<span class="avatar-tim">${t.foto ? `<img src="${esc(t.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc(inisial(t.nama))}</span>`}
      <div class="kartu-tim-isi"><b>${esc(t.nama)}</b><span class="meta">${esc(t.jabatan)}${t.unit_kerja ? ' · ' + esc(t.unit_kerja) : ''}</span>
        ${t.nip ? `<span class="meta">NIP. ${esc(t.nip)}</span>` : ''}${t.ulang_tahun ? `<span class="meta">🎂 ${esc(tampilUT(t.ulang_tahun))}</span>` : ''}</div>
      <div class="kartu-tim-aksi">${t.wa ? `<a class="tombol-mini" href="https://wa.me/${esc(t.wa)}" target="_blank" rel="noopener">${ikon('wa', 14)} WA</a>` : ''}${t.email ? `<a class="tombol-mini" href="mailto:${esc(t.email)}">Email</a>` : ''}
        ${t.nip ? `<button class="tombol-mini" data-salin-nip="${esc(t.id)}">${ikon('salin', 14)} Nama+NIP</button>` : ''}${t.foto_unduh ? `<a class="tombol-mini" href="${esc(t.foto_unduh)}" target="_blank" rel="noopener" title="Unduh foto kualitas penuh">${ikon('unduh', 14)} Foto</a>` : ''}${app.admin ? `<button class="tombol-mini" data-ubah-tim="${esc(t.id)}" aria-label="Ubah ${esc(t.nama)}">${ikon('pena', 14)}</button>` : ''}</div></article>`).join('')
      : `<div class="kartu pad"><p class="meta" style="margin:0">${data.length ? 'Tidak ada yang cocok.' : app.admin ? 'Belum ada anggota tim. Klik Tambah anggota.' : 'Data tim belum diisi admin.'}</p></div>`;
    $$('[data-ubah-tim]', w).forEach(b => b.onclick = () => dialog(data.find(t => t.id === b.dataset.ubahTim)));
    $$('[data-salin-nip]', w).forEach(b => b.onclick = () => { const t = data.find(x => x.id === b.dataset.salinNip); salin(`${t.nama}\nNIP. ${t.nip}`, 'Nama + NIP tersalin', b); });
  };
  async function dialog(t = {}) {
    const v = await modal({ judul: t.id ? 'Ubah anggota tim' : 'Tambah anggota tim', isi: `<div style="display:flex;flex-direction:column;gap:10px">
      <div class="isian-grup" data-kolom="nama"><label for="t-nama">Nama lengkap bergelar</label><input id="t-nama" class="isian" value="${esc(t.nama || '')}"><span class="pesan-galat"></span></div>
      <div class="grid-2"><div class="isian-grup"><label for="t-jab">Jabatan / posisi</label><input id="t-jab" class="isian" value="${esc(t.jabatan || '')}" placeholder="Mis. Direktur, Staf Ekosistem 2, Cleaning service"></div>
        <div class="isian-grup"><label for="t-unit">Unit kerja</label><input id="t-unit" class="isian" value="${esc(t.unit_kerja || '')}"></div></div>
      <div class="grid-2"><div class="isian-grup" data-kolom="nip"><label for="t-nip">NIP</label><input id="t-nip" class="isian" inputmode="numeric" value="${esc(t.nip || '')}"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="ulang_tahun"><label for="t-ut">Ulang tahun (tanpa tahun)</label><input id="t-ut" class="isian" type="date" value="${t.ulang_tahun ? '2000-' + esc(t.ulang_tahun) : ''}"><span class="pesan-galat"></span></div></div>
      <div class="grid-2"><div class="isian-grup"><label for="t-wa">WhatsApp</label><input id="t-wa" class="isian" inputmode="tel" value="${esc(tampilWa(t.wa))}"></div>
        <div class="isian-grup"><label for="t-email">Email</label><input id="t-email" class="isian" type="email" value="${esc(t.email || '')}"></div></div>
      <div class="isian-grup" data-kolom="berkas"><label for="t-berkas">Foto kualitas penuh (diunggah ke Drive, bisa diunduh semua staf)</label>
        <input id="t-berkas" type="file" class="isian" accept="image/*">${t.foto_drive ? `<span class="meta">Sudah ada foto penuh. <a href="${esc(t.foto_penuh)}" target="_blank" rel="noopener">Lihat</a> · pilih berkas baru untuk mengganti.</span>` : ''}<span class="pesan-galat"></span></div>
      <div class="isian-grup" data-kolom="foto"><label for="t-foto">…atau tautan foto (Google Drive yang dibagikan, atau img/tim/nama.webp)</label><input id="t-foto" class="isian" value="${esc(t.foto_drive ? '' : (t.foto || ''))}"><span class="pesan-galat"></span></div>
      <div class="isian-grup"><label for="t-urut">Urutan tampil (kecil = di atas)</label><input id="t-urut" class="isian" inputmode="numeric" value="${esc(t.urutan || '100')}"></div></div>`,
      tombol: [...(t.id ? [{ label: 'Hapus', gaya: 'bahaya', periksa: async () => { if (!(await konfirmasi('Hapus anggota tim?', `${t.nama} disembunyikan dari daftar.`, 'Hapus', true))) return false; try { return await api('simpanTim', { id: t.id, nama: t.nama, hapus: true }); } catch (e) { toast(e.message, { galat: true }); return false; } } }] : []),
        { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
          const ut = $('#t-ut', dl).value;
          const berkas = $('#t-berkas', dl).files[0];
          if (berkas && !/^image\//.test(berkas.type)) { tampilkanGalat(dl, { berkas: 'Pilih berkas gambar (JPG/PNG/WEBP).' }); return false; }
          try {
            let r = await api('simpanTim', { id: t.id, nama: $('#t-nama', dl).value, jabatan: $('#t-jab', dl).value, unit_kerja: $('#t-unit', dl).value, nip: $('#t-nip', dl).value,
              ulang_tahun: ut ? ut.slice(5) : '', wa: $('#t-wa', dl).value, email: $('#t-email', dl).value, foto: $('#t-foto', dl).value, urutan: $('#t-urut', dl).value });
            if (berkas) {
              const id = t.id || ((r.baris.find(x => x.nama === $('#t-nama', dl).value.trim()) || {}).id);
              const tb = dl.querySelectorAll('.aksi .tombol'); tb[tb.length - 1].textContent = 'Mengunggah foto…';
              await unggahObjek({ tujuan: 'tim', objek: id }, berkas);
              r = await api('daftarTim');
            }
            return r;
          } catch (e) { if (e instanceof GalatApi) tampilkanGalat(dl, e.kolom || { berkas: e.message }, e.message); else toast(e.message, { galat: true }); return false; } } }] });
    if (v) { data = v.baris; gambar(); toast('Data tim disimpan.'); }
  }
  async function ekspor() {
    let kolom = PRESET['Nama + NIP + Jabatan'], preset = kolom;
    // urutan kolom ikut preset terpilih; kolom tambahan di belakangnya
    const urut = dipilih => [...preset.filter(k => dipilih.includes(k)), ...dipilih.filter(k => !preset.includes(k))];
    const v = await modal({ judul: 'Ekspor data tim', isi: `<div style="display:flex;flex-direction:column;gap:10px">
      <div class="chip-baris" id="preset">${Object.keys(PRESET).map((p, i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-preset="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="chip-baris" id="kolom">${Object.entries(LABEL).map(([k, l]) => `<label class="kecil" style="display:inline-flex;gap:6px;align-items:center;margin-right:10px"><input type="checkbox" value="${k}" ${kolom.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
      <p class="meta" style="margin:0">Data berisi NIP/WA. Bagikan hanya ke pihak yang berwenang.</p></div>`,
      saatBuka: dl => {
        $$('[data-preset]', dl).forEach(b => b.onclick = () => { $$('[data-preset]', dl).forEach(x => x.setAttribute('aria-pressed', String(x === b))); kolom = preset = PRESET[b.dataset.preset]; $$('#kolom input', dl).forEach(c => { c.checked = kolom.includes(c.value); }); });
      },
      tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' },
        { label: 'Unduh CSV', periksa: dl => { kolom = urut($$('#kolom input:checked', dl).map(c => c.value)); return 'csv'; } },
        { label: 'Salin (tempel ke Excel/WA)', gaya: 'utama', periksa: dl => { kolom = urut($$('#kolom input:checked', dl).map(c => c.value)); return 'salin'; } }] });
    if (!v || !kolom.length) return;
    const nilai = (t, k) => k === 'wa' ? tampilWa(t.wa) : k === 'ulang_tahun' ? tampilUT(t.ulang_tahun) : (t[k] || '');
    if (v === 'salin') return salin([kolom.map(k => LABEL[k]).join('\t'), ...data.map(t => kolom.map(k => nilai(t, k)).join('\t'))].join('\n'), `${data.length} baris tersalin`);
    const kutip = s => /[",\n;]/.test(s = String(s)) ? '"' + s.replace(/"/g, '""') + '"' : s;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + [kolom.map(k => LABEL[k]).join(','), ...data.map(t => kolom.map(k => kutip(nilai(t, k))).join(','))].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `tim-dpi-${hariIni()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  $('#q-tim', w).addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); gambar(); });
  $('#btn-ekspor', w).onclick = ekspor;
  const bt = $('#btn-tambah', w); if (bt) bt.onclick = () => dialog();
  try { data = (await api('daftarTim')).baris; gambar(); } catch (e) { $('#grid-tim', w).innerHTML = `<div class="kartu pad">${esc(e.message)}</div>`; }
}
