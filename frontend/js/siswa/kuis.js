// Daftar kuis dari kelas yang diikuti (terbaru, terjadwal, arsip/latihan)
import { api } from '../api.js';
import { h, tanggalJam, keadaanKosong } from '../ui.js';

export async function daftarKuis(wadah) {
  const data = await api.get('/api/siswa/kuis');
  const daftar = h('div', { class: 'daftar' });

  for (const k of data) {
    const tayang = Boolean(k.tayang);
    const arsip = Boolean(k.arsip);
    const sudah = Boolean(k.sudah);

    let label = 'Mulai';
    if (sudah || arsip) label = 'Latihan';
    const lencana = !tayang ? ['lencana', `Tayang ${tanggalJam(k.jadwal)}`]
      : arsip ? ['lencana', 'Arsip · latihan']
      : sudah ? ['lencana lencana-hijau', 'Selesai']
      : ['lencana lencana-kuning', 'Baru'];

    daftar.append(h('div', { class: 'item' },
      h('div', { class: 'item-info' },
        h('strong', null, k.judul),
        h('span', { class: 'teks-kecil' }, `${k.kelas} · ${k.jumlahSoal} soal`)),
      h('div', { class: 'baris' },
        h('span', { class: lencana[0] }, lencana[1]),
        tayang ? h('a', { class: 'tombol tombol-kecil', href: `#main/${k.id}` }, label) : null)));
  }

  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Kuis'),
      h('p', null, 'Kuis resmi memberi poin. Latihan ulang dan arsip tidak menambah poin.'))),
    h('section', { class: 'kartu' },
      data.length ? daftar
        : keadaanKosong('📝', 'Belum ada kuis', 'Bergabung ke kelas agar kuis dari gurumu muncul di sini.')));
}
