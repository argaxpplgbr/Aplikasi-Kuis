// Helper UI. Semua teks dari server dimasukkan lewat textContent (anti-XSS)

const IKON = {
  beranda: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  kelas: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  kuis: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6v4H9zM9 14l2 2 4-4',
  toko: 'M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
  piala: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  buku: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  pensil: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  grafik: 'M3 3v18h18M7 15l4-4 3 3 5-6',
};

// h('div', {class: 'kartu', onclick: fn}, 'teks', elemenAnak)
export function h(tag, props, ...anak) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'selected'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  tambah(el, anak);
  return el;
}

function tambah(induk, anak) {
  for (const a of anak.flat(Infinity)) {
    if (a === null || a === undefined || a === false) continue;
    induk.append(a instanceof Node ? a : document.createTextNode(String(a)));
  }
}

export function ikon(nama) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', IKON[nama]);
  svg.append(path);
  return svg;
}

export function kosongkan(el) {
  el.replaceChildren();
  return el;
}

// Bulatan avatar skin (emoji + warna latar)
export function avatar(skin, besar = false) {
  const el = h('span', { class: 'avatar' + (besar ? ' avatar-besar' : ''), 'aria-hidden': 'true' },
    skin?.emoji ?? '🫧');
  el.style.background = /^#[0-9a-f]{6}$/i.test(skin?.warna ?? '') ? skin.warna : '#e3dff4';
  return el;
}

// ---------- Toast ----------
let wadahToast;
export function toast(pesan, jenis = 'info') {
  if (!wadahToast) {
    wadahToast = h('div', { class: 'toast-wadah', role: 'status', 'aria-live': 'polite' });
    document.body.append(wadahToast);
  }
  const el = h('div', { class: `toast toast-${jenis}` }, pesan);
  wadahToast.append(el);
  setTimeout(() => el.remove(), 3800);
}

// ---------- Dialog ----------
// Mengembalikan elemen dialog; isi & tombol dirakit pemanggil
export function bukaDialog(judul, isi, tombol = []) {
  const dlg = h('dialog', null, h('h2', null, judul), isi,
    h('div', { class: 'aksi-dialog' }, tombol));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

export function konfirmasi(pesan, labelYa = 'Ya, lanjut', bahaya = false) {
  return new Promise((selesai) => {
    const dlg = bukaDialog('Konfirmasi', h('p', null, pesan), [
      h('button', { class: 'tombol tombol-sekunder', onclick: () => dlg.close('batal') }, 'Batal'),
      h('button', {
        class: 'tombol' + (bahaya ? ' tombol-bahaya' : ''),
        onclick: () => dlg.close('ya'),
      }, labelYa),
    ]);
    dlg.addEventListener('close', () => selesai(dlg.returnValue === 'ya'));
  });
}

// ---------- Format ----------
export const tanggal = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const tanggalJam = (iso) =>
  new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });

export const angka = (n) => Number(n).toLocaleString('id-ID');

export function tahunAjaran() {
  const sekarang = new Date();
  const mulai = sekarang.getMonth() >= 6 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  return `${mulai}/${mulai + 1}`;
}

export const namaDepan = (nama) => (nama ?? '').split(' ')[0];

export const inisial = (nama) =>
  (nama ?? '?').split(' ').slice(0, 2).map((k) => k[0]).join('').toUpperCase();

export function keadaanKosong(gelembung, judul, petunjuk) {
  return h('div', { class: 'kosong' },
    h('div', { class: 'gelembung' }, gelembung),
    h('strong', null, judul),
    h('p', { class: 'teks-kecil' }, petunjuk));
}

// Jalankan aksi async dengan tombol terkunci agar tidak terkirim dua kali
export async function jalankan(tombol, aksi) {
  tombol.disabled = true;
  try {
    return await aksi();
  } catch (galat) {
    toast(galat.message, 'galat');
  } finally {
    tombol.disabled = false;
  }
}
