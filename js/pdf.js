// Alat PDF di browser (dimuat hanya saat dibutuhkan): baca isian surat dari halaman pertama, gabung, pecah.
// Pola baca mengikuti alat PDF Rafi (Lembara): baris "Nomor :", "Hal :", "Yth.", "Bogor, 4 Desember 2026", acara.
let pdfjsP = null, pdflibP = null;
function pdfjs() {
  if (!pdfjsP) pdfjsP = import('../vendor/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; return m; });
  return pdfjsP;
}
function pdflib() {
  if (!pdflibP) pdflibP = new Promise((ok, gagal) => {
    if (window.PDFLib) return ok(window.PDFLib);
    const s = document.createElement('script'); s.src = new URL('../vendor/pdf-lib.min.js', import.meta.url).href;
    s.onload = () => ok(window.PDFLib); s.onerror = () => gagal(new Error('Pustaka PDF gagal dimuat.'));
    document.head.appendChild(s);
  });
  return pdflibP;
}

const BULAN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };
const bersih = s => String(s || '').replace(/[​-‍⁠﻿]/g, '').replace(/\s+/g, ' ').trim();
const normalNomor = s => s.replace(/\b1T3\b/g, 'IT3').replace(/\s*\/\s*/g, '/');

/** Teks per baris halaman 1..n (dikelompokkan menurut posisi y). */
async function barisTeks(data, halaman = [1]) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: data.slice(0), isEvalSupported: false }).promise;
  const hasil = [];
  for (const h of halaman) {
    if (h > doc.numPages) break;
    const isi = await (await doc.getPage(h)).getTextContent();
    const peta = new Map();
    isi.items.forEach(it => { const y = Math.round(it.transform[5] / 3); peta.set(y, (peta.get(y) || '') + it.str + (it.hasEOL ? ' ' : '')); });
    hasil.push([...peta.entries()].sort((a, b) => b[0] - a[0]).map(([, t]) => bersih(t)).filter(Boolean));
  }
  return { baris: hasil, halaman: doc.numPages };
}

/** Isian surat dari halaman pertama. Semua tebakan; pemohon tetap bisa mengubah. */
export async function bacaSurat(berkas) {
  const data = new Uint8Array(await berkas.arrayBuffer());
  const { baris, halaman } = await barisTeks(data, [1]);
  const b = baris[0] || [];
  const ambil = re => { for (const x of b) { const m = x.match(re); if (m) return bersih(m[1]); } return ''; };
  const hasil = { halaman, nomor: normalNomor(ambil(/^No(?:mor)?\.?\s*:\s*(.+)$/i)), perihal: ambil(/^(?:Hal|Perihal)\s*:\s*(.+)$/i) };
  const iYth = b.findIndex(x => /^(Yth\.?|Kepada Yth)/i.test(x));
  if (iYth > -1) hasil.tujuan = bersih(b[iYth].replace(/^(Kepada\s+)?Yth\.?\s*/i, '') || b[iYth + 1] || '');
  const t = b.map(x => x.match(/(?:Bogor|Jakarta),?\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/)).find(Boolean);
  if (t && BULAN[t[2].toLowerCase()]) hasil.tanggal_surat = `${t[3]}-${String(BULAN[t[2].toLowerCase()]).padStart(2, '0')}-${t[1].padStart(2, '0')}`;
  const tk = ambil(/^Hari\s*\/?\s*tanggal\s*:\s*(.+)$/i);
  const m = tk.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m && BULAN[m[2].toLowerCase()]) hasil.kegiatan_tanggal = `${m[3]}-${String(BULAN[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  hasil.kegiatan_waktu_mulai = ambil(/^(?:Pukul|Waktu)\s*:\s*(.+)$/i);
  hasil.kegiatan_lokasi = ambil(/^(?:Tempat|Lokasi)\s*:\s*(.+)$/i);
  return hasil;
}

/** Judul dari nama berkas bila PDF tidak punya baris Hal (C11). */
export const judulDariNama = nama => bersih(String(nama).replace(/\.[A-Za-z0-9]{1,6}$/, '').replace(/[_\-]+/g, ' '));

/** Gabung banyak PDF → { blob, rentang: [{awal, akhir}] } (halaman dihitung mulai 1). */
export async function gabung(daftar) {
  const { PDFDocument } = await pdflib();
  const out = await PDFDocument.create();
  const rentang = [];
  for (const f of daftar) {
    const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
    const awal = out.getPageCount() + 1;
    (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
    rentang.push({ awal, akhir: out.getPageCount() });
  }
  return { blob: new Blob([await out.save()], { type: 'application/pdf' }), rentang };
}

/**
 * Pecah PDF gabungan bertanda tangan menurut rentang halaman. Cek silang: halaman awal tiap rentang
 * sebaiknya memuat "Nomor :" (kop surat). Hasil = salinan visual; tanda tangan digital hanya sah di berkas utuh.
 */
export async function pecah(berkas, rentang) {
  const { PDFDocument } = await pdflib();
  const data = new Uint8Array(await berkas.arrayBuffer());
  const src = await PDFDocument.load(data, { ignoreEncryption: true });
  if (src.getPageCount() !== rentang[rentang.length - 1].akhir) throw new Error(`Jumlah halaman berbeda (${src.getPageCount()} vs ${rentang[rentang.length - 1].akhir}). Pastikan yang diunggah adalah berkas BULK yang benar.`);
  let peringatan = [];
  try {
    const { baris } = await barisTeks(data, rentang.map(r => r.awal));
    baris.forEach((b, i) => { if (!b.some(x => /^No(mor)?\.?\s*:/i.test(x))) peringatan.push(i + 1); });
  } catch (e) { peringatan = []; }
  const hasil = [];
  for (const r of rentang) {
    const d = await PDFDocument.create();
    (await d.copyPages(src, Array.from({ length: r.akhir - r.awal + 1 }, (_, i) => r.awal - 1 + i))).forEach(p => d.addPage(p));
    hasil.push(new Blob([await d.save()], { type: 'application/pdf' }));
  }
  return { hasil, peringatan };
}
