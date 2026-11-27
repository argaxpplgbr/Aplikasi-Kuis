// Bank soal C#: tambah, ubah, kategorikan, hapus
import { api } from '../api.js';
import {
  h, toast, jalankan, konfirmasi, bukaDialog, kosongkan, keadaanKosong,
} from '../ui.js';

const KATEGORI_SARAN = ['Variables', 'Percabangan', 'Looping', 'Method', 'OOP', 'Collections'];

export async function bankSoal(wadah) {
  const daftar = h('div', { class: 'daftar' });
  const filter = h('select', { class: 'pilih', 'aria-label': 'Filter kategori' });
  let kategoriAda = [];

  async function muat() {
    const dipilih = filter.value;
    const q = dipilih ? `?kategori=${encodeURIComponent(dipilih)}` : '';
    const data = await api.get(`/api/guru/soal${q}`);
    kategoriAda = data.kategori;

    kosongkan(filter).append(h('option', { value: '' }, 'Semua kategori'),
      kategoriAda.map((k) => h('option', { value: k, selected: k === dipilih }, k)));

    kosongkan(daftar);
    if (!data.soal.length) {
      daftar.append(keadaanKosong('📚', 'Belum ada soal', 'Tambah soal C# pertamamu.'));
      return;
    }
    for (const s of data.soal) {
      daftar.append(h('div', { class: 'item' },
        h('div', { class: 'item-info' },
          h('span', { class: 'lencana' }, s.kategori),
          h('strong', null, s.pertanyaan),
          h('span', { class: 'teks-kecil' },
            `Jawaban: ${s.jawabanBenar.toUpperCase()} · ${s.batasDetik} detik`)),
        h('div', { class: 'baris' },
          h('button', { class: 'tombol tombol-sekunder tombol-kecil',
            onclick: () => formulir(s, muat) }, 'Ubah'),
          h('button', { class: 'tombol tombol-sekunder tombol-kecil', onclick: async () => {
            if (!await konfirmasi('Hapus soal ini?', 'Hapus', true)) return;
            try {
              toast((await api.hapus(`/api/guru/soal/${s.id}`)).pesan, 'ok');
              await muat();
            } catch (err) {
              toast(err.message, 'galat');
            }
          } }, 'Hapus'))));
    }
  }

  filter.addEventListener('change', muat);
  wadah.append(
    h('div', { class: 'kepala-halaman' },
      h('div', null, h('h1', null, 'Bank Soal'), h('p', null, 'Kelola soal pilihan ganda C#.')),
      h('button', { class: 'tombol', onclick: () => formulir(null, muat) }, '+ Tambah soal')),
    h('section', { class: 'kartu tumpuk' }, h('div', { class: 'baris' }, filter), daftar));
  await muat();
}

function medan(id, label, kontrol) {
  return h('div', { class: 'medan' }, h('label', { for: id }, label), kontrol);
}

function formulir(soal, muat) {
  const f = soal ?? { kategori: '', pertanyaan: '', opsiA: '', opsiB: '', opsiC: '', opsiD: '',
    jawabanBenar: 'a', batasDetik: 20 };
  const galat = h('p', { class: 'pesan-galat', role: 'alert' });

  const kat = h('input', { class: 'input', id: 's-kat', list: 's-saran', maxlength: 40,
    value: f.kategori, placeholder: 'Looping, OOP, Variables…' });
  const tanya = h('textarea', { class: 'area', id: 's-tanya', maxlength: 600 });
  tanya.value = f.pertanyaan;
  const opsi = ['A', 'B', 'C', 'D'].map((huruf) =>
    h('input', { class: 'input', id: `s-${huruf}`, maxlength: 200, value: f[`opsi${huruf}`] }));
  const benar = h('select', { class: 'pilih', id: 's-benar' },
    ['a', 'b', 'c', 'd'].map((x) => h('option', { value: x, selected: x === f.jawabanBenar },
      x.toUpperCase())));
  const detik = h('input', { class: 'input', id: 's-detik', type: 'number', min: 5, max: 120,
    value: f.batasDetik });

  const isi = h('div', null,
    h('datalist', { id: 's-saran' }, KATEGORI_SARAN.map((k) => h('option', { value: k }))),
    medan('s-kat', 'Kategori', kat),
    medan('s-tanya', 'Pertanyaan (boleh berisi potongan kode)', tanya),
    h('div', { class: 'opsi-form' },
      opsi.map((o, i) => medan(o.id, `Opsi ${'ABCD'[i]}`, o))),
    h('div', { class: 'opsi-form' },
      medan('s-benar', 'Jawaban benar', benar), medan('s-detik', 'Batas waktu (detik)', detik)),
    galat);

  const simpan = h('button', { class: 'tombol' }, soal ? 'Simpan perubahan' : 'Tambah soal');
  const dlg = bukaDialog(soal ? 'Ubah soal' : 'Tambah soal', isi, [
    h('button', { class: 'tombol tombol-sekunder', onclick: () => dlg.close() }, 'Batal'), simpan]);

  simpan.addEventListener('click', () => jalankan(simpan, async () => {
    const badan = {
      kategori: kat.value, pertanyaan: tanya.value,
      opsiA: opsi[0].value, opsiB: opsi[1].value, opsiC: opsi[2].value, opsiD: opsi[3].value,
      jawabanBenar: benar.value, batasDetik: Number(detik.value),
    };
    try {
      const r = soal ? await api.put(`/api/guru/soal/${soal.id}`, badan)
        : await api.post('/api/guru/soal', badan);
      toast(r.pesan, 'ok');
      dlg.close();
      await muat();
    } catch (err) {
      galat.textContent = err.message;
    }
  }));
}
