// Kerangka dashboard (sidebar + topbar) dipakai bersama oleh siswa dan guru
import { api } from './api.js';
import { h, ikon, avatar, kosongkan, tahunAjaran, inisial, angka } from './ui.js';

let elPoin;
let elChip;

// peran: 'siswa' | 'guru'; menu: [{id, label, ikon}]
export async function pasangKerangka(peran, menu) {
  let saya;
  try {
    saya = await api.get('/api/auth/saya');
  } catch {
    location.replace('/index.html');
    return null;
  }
  // Salah ruang? Arahkan ke dashboard yang benar
  if (saya.role !== peran) {
    location.replace(`/${saya.role}.html`);
    return null;
  }

  const utama = h('main', { class: 'utama', id: 'utama' });
  elChip = h('div', { class: 'profil-chip' });
  elPoin = h('span', { class: 'lencana lencana-kuning' });

  const sidebar = h('aside', { class: 'sidebar' },
    h('div', { class: 'merek' }, h('span', { class: 'logo' }, '{#}'), 'Arena Kuis C#'),
    h('nav', { class: 'menu', 'aria-label': 'Menu utama' },
      menu.map((m) => h('a', { href: `#${m.id}`, 'data-rute': m.id }, ikon(m.ikon), m.label))),
    elChip);

  const lain = peran === 'siswa' ? 'guru' : 'siswa';
  const topbar = h('header', { class: 'topbar' },
    h('div', { class: 'jejak' }, `Tahun ajaran ${tahunAjaran()} / `,
      h('strong', null, peran === 'siswa' ? 'Ruang Siswa' : 'Ruang Guru')),
    h('div', { class: 'topbar-kanan' },
      peran === 'siswa' ? elPoin : h('span', { class: 'lencana lencana-hijau' }, 'Guru terverifikasi'),
      h('button', { class: 'tombol tombol-sekunder tombol-kecil',
        onclick: () => keluar(`/index.html?peran=${lain}`) }, 'Ganti peran'),
      h('button', { class: 'tombol tombol-sekunder tombol-kecil',
        onclick: () => keluar('/index.html') }, 'Logout')));

  utama.append(topbar);
  const isi = h('div', { id: 'isi-halaman' });
  utama.append(isi);
  document.getElementById('app').append(h('div', { class: 'kerangka' }, sidebar, utama));

  isiProfil(saya);
  return { isi, saya };
}

function isiProfil(saya) {
  const p = saya.profil;
  if (saya.role === 'siswa') {
    elPoin.textContent = `${angka(p.poin)} poin`;
    kosongkan(elChip).append(avatar(p),
      h('div', null, h('strong', null, p.nama), h('span', null, `Siswa${p.kelas ? ' · ' + p.kelas : ''}`)));
  } else {
    kosongkan(elChip).append(
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, inisial(p.nama)),
      h('div', null, h('strong', null, p.nama), h('span', null, 'Guru Informatika')));
  }
}

// Panggil setelah poin / skin berubah
export async function segarkanProfil() {
  isiProfil(await api.get('/api/auth/saya'));
}

async function keluar(tujuan) {
  try {
    await api.post('/api/auth/keluar');
  } finally {
    location.replace(tujuan);
  }
}

// Router hash sederhana: rute = { id: async (wadah, param) => {} }
export function jalankanRouter(rute, wadah, bawaan) {
  async function render() {
    const [id, ...param] = (location.hash.slice(1) || bawaan).split('/');
    const fungsi = rute[id] ?? rute[bawaan];
    document.querySelectorAll('[data-rute]').forEach((a) => {
      if (a.dataset.rute === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    kosongkan(wadah);
    try {
      await fungsi(wadah, ...param);
    } catch (galat) {
      if (galat.status === 401) return location.replace('/index.html');
      wadah.append(h('div', { class: 'kartu' }, h('p', null, galat.message)));
    }
  }
  window.addEventListener('hashchange', render);
  render();
}
