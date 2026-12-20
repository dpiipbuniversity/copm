import { api } from '../api.js';
import { JENIS_SURAT, daftarEkosistem, esc, $, $$, fTanggal, pilStatus, tundaRingan, pasangBersih, labelSurat, BULAN_P } from '../ui.js';
import { pergi } from '../app.js';

const st = { q: '', dari: '', sampai: '', jenis: '', kategori: '', ekosistem: '', status: '', pembatalan: false };
/** Pilihan bulan: 36 bulan terakhir (terbaru di atas), mis. "Mei 2026". */
function opsiBulan(kosong) {
  const d = new Date(Date.now() + 7 * 3600e3), out = [`<option value="">${kosong}</option>`];
  for (let i = 0; i < 36; i++) {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(`<option value="${t.toISOString().slice(0, 7)}">${BULAN_P[t.getUTCMonth()]} ${t.getUTCFullYear()}</option>`);
  }
  return out.join('');
}

export async function render(w, app) {
  w.innerHTML = `<h1>Arsip</h1>
    <section class="kartu pad" style="display:flex;flex-direction:column;gap:12px">
      <div class="isian-bungkus"><label class="sr" for="q">Cari</label><input id="q" class="isian" placeholder="Cari nomor, perihal, isi/ringkasan, tujuan, catatan, komentar, nama berkas, pemohon…" value="${esc(st.q)}"></div>
      <div class="chip-baris">
        <span class="rentang"><label class="meta" for="dari">Dari</label><select id="dari" class="isian" style="width:auto">${opsiBulan('Awal')}</select>
          <label class="meta" for="sampai">sampai</label><select id="sampai" class="isian" style="width:auto">${opsiBulan('Sekarang')}</select></span>
        <select id="jenis" class="isian" style="width:auto" aria-label="Jenis"><option value="">Surat &amp; desain</option><option>Surat</option><option>Desain</option></select>
        <select id="kategori" class="isian" style="width:auto" aria-label="Jenis surat"><option value="">Semua jenis surat</option>${JENIS_SURAT.map(j => `<option>${esc(j)}</option>`).join('')}</select>
        ${daftarEkosistem(app).length ? `<select id="ekosistem" class="isian" style="width:auto" aria-label="Ekosistem"><option value="">Semua ekosistem</option>${daftarEkosistem(app).map(e => `<option>${esc(e)}</option>`).join('')}</select>` : ''}
        <select id="status" class="isian" style="width:auto" aria-label="Status"><option value="">Semua status</option>${['Baru', 'Antre', 'Diproses', 'Selesai'].map(s => `<option>${s}</option>`).join('')}</select>
        ${app.admin ? `<label class="chip" style="display:inline-flex;gap:8px;align-items:center"><input type="checkbox" id="batal" ${st.pembatalan ? 'checked' : ''}> Arsip pembatalan</label>` : ''}
      </div></section>
    <section class="kartu" style="overflow:hidden"><div class="kartu-kepala"><h2>Hasil</h2><span class="meta" id="jml"></span></div>
      <div class="gulir-x"><table class="tabel"><thead><tr><th>Surat / desain</th><th>Pemohon</th><th>Masuk</th><th>Status</th></tr></thead><tbody id="hasil"></tbody></table></div></section>`;
  ['dari', 'sampai', 'jenis', 'kategori', 'ekosistem', 'status'].forEach(k => { const s = $('#' + k, w); if (!s) return; s.value = st[k]; s.onchange = () => { st[k] = s.value; if (k === 'kategori' && s.value) { st.jenis = 'Surat'; $('#jenis', w).value = 'Surat'; } if (k === 'jenis' && s.value === 'Desain') { st.kategori = ''; $('#kategori', w).value = ''; } cari(); }; });
  const b = $('#batal', w); if (b) b.onchange = () => { st.pembatalan = b.checked; cari(); };
  $('#q', w).addEventListener('input', tundaRingan(e => { st.q = e.target.value; cari(); }, 300));
  pasangBersih(w);
  async function cari() {
    $('#hasil', w).innerHTML = '<tr><td colspan="5"><span class="kerangka" style="width:60%;height:14px"></span></td></tr>';
    try {
      const r = await api('cariArsip', { q: st.q, filter: { dari: st.dari && st.sampai && st.dari > st.sampai ? st.sampai : st.dari, sampai: st.dari && st.sampai && st.dari > st.sampai ? st.dari : st.sampai, jenis: st.jenis, kategori: st.kategori, ekosistem: st.ekosistem, status: st.status, pembatalan: st.pembatalan } });
      $('#jml', w).textContent = `(${r.total}${r.total > 200 ? ', ditampilkan 200 terbaru' : ''})`;
      $('#hasil', w).innerHTML = r.baris.map(x => `<tr data-t="${esc(x.tiket)}"><td class="sel-label"><span class="kd w-${x.jenis === 'Desain' ? 'kuning' : 'biru'}">[${x.jenis === 'Desain' ? 'DSN' : 'SRT'}]</span> ${labelSurat(x, '#/tiket/' + encodeURIComponent(x.tiket))}${x.kategori ? ` <span class="meta">· ${esc(x.kategori)}</span>` : ''}${x.massal ? ' <span class="pil biru">massal</span>' : ''}${st.pembatalan ? `<div class="meta">Batal: ${esc(x.alasan_hapus)} · ${esc(x.dihapus_oleh)}</div>` : ''}</td><td style="white-space:nowrap">${esc(x.pemohon)}${x.ekosistem ? `<div class="meta">${esc(x.ekosistem)}</div>` : ''}</td><td style="white-space:nowrap">${fTanggal(x.dibuat_pada)}</td><td>${pilStatus(x.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="redup" style="padding:24px 20px">Tidak ada yang cocok.</td></tr>';
      $$('#hasil tr[data-t]', w).forEach(tr => tr.onclick = e => { if (!e.target.closest('a')) pergi('tiket/' + encodeURIComponent(tr.dataset.t)); });
    } catch (e) { $('#hasil', w).innerHTML = `<tr><td colspan="5" class="redup">${esc(e.message)}</td></tr>`; }
  }
  cari();
}
