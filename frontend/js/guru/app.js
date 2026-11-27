// Titik masuk dashboard guru: pasang kerangka lalu jalankan router
import { pasangKerangka, jalankanRouter } from '../kerangka.js';
import { beranda } from './beranda.js';
import { kelasSiswa } from './kelas.js';
import { bankSoal } from './soal.js';
import { buatKuis } from './kuis.js';
import { nilai } from './nilai.js';

const MENU = [
  { id: 'beranda', label: 'Beranda', ikon: 'beranda' },
  { id: 'kelas', label: 'Kelas Siswa', ikon: 'kelas' },
  { id: 'bank-soal', label: 'Bank Soal', ikon: 'buku' },
  { id: 'buat-kuis', label: 'Buat Kuis', ikon: 'pensil' },
  { id: 'nilai', label: 'Nilai & Analitik', ikon: 'grafik' },
];

const ruang = await pasangKerangka('guru', MENU);
if (ruang) {
  jalankanRouter(
    {
      beranda,
      kelas: kelasSiswa,
      'bank-soal': bankSoal,
      'buat-kuis': buatKuis,
      nilai,
    },
    ruang.isi,
    'beranda',
  );
}
