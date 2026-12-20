// v3.3 — Kegiatan & Dana: pengganti sheet "PENGAJUAN DANA KEGIATAN DPI" (kolom sama, tab per bulan) + daftar kegiatan.
// Alur satu baris: Diajukan (siapa saja) → Ready (pengaju: lampiran lengkap) · Disetujui/Ditolak (admin/pimpinan) → Done (keuangan: sudah ditransfer/dipesan).
import { api, GalatApi, unggahObjek } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, tundaRingan, fTanggal, hariIni, BULAN_P, fRp, konfirmasi, daftarRka, chipRka, normalRka } from '../ui.js';
import { centangKebutuhan, bacaCentang, lupakan as lupakanKalender } from '../kalender.js';

const st = { tab: 'dana', bulan: '', q: '', status: '', persetujuan: '', pilih: new Set() };
const namaBulan = b => b === 'semua' ? 'Semua bulan' : `${BULAN_P[Number(b.slice(5)) - 1]} ${b.slice(0, 4)}`;
const ARTI = { Diajukan: 'Diajukan, lampiran belum lengkap', Ready: 'Lampiran lengkap (ditandai pengaju)', Done: 'Sudah ditransfer / dipesan (ditandai keuangan)' };
const pilStatus = s => `<span class="pil ${s === 'Done' ? 'hijau' : s === 'Ready' ? 'biru' : 'abu'}" title="${ARTI[s || 'Diajukan'] || ''}">${esc(s || 'Diajukan')}</span>`;
const pilSetuju = s => s === 'Disetujui' ? '<span class="pil hijau">Disetujui</span>' : s === 'Ditolak' ? '<span class="pil merah">Ditolak</span>' : '<span class="pil kuning">Menunggu</span>';
const angka = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;

export async function render(w, app, param = []) {
  if (!app.izin('dana_ajukan')) { w.innerHTML = '<div class="kartu pad"><h2>Belum ada akses</h2><p class="redup">Modul ini butuh Pass Key. Keluar lalu masuk lagi dengan Pass Key, atau minta admin membuatkannya.</p></div>'; return; }
  st.tab = param[0] === 'kegiatan' ? 'kegiatan' : 'dana';
  if (!st.bulan) st.bulan = hariIni().slice(0, 7);
  st.pilih.clear();
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Kegiatan &amp; <em>Dana</em></h1>
      <div class="tab" role="tablist"><a role="tab" href="#/dana" aria-selected="${st.tab === 'dana'}">Pengajuan dana</a><a role="tab" href="#/dana/kegiatan" aria-selected="${st.tab === 'kegiatan'}">Kegiatan</a></div></div>
    <div id="isi-dana"><div class="kerangka" style="height:240px"></div></div>`;
  const isi = $('#isi-dana', w);
  if (st.tab === 'kegiatan') return tabKegiatan(isi, app);
  return tabDana(isi, app);
}

// ---------------------------------------------------------------- tab Pengajuan dana
async function tabDana(isi, app) {
  let d;
  const muat = async () => { d = await api('daftarDana', { bulan: st.bulan, q: st.q, status: st.status, persetujuan: st.persetujuan }); gambar(); };
  const gambar = () => {
    const b = d.bisa, bulanAda = new Set(d.bulanDaftar.map(x => x.bulan)); bulanAda.add(hariIni().slice(0, 7)); bulanAda.add(st.bulan);
    const bulan = [...bulanAda].filter(x => x !== 'semua').sort().reverse();
    const r = d.ringkasan;
    isi.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">
      <div class="bulan-tab" role="tablist" aria-label="Bulan">${bulan.map(x => `<button type="button" data-bulan="${x}" aria-pressed="${st.bulan === x}">${namaBulan(x)}${(d.bulanDaftar.find(y => y.bulan === x) || {}).n ? ` <span class="meta">${d.bulanDaftar.find(y => y.bulan === x).n}</span>` : ''}</button>`).join('')}<button type="button" data-bulan="semua" aria-pressed="${st.bulan === 'semua'}">Semua</button></div>
      <div class="ringkas-dana">
        <div class="angka"><span class="meta">Total ${esc(namaBulan(st.bulan))}</span><b>${fRp(r.total)}</b><span class="meta">${r.n} baris</span></div>
        <div class="angka"><span class="meta">Menunggu persetujuan</span><b>${r.menunggu}</b><span class="meta">baris</span></div>
        <div class="angka"><span class="meta">Disetujui</span><b>${fRp(r.disetujui)}</b></div>
        <div class="angka"><span class="meta">Done (sudah ditransfer/dipesan)</span><b>${fRp(r.done)}</b><span class="meta">Ready (lampiran lengkap) ${fRp(r.ready)}</span></div></div>
      <p class="meta" style="margin:0">Alur: <b>Diajukan</b> → pengaju menandai <b>Ready</b> saat lampiran lengkap · Admin/Pimpinan <b>menyetujui</b> → Keuangan menandai <b>Done</b> setelah ditransfer/dipesan.</p>
      <section class="kartu" style="overflow:hidden">
        <div class="kartu-kepala"><div class="isian-bungkus" style="flex:1 1 240px"><label class="sr" for="q-dana">Cari</label><input id="q-dana" class="isian" placeholder="Cari PIC, RKA, kegiatan, kebutuhan…" value="${esc(st.q)}"></div>
          <select id="f-status" class="isian" style="width:auto" aria-label="Status"><option value="">Semua status</option>${d.status.map(s => `<option ${st.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <select id="f-setuju" class="isian" style="width:auto" aria-label="Persetujuan"><option value="">Semua persetujuan</option><option value="menunggu" ${st.persetujuan === 'menunggu' ? 'selected' : ''}>Menunggu</option><option ${st.persetujuan === 'Disetujui' ? 'selected' : ''}>Disetujui</option><option ${st.persetujuan === 'Ditolak' ? 'selected' : ''}>Ditolak</option></select>
          <button class="tombol hantu" id="btn-csv">${ikon('unduh', 16)} CSV</button>${b.status ? `<button class="tombol hantu" id="btn-impor">${ikon('unggah', 16)} Impor sheet</button>` : ''}
          <button class="tombol utama" id="btn-ajukan">${ikon('tambah', 16)} Ajukan dana</button></div>
        <div class="gulir-x"><table class="tabel tabel-dana"><thead><tr><th><input type="checkbox" id="pilih-semua" aria-label="Pilih semua"></th><th>No</th><th>PIC</th><th>RKA</th><th>Nama kegiatan / keperluan</th><th>Kebutuhan</th><th class="angka-kol">Jml</th><th class="angka-kol">Harga</th><th>Dibutuhkan</th><th>Lampiran</th><th>Dokumen</th><th>Status</th><th>Approval</th></tr></thead>
          <tbody>${d.baris.map((x, i) => `<tr data-id="${esc(x.id)}" class="${st.pilih.has(x.id) ? 'dipilih' : ''}"><td><input type="checkbox" data-pilih="${esc(x.id)}" ${st.pilih.has(x.id) ? 'checked' : ''} aria-label="Pilih ${esc(x.keperluan)}"></td>
            <td>${i + 1}</td><td>${esc(x.pic)}</td><td>${chipRka(app, x.rka)}</td>
            <td><b style="font-weight:500">${esc(x.keperluan)}</b>${x.kegiatan_id ? `<div><a class="kecil" href="#/kegiatan/${encodeURIComponent(x.kegiatan_id)}"><span class="kd w-magenta">[AGN]</span> ${esc(x.kegiatan_judul || x.kegiatan_id)}</a></div>` : ''}${st.bulan === 'semua' ? `<div class="meta">${esc(namaBulan(x.bulan))}</div>` : ''}</td>
            <td class="keb">${esc(x.kebutuhan)}</td><td class="angka-kol">${esc(x.jumlah)}</td><td class="angka-kol">${fRp(x.harga)}</td>
            <td style="white-space:nowrap">${/^\d{4}-\d{2}-\d{2}$/.test(x.tanggal_dibutuhkan) ? esc(fTanggal(x.tanggal_dibutuhkan)) : esc(x.tanggal_dibutuhkan)}</td><td>${esc(x.lampiran)}</td>
            <td class="dok">${x.dokumen ? x.dokumen.split('\n').map((u, n) => /^https:\/\//i.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${ikon('tautan', 12)} Dokumen ${n + 1}</a>` : `<span class="meta" title="${esc(u)}">${ikon('arsip', 12)} ${esc(u.length > 28 ? u.slice(0, 26) + '…' : u)}</span>`).join('') : '—'}</td>
            <td>${pilStatus(x.status)}</td><td>${pilSetuju(x.persetujuan)}${x.disetujui_oleh ? `<div class="meta">${esc(x.disetujui_oleh)}</div>` : ''}</td></tr>`).join('')
            || `<tr><td colspan="13" class="redup" style="padding:28px 20px">Belum ada pengajuan dana ${st.bulan === 'semua' ? '' : 'di ' + esc(namaBulan(st.bulan))}. Klik <b>Ajukan dana</b>.</td></tr>`}</tbody>
          ${d.baris.length ? `<tfoot><tr><td colspan="7">Total</td><td class="angka-kol">${fRp(r.total)}</td><td colspan="5"></td></tr></tfoot>` : ''}</table></div></section>
      <div class="bilah-massal" id="bilah-dana" hidden><b id="n-pilih"></b>
        ${b.setuju ? '<button class="tombol utama" data-massal="setuju">Setujui</button><button class="tombol" data-massal="tolak">Tolak</button>' : ''}
        <button class="tombol" data-massal="Ready" title="Lampiran sudah lengkap (pengaju)">Ready: lampiran lengkap</button>
        ${b.status ? '<button class="tombol" data-massal="Done" title="Sudah ditransfer / dipesan (keuangan)">Done: sudah ditransfer</button>' : ''}
        <button class="tombol hantu" data-massal="batal">Batal pilih</button></div></div>`;
    pasang();
  };
  const pasang = () => {
    $$('[data-bulan]', isi).forEach(x => x.onclick = () => { st.bulan = x.dataset.bulan; st.pilih.clear(); muat(); });
    $('#q-dana', isi).addEventListener('input', tundaRingan(e => { st.q = e.target.value.trim(); muat().then(() => { const q = $('#q-dana', isi); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 350));
    $('#f-status', isi).onchange = e => { st.status = e.target.value; muat(); };
    $('#f-setuju', isi).onchange = e => { st.persetujuan = e.target.value; muat(); };
    $('#btn-ajukan', isi).onclick = () => formDana(app, { bulan: st.bulan === 'semua' ? '' : st.bulan }, d, muat);
    $('#btn-csv', isi).onclick = () => unduhCsv(d.baris, st.bulan);
    const bi = $('#btn-impor', isi); if (bi) bi.onclick = () => imporSheet(app, muat);
    const segarBilah = () => { const bl = $('#bilah-dana', isi); bl.hidden = !st.pilih.size; $('#n-pilih', isi).textContent = `${st.pilih.size} dipilih · ${fRp(d.baris.filter(x => st.pilih.has(x.id)).reduce((a, x) => a + angka(x.harga), 0))}`; };
    $$('[data-pilih]', isi).forEach(c => c.onchange = () => { c.checked ? st.pilih.add(c.dataset.pilih) : st.pilih.delete(c.dataset.pilih); c.closest('tr').classList.toggle('dipilih', c.checked); segarBilah(); });
    $('#pilih-semua', isi).onchange = e => { $$('[data-pilih]', isi).forEach(c => { c.checked = e.target.checked; e.target.checked ? st.pilih.add(c.dataset.pilih) : st.pilih.delete(c.dataset.pilih); c.closest('tr').classList.toggle('dipilih', c.checked); }); segarBilah(); };
    $$('tr[data-id]', isi).forEach(tr => tr.onclick = e => { if (e.target.closest('a,input,button')) return; formDana(app, d.baris.find(x => x.id === tr.dataset.id), d, muat); });
    $$('[data-massal]', isi).forEach(x => x.onclick = async () => {
      const m = x.dataset.massal, ids = [...st.pilih];
      if (m === 'batal') { st.pilih.clear(); gambar(); return; }
      let data = { ids };
      if (m === 'setuju') data.persetujuan = 'Disetujui';
      else if (m === 'tolak') {
        const v = await modal({ judul: `Tolak ${ids.length} pengajuan dana`, isi: '<div class="isian-grup" data-kolom="catatan"><label for="m-cat">Alasan</label><textarea id="m-cat" class="isian" rows="3"></textarea><span class="pesan-galat"></span></div>',
          tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Tolak', gaya: 'bahaya', periksa: dl => $('#m-cat', dl).value.trim() || (tampilkanGalat(dl, { catatan: 'Alasan wajib.' }), false) }] });
        if (!v) return; data = { ids, persetujuan: 'Ditolak', catatan: v };
      } else data.status = m;
      try { const r = await api('aturDana', data); toast(`${r.diubah} baris diperbarui.`); st.pilih.clear(); muat(); } catch (e) { toast(e.message, { galat: true, lama: 8000 }); }
    });
    segarBilah();
  };
  try { await muat(); } catch (e) { isi.innerHTML = `<div class="kartu pad">${esc(e.message)}</div>`; }
}

/** Form tambah/ubah satu baris dana. Dipakai juga di halaman Kegiatan. */
export async function formDana(app, x = {}, konteks = {}, selesai) {
  const baru = !x.id, saya = ((app.ref && app.ref.pengguna) || []).find(u => u.nama === app.nama);
  let kegiatan = [];
  try { kegiatan = (await api('daftarKegiatan', { dari: (x.bulan || hariIni().slice(0, 7)) + '-01' })).kegiatan; } catch (e) {}
  const bisaHapus = !baru && (app.admin || x.dibuat_oleh === app.nama);
  const v = await modal({ judul: baru ? 'Ajukan dana' : 'Rincian dana', isi: `<div class="form-agenda">
    ${!baru ? `<p class="meta" style="margin:0">${pilStatus(x.status)} ${pilSetuju(x.persetujuan)} · diajukan ${esc(x.dibuat_oleh)}${x.disetujui_oleh ? ' · ' + esc(x.persetujuan) + ' oleh ' + esc(x.disetujui_oleh) : ''}</p>` : ''}
    <div class="isian-grup" data-kolom="kegiatan_id"><label for="d-keg">Kegiatan (opsional, dari Agenda)</label><select id="d-keg" class="isian"><option value="">— Tanpa kegiatan —</option>${kegiatan.map(k => `<option value="${esc(k.id)}" ${k.id === x.kegiatan_id ? 'selected' : ''}>${esc(k.tanggal_mulai)} · ${esc(k.judul)}</option>`).join('')}${x.kegiatan_id && !kegiatan.some(k => k.id === x.kegiatan_id) ? `<option value="${esc(x.kegiatan_id)}" selected>${esc(x.kegiatan_judul || x.kegiatan_id)}</option>` : ''}${baru || !x.kegiatan_id ? '<option value="_baru">+ Kegiatan baru (muncul di Agenda Beranda)</option>' : ''}</select><span class="pesan-galat"></span></div>
    <div class="keg-baru" id="d-kegbaru" hidden><b class="kecil">Kegiatan baru</b>
      <div class="isian-grup" data-kolom="kb_judul"><label for="kb-judul">Nama kegiatan</label><input id="kb-judul" class="isian" maxlength="120" placeholder="Kosong = sama dengan nama keperluan"><span class="pesan-galat"></span></div>
      <div class="grid-2"><div class="isian-grup" data-kolom="kb_tanggal_mulai"><label for="kb-mulai">Tanggal kegiatan</label><input id="kb-mulai" type="date" class="isian"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="kb_tanggal_selesai"><label for="kb-selesai">Sampai (opsional)</label><input id="kb-selesai" type="date" class="isian"><span class="pesan-galat"></span></div></div>
      ${centangKebutuhan([], 'kb')}</div>
    <div class="grid-2"><div class="isian-grup"><label for="d-pic">PIC</label><input id="d-pic" class="isian" value="${esc(x.pic || (saya && saya.nama_panggilan) || '')}" list="d-pic-saran"><datalist id="d-pic-saran">${((app.ref && app.ref.pengguna) || []).map(u => `<option value="${esc(u.nama_panggilan || u.nama)}">`).join('')}</datalist></div>
    </div>
    <fieldset class="isian-grup" style="border:0;padding:0;margin:0"><legend class="kecil" style="font-weight:500;margin-bottom:6px">Kode RKA</legend><div class="pilih-rka">
      ${[...daftarRka(app), ...(x.rka && !daftarRka(app).some(r => r.kode === normalRka(app, x.rka)) ? [{ kode: x.rka }] : [])].map(r => `<label><input type="radio" name="d-rka" value="${esc(r.kode)}" ${normalRka(app, x.rka) === r.kode ? 'checked' : ''}>${chipRka(app, r.kode)}</label>`).join('')}
      <label><input type="radio" name="d-rka" value="" ${!x.rka ? 'checked' : ''}><span class="chip-rka rka-abu">Tanpa RKA</span></label></div></fieldset>
    <div class="isian-grup" data-kolom="keperluan"><label for="d-kep">Nama kegiatan / keperluan</label><input id="d-kep" class="isian" value="${esc(x.keperluan || '')}" placeholder="Mis. Layanan Aplikasi VISA"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="d-keb">Kebutuhan (rincian)</label><textarea id="d-keb" class="isian" rows="3" placeholder="Mis. Proses VISA C22A (60 hari) – Academic Internship, 1 orang">${esc(x.kebutuhan || '')}</textarea></div>
    <div class="grid-2"><div class="isian-grup"><label for="d-jml">Jumlah</label><input id="d-jml" class="isian" inputmode="numeric" value="${esc(x.jumlah || '1')}"></div>
      <div class="isian-grup" data-kolom="harga"><label for="d-harga">Harga total (Rp)</label><input id="d-harga" class="isian" inputmode="numeric" value="${esc(x.harga || '')}" placeholder="3000000"><span class="pesan-galat"></span></div></div>
    <div class="grid-2"><div class="isian-grup"><label for="d-tgl">Tanggal dibutuhkan</label><input id="d-tgl" class="isian" value="${esc(x.tanggal_dibutuhkan || '')}" placeholder="YYYY-MM-DD atau Segera" list="d-tgl-saran"><datalist id="d-tgl-saran"><option value="Segera"><option value="${hariIni()}"></datalist></div>
      <div class="isian-grup"><label for="d-lamp">Lampiran (jenis bukti)</label><input id="d-lamp" class="isian" value="${esc(x.lampiran || '')}" placeholder="Mis. Invoice imigrasi & bukti bayar"></div></div>
    <div class="isian-grup" data-kolom="dokumen"><label for="d-dok">Dokumen (tautan Drive atau nama berkas, satu per baris)</label><textarea id="d-dok" class="isian" rows="2" placeholder="https://drive.google.com/…">${esc(x.dokumen || '')}</textarea><span class="pesan-galat"></span></div>
    <div class="isian-grup" data-kolom="berkas"><label for="d-berkas">…atau unggah berkas ke Drive</label><input id="d-berkas" type="file" class="isian" accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="d-cat">Catatan</label><input id="d-cat" class="isian" value="${esc(x.catatan || '')}"></div>
    <input type="hidden" id="d-bulan" value="${esc(x.bulan || '')}"></div>`,
    saatBuka: dl => { const sel = $('#d-keg', dl), kb = $('#d-kegbaru', dl); const ganti = () => { kb.hidden = sel.value !== '_baru'; if (!kb.hidden && !$('#kb-mulai', dl).value) $('#kb-mulai', dl).focus(); }; sel.onchange = ganti; ganti(); },
    tombol: [...(!baru && x.status === 'Diajukan' && (x.dibuat_oleh === app.nama || app.admin) ? [{ label: 'Lampiran lengkap → Ready', periksa: async () => { try { await api('aturDana', { ids: [x.id], status: 'Ready' }); return 'ready'; } catch (e) { toast(e.message, { galat: true }); return false; } } }] : []),
      ...(bisaHapus ? [{ label: 'Hapus', gaya: 'bahaya', periksa: async () => { if (!(await konfirmasi('Hapus baris dana?', x.keperluan, 'Hapus', true))) return false; try { await api('hapusDana', { id: x.id }); return 'hapus'; } catch (e) { toast(e.message, { galat: true }); return false; } } }] : []),
      { label: 'Batal', nilai: null, gaya: 'hantu' }, { label: baru ? 'Ajukan' : 'Simpan', gaya: 'utama', periksa: async dl => {
        const berkas = $('#d-berkas', dl).files[0];
        try {
          const r = await api('simpanDana', { id: x.id, versi: x.versi, bulan: $('#d-bulan', dl).value, kegiatan_id: $('#d-keg', dl).value, pic: $('#d-pic', dl).value, rka: (dl.querySelector('input[name="d-rka"]:checked') || {}).value || '',
            ...($('#d-keg', dl).value === '_baru' ? { kegiatan_id: '', kegiatan_baru: { judul: $('#kb-judul', dl).value, tanggal_mulai: $('#kb-mulai', dl).value, tanggal_selesai: $('#kb-selesai', dl).value, kebutuhan_surat: bacaCentang(dl, 'kb') } } : {}),
            keperluan: $('#d-kep', dl).value, kebutuhan: $('#d-keb', dl).value, jumlah: $('#d-jml', dl).value, harga: $('#d-harga', dl).value, tanggal_dibutuhkan: $('#d-tgl', dl).value,
            lampiran: $('#d-lamp', dl).value, dokumen: $('#d-dok', dl).value, catatan: $('#d-cat', dl).value });
          if (berkas) { const tb = dl.querySelectorAll('.aksi .tombol'); tb[tb.length - 1].textContent = 'Mengunggah…'; await unggahObjek({ tujuan: 'dana', objek: r.id }, berkas); }
          return r.reset ? 'reset' : 'ok';
        } catch (e) { if (e instanceof GalatApi && e.kolom && !e.kolom._konflik) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true, lama: 8000 }); return false; } } }] });
  if (!v) return;
  if (v === 'hapus') toast('Baris dana dihapus.', { aksi: 'Urungkan', lama: 6000, saatAksi: async () => { await api('hapusDana', { id: x.id, pulihkan: true }); selesai && selesai(); } });
  else if (v === 'ready') toast('Ditandai Ready: lampiran lengkap.');
  else toast(v === 'reset' ? 'Tersimpan. Nilai berubah, jadi persetujuan perlu diulang.' : baru ? 'Pengajuan dana terkirim.' : 'Perubahan tersimpan.');
  lupakanKalender();
  selesai && selesai();
}

function unduhCsv(baris, bulan) {
  const kol = ['No', 'PIC', 'RKA', 'Nama Kegiatan/Keperluan', 'Kegiatan (agenda)', 'Kebutuhan', 'Jumlah', 'Harga', 'Tanggal Dibutuhkan', 'Lampiran', 'Document', 'Status', 'Approval'];
  const sel = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const isi = [kol.map(sel).join(','), ...baris.map((x, i) => [i + 1, x.pic, x.rka, x.keperluan, x.kegiatan_judul || '', x.kebutuhan, x.jumlah, x.harga, x.tanggal_dibutuhkan, x.lampiran, x.dokumen, x.status, x.persetujuan || 'Menunggu'].map(sel).join(','))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + isi], { type: 'text/csv;charset=utf-8' })); a.download = `Pengajuan dana ${bulan}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

/** Impor dari sheet lama (unduh tab bulan sebagai .xlsx/.csv) → pratinjau → terapkan. Kolom dikenali dari judulnya. */
async function imporSheet(app, selesai) {
  const ALIAS = { pic: /^pic$/i, rka: /^rka/i, keperluan: /nama kegiatan|keperluan/i, kebutuhan: /^kebutuhan/i, jumlah: /^jumlah|^qty/i, harga: /^harga|nominal|biaya/i,
    tanggal_dibutuhkan: /tanggal dibutuhkan|dibutuhkan/i, lampiran: /^lampiran/i, dokumen: /^document|^dokumen/i, status: /^status/i, persetujuan: /approval|persetujuan/i };
  let baris = [];
  const v = await modal({ judul: 'Impor dari sheet pengajuan dana', isi: `<div class="form-agenda">
    <p class="meta" style="margin:0">Di Google Sheets: buka tab bulan → File → Download → .xlsx atau .csv. Kolom dikenali dari judulnya (PIC, RKA, Nama Kegiatan/Keperluan, Kebutuhan, Jumlah, Harga, Tanggal Dibutuhkan, Lampiran, Document, Status, Approval). Baris yang sudah ada tidak digandakan.</p>
    <div class="isian-grup" data-kolom="bulan"><label for="i-bulan">Masuk ke bulan</label><input id="i-bulan" type="month" class="isian" value="${st.bulan === 'semua' ? hariIni().slice(0, 7) : st.bulan}"><span class="pesan-galat"></span></div>
    <div class="isian-grup"><label for="i-berkas">Berkas .xlsx / .csv</label><input id="i-berkas" type="file" class="isian" accept=".xlsx,.xls,.csv"></div>
    <div id="i-pratinjau" class="meta"></div></div>`,
    saatBuka: dl => {
      const pratinjau = async () => {
        const f = $('#i-berkas', dl).files[0]; if (!f) return;
        $('#i-pratinjau', dl).textContent = 'Membaca…';
        try {
          if (!window.XLSX) await new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js'; s.onload = ok; s.onerror = () => gagal(new Error('Pembaca Excel gagal dimuat.')); document.head.appendChild(s); });
          const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
          const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false });
          const iH = rows.findIndex(r => r.some(c => /nama kegiatan|keperluan/i.test(String(c))));
          if (iH < 0) throw new Error('Baris judul kolom tidak ditemukan (cari "Nama Kegiatan/Keperluan").');
          const h = rows[iH].map(String), peta = {};
          Object.entries(ALIAS).forEach(([k, re]) => { const i = h.findIndex(c => re.test(c.trim())); if (i >= 0) peta[k] = i; });
          baris = rows.slice(iH + 1).map(r => Object.fromEntries(Object.entries(peta).map(([k, i]) => [k, r[i]]))).filter(r => String(r.keperluan || '').trim()).map(r => ({ ...r, rka: normalRka(app, r.rka) }));
          const p = await api('imporDana', { bulan: $('#i-bulan', dl).value, baris });
          $('#i-pratinjau', dl).innerHTML = `<span class="pil hijau">${p.baru} baru</span> <span class="pil abu">${p.sama} sudah ada</span> ${p.dibuang ? `<span class="pil kuning">${p.dibuang} dilewati (tanpa nama/harga)</span>` : ''}<br>Kolom dikenali: ${Object.keys(peta).join(', ')}`;
        } catch (e) { $('#i-pratinjau', dl).innerHTML = `<span class="pil merah">${esc(e.message)}</span>`; }
      };
      $('#i-berkas', dl).onchange = pratinjau; $('#i-bulan', dl).onchange = pratinjau;
    },
    tombol: [{ label: 'Batal', nilai: null, gaya: 'hantu' }, { label: 'Terapkan impor', gaya: 'utama', periksa: async dl => {
      if (!baris.length) { toast('Pilih berkas dulu.', { galat: true }); return false; }
      try { return await api('imporDana', { bulan: $('#i-bulan', dl).value, baris, terapkan: true }); } catch (e) { if (e instanceof GalatApi && e.kolom) tampilkanGalat(dl, e.kolom, e.message); else toast(e.message, { galat: true }); return false; } } }] });
  if (v) { toast(`${v.ditambah} baris diimpor.`); selesai(); }
}

// ---------------------------------------------------------------- tab Kegiatan
async function tabKegiatan(isi, app) {
  const { formAgenda } = await import('../kalender.js');
  const muat = async () => {
    const d = await api('daftarKegiatan', { dari: hariIni().slice(0, 7) + '-01' });
    const kini = hariIni();
    isi.innerHTML = `<section class="kartu" style="overflow:hidden"><div class="kartu-kepala"><h2 style="flex:1">Kegiatan bulan ini &amp; mendatang</h2><button class="tombol utama" id="keg-baru">${ikon('tambah', 16)} Kegiatan</button></div>
      <p class="meta" style="margin:0;padding:10px 20px">Kegiatan = agenda DPI. Buka satu kegiatan untuk mengajukan dana, mencatat keperluan (ruang, konsumsi, …), dan mengajukan surat/desain terkait. Semuanya tampil di kalender Beranda sebagai <span class="kd w-magenta">[AGN]</span>.</p>
      <div class="daftar-keg">${d.kegiatan.map(k => `<a class="baris-keg" href="#/kegiatan/${encodeURIComponent(k.id)}" style="${k.tanggal_mulai < kini && (k.tanggal_selesai || k.tanggal_mulai) < kini ? 'opacity:.6' : ''}">
        <span class="tgl"><b>${Number(k.tanggal_mulai.slice(8))}</b>${esc(BULAN_P[Number(k.tanggal_mulai.slice(5, 7)) - 1].slice(0, 3))}${k.jam_mulai ? ' · ' + esc(k.jam_mulai) : ''}</span>
        <span style="min-width:0"><b style="font-weight:500">${esc(k.judul)}</b><span class="meta" style="display:block">${esc([k.lokasi, k.pic].filter(Boolean).join(' · ') || 'Tanpa tempat/PIC')}</span></span>
        <span class="lencana-baris">${k.kebutuhan.length ? `<span class="chip-keb ${k.kebutuhan.every(x => x.tiket) ? 'sudah' : 'perlu'}" title="${esc(k.kebutuhan.map(x => (x.tiket ? '✓ ' : '• ') + x.nama).join(', '))}">Surat ${k.kebutuhan.filter(x => x.tiket).length}/${k.kebutuhan.length}</span>` : ''}${k.dana.n ? `<span class="lencana">${ikon('koin', 12)} ${fRp(k.dana.total)}${k.dana.setuju < k.dana.n ? ` · ${k.dana.n - k.dana.setuju} menunggu` : ''}</span>` : ''}${k.keperluan.n && app.fitur('fitur_keperluan') ? `<span class="lencana">Keperluan ${k.keperluan.siap}/${k.keperluan.n} siap</span>` : ''}${k.surat ? `<span class="lencana"><span class="kd w-biru">SRT</span> ${k.surat}</span>` : ''}</span></a>`).join('')
        || '<p class="meta" style="padding:20px;margin:0">Belum ada kegiatan bulan ini. Klik <b>Kegiatan</b> untuk membuat.</p>'}</div></section>`;
    $('#keg-baru', isi).onclick = () => formAgenda(app, { tanggal_mulai: kini }, r => { if (r && r.id) location.hash = '#/kegiatan/' + r.id; else muat(); });
  };
  try { await muat(); } catch (e) { isi.innerHTML = `<div class="kartu pad">${esc(e.message)}</div>`; }
}
