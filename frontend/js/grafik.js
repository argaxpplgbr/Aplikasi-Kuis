// Grafik SVG ringan tanpa library (garis & batang)
const NS = 'http://www.w3.org/2000/svg';

function s(tag, atribut = {}, teks) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(atribut)) el.setAttribute(k, v);
  if (teks !== undefined) el.textContent = teks;
  return el;
}

const potong = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

function kerangka(lebar, tinggi, label) {
  const svg = s('svg', { viewBox: `0 0 ${lebar} ${tinggi}`, class: 'grafik', role: 'img',
    'aria-label': label });
  return svg;
}

// titik: [{label, nilai}] dengan nilai 0-100
export function grafikGaris(titik, label = 'Grafik tren nilai') {
  const L = 640, T = 250, kiri = 34, kanan = 16, atas = 14, bawah = 40;
  const w = L - kiri - kanan;
  const ht = T - atas - bawah;
  const svg = kerangka(L, T, label);
  const y = (v) => atas + ht * (1 - v / 100);
  const x = (i) => kiri + (titik.length === 1 ? w / 2 : (w * i) / (titik.length - 1));

  for (const v of [0, 25, 50, 75, 100]) {
    svg.append(s('line', { class: 'grid', x1: kiri, x2: L - kanan, y1: y(v), y2: y(v) }));
    svg.append(s('text', { x: kiri - 8, y: y(v) + 3, 'text-anchor': 'end' }, v));
  }

  const garis = titik.map((t, i) => `${i ? 'L' : 'M'}${x(i)},${y(t.nilai)}`).join(' ');
  const dasar = y(0);
  svg.append(s('path', { class: 'area-garis',
    d: `${garis} L${x(titik.length - 1)},${dasar} L${x(0)},${dasar} Z` }));
  svg.append(s('path', { class: 'garis', d: garis }));

  titik.forEach((t, i) => {
    const lingkar = s('circle', { class: 'titik', cx: x(i), cy: y(t.nilai), r: 5 });
    lingkar.append(s('title', {}, `${t.label}: ${t.nilai}`));
    svg.append(lingkar);
    svg.append(s('text', { x: x(i), y: T - 14, 'text-anchor': 'middle' }, potong(t.label, 10)));
  });
  return svg;
}

// data: [{label, nilai}] nilai 0-100, ditampilkan sebagai batang horizontal
export function grafikBatang(data, label = 'Grafik akurasi per kategori') {
  const baris = 34, L = 640, kiri = 120, kanan = 50;
  const T = Math.max(60, data.length * baris + 16);
  const svg = kerangka(L, T, label);
  const w = L - kiri - kanan;

  data.forEach((d, i) => {
    const y = 8 + i * baris;
    const kelas = d.nilai < 50 ? 'batang-rendah' : d.nilai >= 80 ? 'batang-tinggi' : 'batang';
    svg.append(s('text', { x: kiri - 10, y: y + 17, 'text-anchor': 'end' }, potong(d.label, 16)));
    svg.append(s('rect', { class: 'grid', x: kiri, y, width: w, height: 22, rx: 11,
      fill: '#efeef8', stroke: 'none' }));
    svg.append(s('rect', { class: kelas, x: kiri, y, width: Math.max(8, (w * d.nilai) / 100),
      height: 22, rx: 11 }));
    svg.append(s('text', { x: kiri + w + 8, y: y + 16 }, `${d.nilai}%`));
  });
  return svg;
}
