// Titik masuk dashboard siswa: pasang kerangka lalu jalankan router
import { pasangKerangka, jalankanRouter } from '../kerangka.js';
import { beranda } from './beranda.js';
import { kelas } from './kelas.js';
import { daftarKuis } from './kuis.js';
import { arena } from './arena.js';
import { toko } from './toko.js';
import { peringkat } from './peringkat.js';

const MENU = [
  { id: 'beranda', label: 'Beranda', ikon: 'beranda' },
  { id: 'kelas', label: 'Kelas Saya', ikon: 'kelas' },
  { id: 'kuis', label: 'Kuis', ikon: 'kuis' },
  { id: 'toko', label: 'Toko Avatar', ikon: 'toko' },
  { id: 'peringkat', label: 'Papan Peringkat', ikon: 'piala' },
];

const ruang = await pasangKerangka('siswa', MENU);
if (ruang) {
  jalankanRouter(
    { beranda, kelas, kuis: daftarKuis, main: arena, toko, peringkat },
    ruang.isi,
    'beranda',
  );
}
