// Nomor surat (R3): kalender bulanan, input rentang + pratinjau instan, daftar nomor per tanggal, catat manual (admin).
import { api, GalatApi } from '../api.js';
import { esc, ikon, $, $$, toast, modal, tampilkanGalat, bersihkanGalat, fTanggal, hariIni, BULAN_P, salin, goyang } from '../ui.js';

let bulan = hariIni().slice(0, 7), dipilih = hariIni();

/** Sama persis dengan server (nomor.uraiRentang): "58257-58286" · "58257, 58260" */
function urai(teks) {
  const hasil = new Set(); let galat = '';
  String(teks || '').split(/[,;\s]+/).filter(Boolean).forEach(bag => {
    const m = bag.match(/^(\d{1,7})(?:[-–](\d{1,7}))?$/);
    if (!m) { galat = `Format tidak dikenali: "${bag}"`; return; }
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    if (b < a) { galat = `Rentang terbalik: "${bag}"`; return; }
    if (b - a > 500) { galat = 'Maksimal 500 nomor sekali tambah.'; return; }
    for (let n = a; n <= b; n++) hasil.add(n);
  });
  const arr = [...hasil].sort((x, y) => x - y);
  if (arr.length > 500) galat = 'Maksimal 500 nomor sekali tambah.';
  return { arr, galat };
}

/** v2.3 (#2): staf → "Ingatkan admin" (WA ke admin DPI HUB); admin → "Minta jatah via WA" ke petugas nomor IPB seperti sebelumnya. */
function tombolWa(app, p) {
  if (!p) return '';
  const hari = fTanggal(hariIni(), true).split(',')[0], tanggal = fTanggal(hariIni(), true).split(', ')[1] || '';
  const isi = t => encodeURIComponent(String(t || '').replace('{hari}', hari).replace('{tanggal}', tanggal).replace('{nama}', app.nama || ''));
  if (app.admin) return p.wa_nomor_surat ? `<a class="tombol" target="_blank" rel="noopener" href="https://wa.me/${esc(p.wa_nomor_surat)}?text=${isi(p.wa_nomor_surat_teks)}">${ikon('wa')} Minta jatah via WA</a>` : '';
  const no = p.wa_admin_nomor || '6289603787344';
  const teks = p.wa_admin_nomor_teks || 'Halo Admin DPI HUB, mohon dibantu jatah nomor surat untuk {hari}, {tanggal}. Terima kasih. ({nama})';
  return `<a class="tombol" target="_blank" rel="noopener" href="https://wa.me/${esc(no)}?text=${isi(teks)}" title="Kirim pengingat ke admin lewat WhatsApp">${ikon('wa')} Ingatkan admin soal nomor surat</a>`;
}

export async function render(w, app) {
  const wa = app.ref && app.ref.pengaturan;
  w.innerHTML = `<div class="atas"><h1 style="margin-right:auto">Nomor <em>surat</em></h1>
      ${tombolWa(app, wa)}</div>
    <div class="dua-kolom">
      <div class="lebar">
        <section class="kartu pad" style="display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;align-items:center;gap:8px"><button class="tombol ikon" id="prev" aria-label="Bulan sebelumnya">‹</button><h2 id="judul-bulan" style="flex:1;text-align:center"></h2><button class="tombol ikon" id="next" aria-label="Bulan berikutnya">›</button></div>
          <div class="kalender" id="kal"></div>
          <div class="chip-baris meta"><span class="pil biru">ada sisa</span><span class="pil kuning">habis terpakai</span><span class="pil abu">tanpa jatah</span></div>
        </section>
        <section class="kartu" style="overflow:hidden"><div class="kartu-kepala"><h2 id="judul-tgl"></h2><span class="meta" id="ringkas-tgl"></span></div>
          <div id="status-sinkron"></div>
          <div class="gulir-x"><table class="tabel tabel-nomor"><thead><tr><th>Nomor</th><th>Format</th><th>Nama Pemakai</th><th>Keterangan</th></tr></thead><tbody id="daftar"></tbody></table></div></section>
      </div>
      ${app.admin ? `<aside class="samping"><form class="kartu-gradien" id="f-tambah" novalidate><div class="isi">
        <h2>Tambah jatah nomor</h2>
        <div class="isian-grup" data-kolom="tanggal_terima"><label for="t-tgl">Tanggal terima</label><input id="t-tgl" type="date" class="isian" value="${hariIni()}"><span class="pesan-galat"></span></div>
        <div class="isian-grup" data-kolom="teks_rentang"><label for="t-rentang">Nomor (rentang)</label><input id="t-rentang" class="isian" placeholder="58257-58286" inputmode="numeric"><span class="pesan-galat"></span></div>
        <div id="pratinjau" class="kecil redup" aria-live="polite">Contoh: 58257-58286 atau 58257, 58260</div>
        <button class="tombol utama" type="submit">Simpan sekaligus</button></div></form></aside>` : ''}
    </div>`;
  $('#prev', w).onclick = () => { geserBulan(-1); muat(w, app); };
  $('#next', w).onclick = () => { geserBulan(1); muat(w, app); };
  const f = $('#f-tambah', w);
  if (f) {
    const ri = $('#t-rentang', f), pv = $('#pratinjau', f);
    ri.addEventListener('input', () => {
      const { arr, galat } = urai(ri.value);
      pv.innerHTML = galat ? `<span style="color:var(--pil-merah-t)">${esc(galat)}</span>` : arr.length ? `<b class="angka-pop" style="color:var(--teks)">${arr.length} nomor</b>, ${arr[0]}–${arr[arr.length - 1]}` : 'Contoh: 58257-58286 atau 58257, 58260';
    });
    f.addEventListener('submit', async e => {
      e.preventDefault(); bersihkanGalat(f);
      const { arr, galat } = urai(ri.value);
      if (galat || !arr.length) return tampilkanGalat(f, { teks_rentang: galat || 'Isi nomor terlebih dahulu.' });
      try {
        const r = await api('tambahBankNomor', { tanggal_terima: $('#t-tgl', f).value, teks_rentang: ri.value });
        toast(`${r.ditambah} nomor ditambahkan${r.dilewati.length ? `, ${r.dilewati.length} sudah ada` : ''}.`);
        ri.value = ''; pv.textContent = 'Contoh: 58257-58286 atau 58257, 58260';
        dipilih = $('#t-tgl', f).value; bulan = dipilih.slice(0, 7); muat(w, app);
      } catch (x) { if (x instanceof GalatApi) tampilkanGalat(f, x.kolom, x.message); }
    });
  }
  muat(w, app);
}
function geserBulan(n) { const [y, m] = bulan.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); bulan = d.toISOString().slice(0, 7); }

async function muat(w, app) {
  const [y, m] = bulan.split('-').map(Number);
  $('#judul-bulan', w).textContent = `${BULAN_P[m - 1]} ${y}`;
  let d;
  try { d = await api('daftarBankNomor', { bulan, tanggal: dipilih.startsWith(bulan) ? dipilih : '' }); } catch (e) { return toast(e.message, { galat: true }); }
  const peta = {}; d.kalender.forEach(k => { peta[k.tanggal] = k; });
  const awal = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), jml = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const kotak = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(h => `<span class="hari">${h}</span>`);
  for (let i = 0; i < awal; i++) kotak.push('<span class="kosong"></span>');
  for (let t = 1; t <= jml; t++) {
    const iso = `${bulan}-${String(t).padStart(2, '0')}`, k = peta[iso];
    const cls = k ? (k.sisa ? 'ada' : 'habis') : '';
    kotak.push(`<button type="button" class="${cls} ${iso === hariIni() ? 'ini' : ''}" data-tgl="${iso}" aria-pressed="${iso === dipilih}" aria-label="${fTanggal(iso, true)}${k ? `, ${k.sisa} dari ${k.total} tersisa` : ', tanpa jatah'}">${t}<small>${k ? `${k.sisa}/${k.total}` : ''}</small></button>`);
  }
  $('#kal', w).innerHTML = kotak.join('');
  $$('#kal [data-tgl]', w).forEach(b => b.onclick = () => { dipilih = b.dataset.tgl; muat(w, app); });
  $('#judul-tgl', w).textContent = dipilih.startsWith(bulan) ? fTanggal(dipilih, true) : 'Pilih tanggal';
  const k = peta[dipilih];
  $('#ringkas-tgl', w).textContent = k ? `(${k.sisa} tersisa dari ${k.total})` : '';
  gambarDaftar(w, app, d);
}

// ---- v2.1: Nama Pemakai (chip berwarna) & Keterangan diisi langsung di tabel; tersimpan otomatis & ikut ke sheet nomor.
const warnaChip = nama => { let h = 0; for (const c of String(nama).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'cw' + (h % 10); };
const chip = nama => nama ? `<span class="chip-pemakai ${warnaChip(nama)}">${esc(nama)}</span>` : '';
const panggil = (app, nama) => (((app.ref && app.ref.pengguna) || []).find(u => u.nama === nama) || {}).nama_panggilan || String(nama || '').split(' ')[0];
function daftarPemakai(app) {
  return String((app.ref && app.ref.pengaturan.pemakai_nomor) || 'Rafi, Mira, Nanda, Arin, Hasna, Aziz, Ina, Anny, Gian, Feby').split(',').map(x => x.trim()).filter(Boolean);
}
/** v3.3: arti galat sinkron dalam bahasa awam (khusus admin). */
function petunjukSinkron(p) {
  p = String(p || '');
  if (/Illegal spreadsheet id|Unexpected error while getting the method or property openById|not found/i.test(p)) return 'Cara memperbaiki: buka Apps Script "COPM v2 Jembatan" → Project Settings → Script properties. Isi NOMOR_SHEET_ID harus ID sheet nomor (bagian alamat di antara /d/ dan /edit), bukan "ya". Hapus barisnya untuk memakai sheet nomor bawaan, lalu jalankan sinkronNomor.';
  if (/permission|akses|access/i.test(p)) return 'Akun pemilik Apps Script belum punya akses edit ke sheet nomor. Bagikan sheet itu ke akun tersebut sebagai Editor.';
  if (/BRIDGE|kunci|401|403/i.test(p)) return 'BRIDGE_KEY di Apps Script tidak sama dengan di Worker. Samakan lalu jalankan sinkronNomor.';
  return 'Buka Apps Script "COPM v2 Jembatan", jalankan sinkronNomor, lalu lihat Log untuk rinciannya.';
}
function gambarDaftar(w, app, d) {
  const s = d.sinkron, el = $('#status-sinkron', w);
  if (el) el.innerHTML = s && s.waktu ? `<p class="kecil" style="margin:0;padding:8px 20px;border-bottom:1px solid var(--garis-lembut)">${s.ok ? '<span class="pil hijau">Sinkron sheet ✓</span>' : '<span class="pil merah">Sinkron sheet gagal</span>'}
    <span class="meta">${esc(s.waktu.slice(11, 16))} · mode ${esc(s.mode || '')}${s.antre ? ` · ${s.antre} perubahan menunggu dikirim` : ''}${s.ok ? '' : ' · ' + esc(s.pesan)}</span>${!s.ok && app.admin ? `<br><span class="meta">${petunjukSinkron(s.pesan)}</span>` : ''}</p>`
    : app.admin ? '<p class="kecil meta" style="margin:0;padding:8px 20px">Sinkron sheet nomor belum berjalan (pasang pemicu di jembatan).</p>' : '';
  $('#daftar', w).innerHTML = d.baris.map(b => `<tr style="cursor:default" data-n="${esc(b.nomor)}"><td style="font-variant-numeric:tabular-nums;font-weight:600">${esc(b.nomor)}</td>
    <td class="tiket" style="white-space:nowrap">${esc(b.format)} <button type="button" class="tombol ikon hantu" data-salin="${esc(b.format)}" aria-label="Salin ${esc(b.format)}" style="min-height:32px;width:32px">⧉</button></td>
    ${b.tiket ? `<td>${chip(panggil(app, b.pemohon))}</td><td><a href="#/tiket/${encodeURIComponent(b.tiket.split('#')[0])}">${esc(b.tiket)}</a> · ${esc(b.perihal)}</td>`
      : app.nama ? `<td><button type="button" class="pilih-pemakai" data-pilih="${esc(b.nomor)}" aria-haspopup="true">${chip(b.pemakai) || '<span class="pil biru">tersedia</span>'} <span aria-hidden="true" class="meta">▾</span></button></td>
        <td><input class="isian isian-sel" data-ket="${esc(b.nomor)}" value="${esc(b.keterangan)}" placeholder="Tulis keterangan…" aria-label="Keterangan nomor ${esc(b.nomor)}"></td>`
      : `<td>${chip(b.pemakai) || '<span class="pil biru">tersedia</span>'}</td><td>${esc(b.keterangan)}</td>`}</tr>`).join('')
    || '<tr><td colspan="4" class="redup" style="padding:20px">Tidak ada jatah nomor di tanggal ini.</td></tr>';
  $$('[data-salin]', w).forEach(b => b.onclick = () => salin(b.dataset.salin, 'Tersalin', b));
  const simpan = async (nomor, ubah, el) => {
    const row = d.baris.find(x => x.nomor === nomor);
    const baru = { pemakai: row.pemakai, keterangan: row.keterangan, ...ubah };
    if (baru.pemakai === row.pemakai && baru.keterangan === row.keterangan) return;
    Object.assign(row, baru);
    const tr = el.closest('tr'); tr.classList.add('menyimpan');
    try {
      const r = await api('ubahBankNomor', { nomor, ...baru });
      tr.classList.remove('menyimpan'); tr.classList.add('tersimpan'); setTimeout(() => tr.classList.remove('tersimpan'), 900);
      d.sinkron = r.sinkron; d.kalender = r.kalender;
      if (ubah.pemakai !== undefined) gambarDaftar(w, app, Object.assign(d, { baris: r.baris }));
    } catch (e) { tr.classList.remove('menyimpan'); toast(e.message, { galat: true }); muat(w, app); }
  };
  $$('[data-ket]', w).forEach(inp => {
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { inp.value = d.baris.find(x => x.nomor === inp.dataset.ket).keterangan; inp.blur(); } });
    inp.addEventListener('change', () => simpan(inp.dataset.ket, { keterangan: inp.value.trim() }, inp));
  });
  $$('[data-pilih]', w).forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    document.querySelectorAll('.popover-pemakai').forEach(x => x.remove());
    const row = d.baris.find(x => x.nomor === btn.dataset.pilih);
    const pop = document.createElement('div');
    pop.className = 'popover-pemakai morph'; pop.setAttribute('role', 'listbox');
    pop.innerHTML = daftarPemakai(app).map(n => `<button type="button" role="option" aria-selected="${n === row.pemakai}" data-nama="${esc(n)}">${chip(n)}</button>`).join('')
      + `<input class="isian" placeholder="Nama lain…" aria-label="Nama lain" style="min-height:34px;font-size:13px">`
      + (row.pemakai ? '<button type="button" data-nama="" class="kecil redup" style="grid-column:1/-1">Kosongkan</button>' : '');
    btn.parentElement.style.position = 'relative';
    btn.parentElement.appendChild(pop);
    const pilih = n => { pop.remove(); simpan(row.nomor, { pemakai: n }, btn); };
    pop.querySelectorAll('[data-nama]').forEach(x => x.onclick = ev => { ev.stopPropagation(); pilih(x.dataset.nama); });
    const lain = pop.querySelector('input');
    lain.addEventListener('click', ev => ev.stopPropagation());
    lain.addEventListener('keydown', ev => { if (ev.key === 'Enter' && lain.value.trim()) pilih(lain.value.trim()); if (ev.key === 'Escape') pop.remove(); });
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }), 0);
  }));
}
