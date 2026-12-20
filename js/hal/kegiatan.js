// v3.3 — Detail satu kegiatan (= agenda): rincian dana, keperluan program, surat/desain terkait, riwayat.
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, fTanggal, fTanggalWaktu, BULAN_P, fRp, pilStatus as pilTiket, labelSurat, konfirmasi } from '../ui.js';
import { formDana } from './dana.js';
import { chipKebutuhan } from '../kalender.js';

const HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const pilKep = s => `<span class="pil ${s === 'Siap' ? 'hijau' : s === 'Diproses' ? 'biru' : 'kuning'}">${esc(s)}</span>`;
const pilDana = x => `${x.persetujuan === 'Disetujui' ? '<span class="pil hijau">Disetujui</span>' : x.persetujuan === 'Ditolak' ? '<span class="pil merah">Ditolak</span>' : '<span class="pil kuning">Menunggu</span>'} <span class="pil ${x.status === 'Done' ? 'hijau' : x.status === 'Ready' ? 'biru' : 'abu'}">${esc(x.status)}</span>`;

export async function render(w, app, [id]) {
  w.innerHTML = '<div class="kerangka" style="height:300px"></div>';
  let d;
  const muat = async () => { d = await api('detailKegiatan', { id }); gambar(); };
  const gambar = () => {
    const a = d.kegiatan, [y, m, t] = a.tanggal_mulai.split('-').map(Number);
    const hari = HARI_P[new Date(Date.UTC(y, m - 1, t)).getUTCDay()];
    const totalDana = d.dana.reduce((s, x) => s + (Number(x.harga) || 0), 0), setuju = d.dana.filter(x => x.persetujuan === 'Disetujui').reduce((s, x) => s + (Number(x.harga) || 0), 0);
    w.innerHTML = `<div class="atas"><a href="#/dana/kegiatan" class="kecil">← Kegiatan</a></div>
      <section class="kartu pad kepala-keg"><div class="blok-tgl w-magenta"><span class="kecil">${esc(hari)}</span><b>${t}</b><span class="kecil">${esc(BULAN_P[m - 1].slice(0, 3))} ${y}</span></div>
        <div style="flex:1;min-width:240px"><span class="kd w-magenta">[AGN]</span><h1 style="margin:4px 0">${esc(a.judul)}</h1>
          <p class="redup" style="margin:0">${esc(fTanggal(a.tanggal_mulai, true))}${a.tanggal_selesai && a.tanggal_selesai !== a.tanggal_mulai ? ' – ' + esc(fTanggal(a.tanggal_selesai, true)) : ''}${a.jam_mulai ? ' · ' + esc(a.jam_mulai) + (a.jam_selesai ? '–' + esc(a.jam_selesai) : '') : ''}</p>
          <p class="meta" style="margin:4px 0 0">${a.lokasi ? 'Tempat: ' + esc(a.lokasi) + ' · ' : ''}PIC: ${esc(a.pic || a.dibuat_oleh)}</p>${(a.kebutuhan || []).length ? `<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="meta">Kebutuhan surat:</span>${chipKebutuhan(a.id, a.kebutuhan)}</div>` : ''}${a.catatan ? `<p class="kecil" style="margin:8px 0 0;white-space:pre-wrap">${esc(a.catatan)}</p>` : ''}</div>
        <div class="chip-baris" style="align-self:flex-start"><button class="tombol" id="ubah-keg">${ikon('pena', 16)} Ubah</button>
          <a class="tombol utama" href="#/ajukan/surat/kegiatan/${encodeURIComponent(a.id)}">${ikon('surat', 16)} Ajukan surat</a><a class="tombol" href="#/ajukan/desain/kegiatan/${encodeURIComponent(a.id)}">${ikon('pena', 16)} Ajukan desain</a></div></section>
      <div class="grid-kegiatan"><div style="display:flex;flex-direction:column;gap:16px">
        <section class="kartu" style="overflow:hidden"><div class="kartu-kepala"><h2 style="flex:1">Pengajuan dana</h2><span class="meta">${fRp(totalDana)}${d.dana.length ? ` · disetujui ${fRp(setuju)}` : ''}</span><button class="tombol-mini" id="tambah-dana">${ikon('tambah', 12)} Dana</button></div>
          <div class="gulir-x"><table class="tabel tabel-dana"><thead><tr><th>Keperluan</th><th>Kebutuhan</th><th class="angka-kol">Harga</th><th>Dibutuhkan</th><th>Status</th></tr></thead><tbody>
          ${d.dana.map(x => `<tr data-dana="${esc(x.id)}"><td><b style="font-weight:500">${esc(x.keperluan)}</b><div class="meta">${esc(x.pic)}${x.rka ? ' · ' + esc(x.rka) : ''}</div></td><td class="keb">${esc(x.kebutuhan)}</td><td class="angka-kol">${fRp(x.harga)}</td><td style="white-space:nowrap">${esc(x.tanggal_dibutuhkan)}</td><td>${pilDana(x)}</td></tr>`).join('')
            || '<tr><td colspan="5" class="meta" style="padding:18px 20px">Belum ada pengajuan dana untuk kegiatan ini.</td></tr>'}</tbody></table></div></section>
        <section class="kartu" style="overflow:hidden"><div class="kartu-kepala"><h2 style="flex:1">Surat &amp; desain terkait</h2></div>
          <div class="gulir-x"><table class="tabel"><tbody>${d.surat.map(s => `<tr data-tiket="${esc(s.tiket)}"><td class="sel-label"><span class="kd w-${s.jenis === 'Desain' ? 'kuning' : 'biru'}">[${s.jenis === 'Desain' ? 'DSN' : 'SRT'}]</span> ${labelSurat(s, '#/tiket/' + encodeURIComponent(s.tiket))}</td><td class="meta" style="white-space:nowrap">${esc(s.atas_nama || s.dibuat_oleh)}</td><td>${pilTiket(s.status, s.substatus)}</td></tr>`).join('')
            || `<tr><td class="meta" style="padding:18px 20px">Belum ada. Klik <b>Ajukan surat</b> di atas: kegiatan ini otomatis terhubung.</td></tr>`}</tbody></table></div></section>
      </div><div style="display:flex;flex-direction:column;gap:16px">
        ${app.fitur('fitur_keperluan') ? `        <section class="kartu pad"><div style="display:flex;align-items:center;gap:8px"><h2 style="flex:1">Keperluan</h2><span class="meta">${d.keperluan.filter(k => k.status === 'Siap').length}/${d.keperluan.length} siap</span><button class="tombol-mini" id="tambah-kep">${ikon('tambah', 12)} Keperluan</button></div>
          <ul class="daftar-ck">${d.keperluan.map(k => `<li style="display:flex;gap:8px;align-items:flex-start"><span style="flex:1;min-width:0"><b style="font-weight:500">${esc(k.jenis)}</b> · ${esc(k.rincian)}${k.jumlah ? ` <span class="meta">(${esc(k.jumlah)})</span>` : ''}<div class="meta">${k.pic ? 'PIC ' + esc(k.pic) : ''}${k.catatan ? ' · ' + esc(k.catatan) : ''}</div></span>
            <select class="isian" style="width:auto;min-height:30px;font-size:12px" data-status-kep="${esc(k.id)}" aria-label="Status ${esc(k.jenis)}">${d.statusKeperluan.map(s => `<option ${s === k.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
            <button class="tombol-mini" data-ubah-kep="${esc(k.id)}" aria-label="Ubah">${ikon('pena', 12)}</button></li>`).join('') || '<li class="meta">Ruang, konsumsi, transportasi, dokumentasi, dan lainnya dicatat di sini.</li>'}</ul></section>` : ''}
        <section class="kartu pad"><h2>Riwayat</h2><ol class="linimasa-kasus">${d.log.map(l => `<li><b style="font-weight:500">${esc(l.pelaku)}</b> <span class="meta">${esc(l.aksi.replace(/_/g, ' '))}</span>${l.ke ? `<div class="kecil">${esc(l.ke)}</div>` : ''}<div class="meta">${esc(fTanggalWaktu(l.waktu))}</div></li>`).join('') || '<li class="meta">Belum ada.</li>'}</ol></section>
      </div></div>`;
    pasang();
  };
  const pasang = () => {
    $('#ubah-keg', w).onclick = async () => { const { formAgenda } = await import('../kalender.js'); formAgenda(app, d.kegiatan, () => muat()); };
    $('#tambah-dana', w).onclick = () => formDana(app, { kegiatan_id: d.kegiatan.id, kegiatan_judul: d.kegiatan.judul, bulan: d.kegiatan.tanggal_mulai.slice(0, 7), keperluan: d.kegiatan.judul }, {}, muat);
    $$('tr[data-dana]', w).forEach(tr => tr.onclick = () => formDana(app, { ...d.dana.find(x => x.id === tr.dataset.dana), kegiatan_judul: d.kegiatan.judul }, {}, muat));
    $$('tr[data-tiket]', w).forEach(tr => tr.onclick = e => { if (!e.target.closest('a')) location.hash = '#/tiket/' + encodeURIComponent(tr.dataset.tiket); });
    const tk = $('#tambah-kep', w); if (tk) tk.onclick = () => formKep({});
    $$('[data-ubah-kep]', w).forEach(b => b.onclick = () => formKep(d.keperluan.find(k => k.id === b.dataset.ubahKep)));
    $$('[data-status-kep]', w).forEach(s => s.onchange = async () => { const k = d.keperluan.find(x => x.id === s.dataset.statusKep); try { await api('simpanKeperluan', { ...k, status: s.value }); toast(`${k.jenis}: ${s.value}`); muat(); } catch (e) { toast(e.message, { galat: true }); } });
  };
  const formKep = async k => {
    const v = await modal({ judul: k.id ? 'Ubah keperluan' : 'Tambah keperluan', isi: `<div class="form-agenda">
      <div class="grid-2"><div class="isian-grup"><label for="k-jenis">Jenis</label><select id="k-jenis" class="isian">${d.jenisKeperluan.map(j => `<option ${j === k.jenis ? 'selected' : ''}>${j}</option>`).join('')}</select></div>
        <div class="isian-grup"><label for="k-status">Status</label><select id="k-status" class="isian">${d.statusKeperluan.map(s => `<option ${s === (k.status || 'Perlu') ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
      <div class="isian-grup" data-kolom="rincian"><label for="k-rinci">Rincian</label><input id="k-rinci" class="isian" value="${esc(k.rincian || '')}" placeholder="Mis. Ruang Sidang 1, 40 orang"><span class="pesan-galat"></span></div>
      <div class="grid-2"><div class="isian-grup"><label for="k-jml">Jumlah / ukuran</label><input id="k-jml" class="isian" value="${esc(k.jumlah || '')}" placeholder="Mis. 40 pax"></div>
        <div class="isian-grup"><label for="k-pic">PIC</label><input id="k-pic" class="isian" value="${esc(k.pic || '')}"></div></div>
      <div class="isian-grup"><label for="k-cat">Catatan</label><input id="k-cat" class="isian" value="${esc(k.catatan || '')}"></div></div>`,
      tombol: [...(k.id ? [{ label: 'Hapus', gaya: 'bahaya', periksa: async () => { if (!(await konfirmasi('Hapus keperluan?', k.rincian, 'Hapus', true))) return false; await api('hapusKeperluan', { id: k.id }); return true; } }] : []),
        { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Simpan', gaya: 'utama', periksa: async dl => {
          try { return await api('simpanKeperluan', { id: k.id, kegiatan_id: d.kegiatan.id, jenis: $('#k-jenis', dl).value, status: $('#k-status', dl).value, rincian: $('#k-rinci', dl).value, jumlah: $('#k-jml', dl).value, pic: $('#k-pic', dl).value, catatan: $('#k-cat', dl).value }); }
          catch (e) { if (e instanceof GalatApi && e.kolom) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
    if (v) { toast('Keperluan disimpan.'); muat(); }
  };
  try { await muat(); } catch (e) { w.innerHTML = `<div class="kartu pad"><h2>Kegiatan tidak bisa dibuka</h2><p class="redup">${esc(e.message)}</p><a href="#/dana/kegiatan">← Kegiatan</a></div>`; }
}
