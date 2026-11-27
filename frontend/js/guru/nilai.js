// Rekap nilai (filter + unduh CSV) dan grafik perkembangan siswa
import { api } from '../api.js';
import { grafikGaris, grafikBatang } from '../grafik.js';
import { h, kosongkan, keadaanKosong, tanggalJam } from '../ui.js';

export async function nilai(wadah) {
  const kelas = await api.get('/api/guru/kelas');

  const pilihKelas = h('select', { class: 'pilih', id: 'f-kelas' },
    h('option', { value: '' }, 'Semua kelas'),
    kelas.map((k) => h('option', { value: k.id }, k.nama)));
  const dari = h('input', { class: 'input', id: 'f-dari', type: 'date' });
  const sampai = h('input', { class: 'input', id: 'f-sampai', type: 'date' });
  const bulan = h('input', { class: 'input', id: 'f-bulan', type: 'month' });

  const hasil = h('div', { class: 'gulir-x' });
  const wadahTren = h('div');
  const wadahKategori = h('div');
  const unduh = h('a', { class: 'tombol tombol-sekunder tombol-kecil', href: '#nilai' },
    'Unduh CSV');

  // Bulan menggantikan rentang tanggal (dan sebaliknya)
  bulan.addEventListener('input', () => { dari.value = ''; sampai.value = ''; });
  [dari, sampai].forEach((el) => el.addEventListener('input', () => { bulan.value = ''; }));

  function query() {
    const q = new URLSearchParams();
    if (pilihKelas.value) q.set('kelasId', pilihKelas.value);
    if (bulan.value) q.set('bulan', bulan.value);
    if (dari.value) q.set('dari', dari.value);
    if (sampai.value) q.set('sampai', sampai.value);
    return q.toString();
  }

  async function muat() {
    const q = query();
    unduh.href = `/api/guru/rekap/unduh?${q}`;
    const [rekap, analitik] = await Promise.all([
      api.get(`/api/guru/rekap?${q}`),
      api.get(`/api/guru/analitik${pilihKelas.value ? `?kelasId=${pilihKelas.value}` : ''}`),
    ]);

    kosongkan(hasil);
    if (!rekap.length) {
      hasil.append(keadaanKosong('📊', 'Belum ada nilai', 'Ubah filter atau tunggu siswa menyelesaikan kuis.'));
    } else {
      hasil.append(h('table', { class: 'tabel' },
        h('thead', null, h('tr', null,
          ['Siswa', 'Kelas', 'Kuis', 'Benar', 'Nilai', 'Selesai'].map((t) => h('th', null, t)))),
        h('tbody', null, rekap.map((r) => h('tr', null,
          h('td', null, h('strong', null, r.siswa)),
          h('td', null, r.kelas),
          h('td', null, r.kuis),
          h('td', null, `${r.benar}/${r.total}`),
          h('td', null, h('span', { class: Number(r.nilai) >= 70 ? 'lencana lencana-hijau' : 'lencana lencana-merah' },
            r.nilai)),
          h('td', { class: 'teks-kecil' }, tanggalJam(r.waktu)))))));
    }

    kosongkan(wadahTren);
    wadahTren.append(analitik.tren.some((t) => t.peserta > 0)
      ? grafikGaris(analitik.tren.map((t) => ({ label: t.judul, nilai: Number(t.rataNilai) })))
      : keadaanKosong('📈', 'Belum ada data tren', 'Grafik muncul setelah ada siswa yang menyelesaikan kuis.'));

    kosongkan(wadahKategori);
    wadahKategori.append(analitik.kategori.length
      ? grafikBatang(analitik.kategori.map((k) => ({ label: k.kategori, nilai: Number(k.akurasi) })))
      : keadaanKosong('🧩', 'Belum ada data kategori', 'Kategori terlemah akan terlihat di sini.'));
  }

  const terapkan = h('button', { class: 'tombol tombol-kecil', type: 'button', onclick: muat }, 'Terapkan filter');

  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Nilai & Analitik'),
      h('p', null, 'Rekap nilai kuis resmi dan tren pemahaman siswa terhadap materi C#.'))),
    h('div', { class: 'tumpuk' },
      h('section', { class: 'kartu' },
        h('div', { class: 'baris-form' },
          h('div', { class: 'medan' }, h('label', { for: 'f-kelas' }, 'Kelas'), pilihKelas),
          h('div', { class: 'medan' }, h('label', { for: 'f-dari' }, 'Dari tanggal'), dari),
          h('div', { class: 'medan' }, h('label', { for: 'f-sampai' }, 'Sampai tanggal'), sampai),
          h('div', { class: 'medan' }, h('label', { for: 'f-bulan' }, 'Atau per bulan'), bulan)),
        h('div', { class: 'baris' }, terapkan, unduh)),
      h('div', { class: 'kisi kisi-2' },
        h('section', { class: 'kartu' }, h('h2', null, 'Tren rata-rata nilai'),
          h('p', { class: 'teks-kecil' }, '12 kuis terakhir'), wadahTren),
        h('section', { class: 'kartu' }, h('h2', null, 'Akurasi per kategori'),
          h('p', { class: 'teks-kecil' }, 'Kategori terlemah ada di paling atas'), wadahKategori)),
      h('section', { class: 'kartu' }, h('h2', null, 'Rekap nilai'), hasil)));
  await muat();
}
