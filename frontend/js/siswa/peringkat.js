// Papan peringkat: global atau per kelas
import { api } from '../api.js';
import { h, avatar, angka, kosongkan, keadaanKosong } from '../ui.js';

const MEDALI = ['🥇', '🥈', '🥉'];

export async function peringkat(wadah) {
  const kelas = await api.get('/api/siswa/kelas');
  const pilihan = [{ id: null, nama: 'Global' }, ...kelas];
  const daftar = h('div', { class: 'daftar' });
  const catatan = h('p', { class: 'teks-kecil' });
  const segmen = h('div', { class: 'segmen', role: 'group', 'aria-label': 'Cakupan peringkat' });

  async function tampil(p) {
    segmen.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.id === String(p.id))));
    const url = p.id === null ? '/api/siswa/peringkat' : `/api/siswa/peringkat?kelasId=${p.id}`;
    const data = await api.get(url);
    kosongkan(daftar);
    catatan.textContent = p.id === null ? `Peringkat globalmu: #${data.peringkatGlobalSaya}` : '';
    if (!data.daftar.length) {
      daftar.append(keadaanKosong('🏆', 'Belum ada peserta', 'Selesaikan kuis untuk masuk papan.'));
      return;
    }
    data.daftar.forEach((s, i) => daftar.append(
      h('div', { class: 'baris-peringkat', 'data-saya': String(Boolean(s.saya)) },
        h('span', { class: 'nomor-peringkat' }, MEDALI[i] ?? i + 1),
        avatar(s),
        h('strong', null, s.nama, s.saya ? ' (kamu)' : ''),
        h('span', { class: 'lencana lencana-kuning' }, `${angka(s.poin)} poin`))));
  }

  for (const p of pilihan) {
    segmen.append(h('button', { type: 'button', 'data-id': String(p.id),
      'aria-pressed': 'false', onclick: () => tampil(p) }, p.nama));
  }

  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Papan Peringkat'),
      h('p', null, '20 besar berdasarkan total poin.'))),
    h('section', { class: 'kartu tumpuk' }, segmen, catatan, daftar));
  await tampil(pilihan[0]);
}
