# Arena Kuis C#

Platform kuis interaktif ala Kahoot untuk belajar bahasa C#. Siswa bermain kuis,
mengumpulkan poin, dan menukarnya dengan skin avatar. Guru mengelola kelas,
bank soal, jadwal kuis, serta memantau nilai dan perkembangan siswa.

- **Landing page:** HTML, CSS, JavaScript biasa (halaman perkenalan + demo kuis)
- **Frontend:** HTML, CSS, JavaScript biasa (tanpa framework)
- **Backend:** C# ASP.NET Core (.NET 10, Minimal API)
- **Database:** MySQL 8.0, nama database `aplikasi_kuis`

## Sistem

| Bagian | Penjelasan |
|---|---|
| Dua peran | **Siswa** dan **Guru**, masing-masing punya tabel dan dashboard sendiri. |
| Kelas | Guru membuat kelas dan mendapat kode 6 karakter. Siswa bergabung dengan kode itu. |
| Bank soal | Guru menulis soal pilihan ganda (A–D), memberi kategori (Looping, OOP, dst.) dan batas waktu. |
| Kuis | Guru memilih soal dari bank, menentukan kelas dan jadwal tayang. Kuis lama bisa diarsipkan. |
| Poin | Benar = 100 poin + bonus kecepatan sampai 50 poin. Salah atau waktu habis = 0. |
| Toko | Poin ditukar dengan skin avatar. Skin yang dimiliki bisa dipakai kapan saja. |
| Peringkat | Papan 20 besar, global maupun per kelas. |
| Analitik | Guru melihat rekap nilai (bisa diunduh CSV), tren rata-rata per kuis, dan akurasi per kategori. |

Aturan penting:

- Poin hanya diberikan pada **percobaan resmi pertama** sebuah kuis yang belum diarsipkan.
  Pengulangan dan kuis arsip adalah mode latihan (tanpa poin, tidak masuk rekap).
- Waktu dan skor dihitung di server, bukan di browser.

## Landing page

Folder `Landing page/` berisi halaman perkenalan yang tampil lebih dulu sebelum
pengguna masuk ke aplikasi.

- **Demo kuis:** 3 soal C# dengan timer 15 detik. Poinnya memakai rumus yang sama
  dengan backend. Ini hanya demo, poin tidak disimpan.
- **Kalkulator poin:** geser waktu menjawab dan jumlah soal benar untuk melihat
  total poin dan skin avatar yang bisa dibeli.
- **Tab Siswa dan Guru:** ringkasan fitur masing-masing peran.
- **Tombol masuk:** semua tombol (Masuk, Mulai gratis, Daftar, dst.) mengarah ke
  halaman masuk aplikasi di `frontend/index.html` dengan `?peran=siswa` atau
  `?peran=guru`.

### Menyambungkan ke aplikasi

Alamat aplikasi diatur di bagian bawah `Landing page/script.js`:

```js
const URL_APLIKASI = 'http://localhost:5080';
```

| Situasi | Nilai `URL_APLIKASI` |
|---|---|
| Lokal (landing dibuka terpisah) | `'http://localhost:5080'` |
| Produksi | domain aplikasi, misalnya `'https://kuis.sekolahmu.sch.id'` |
| Landing disajikan dari server yang sama dengan backend | `''` (kosong) |

## Cara memasang

Prasyarat: **.NET SDK 10** dan **MySQL 8.0**.

```bash
# 1. Buat database + tabel + data skin
mysql -u root -p < database/01_skema.sql

# 2. (Disarankan) buat user khusus aplikasi
#    Ganti dulu password di file ini
mysql -u root -p < database/02_buat_user.sql
```

3. Isi konfigurasi rahasia **lewat environment variable** (jangan tulis password asli di Git):

```bash
# Linux / macOS
export ConnectionStrings__Mysql="Server=localhost;Port=3306;Database=aplikasi_kuis;User ID=kuis_app;Password=PASSWORD_ANDA;DateTimeKind=Utc;CharSet=utf8mb4"
export Keamanan__KodeUndanganGuru="KODE_RAHASIA_GURU"
```

```powershell
# Windows PowerShell
$env:ConnectionStrings__Mysql="Server=localhost;Port=3306;Database=aplikasi_kuis;User ID=kuis_app;Password=PASSWORD_ANDA;DateTimeKind=Utc;CharSet=utf8mb4"
$env:Keamanan__KodeUndanganGuru="KODE_RAHASIA_GURU"
```

4. Jalankan backend:

```bash
cd backend
dotnet run
```

Backend berjalan di <http://localhost:5080> dan sekaligus menyajikan folder
`frontend/`, jadi tidak perlu server web terpisah untuk aplikasinya.

## Cara menjalankan (lokal)

Urutannya: **backend dulu, baru landing page.**

1. Pastikan MySQL menyala dan database sudah dibuat (langkah 1 di atas).
2. Jalankan backend (`dotnet run` di folder `backend`) dan biarkan terminalnya
   tetap terbuka sampai muncul `Now listening on: http://localhost:5080`.
3. Buka landing page, pilih salah satu:
   - klik dua kali `Landing page/index.html`, atau
   - klik kanan `index.html` di VS Code lalu **Open with Live Server**, atau
   - jalankan server sederhana:
     ```bash
     cd "Landing page"
     python -m http.server 5500
     ```
     lalu buka <http://localhost:5500>.
4. Klik **Masuk** atau **Mulai gratis**. Kamu akan pindah ke
   `http://localhost:5080` (halaman masuk aplikasi).

Kalau backend belum menyala, tombol di landing page akan menampilkan
"site can't be reached".

## Cara bermain

**Siswa**

1. Daftar akun sebagai *Saya Siswa*, lalu masuk.
2. Buka **Kelas Saya**, masukkan kode kelas dari guru.
3. Buka **Kuis** (atau tombol di Beranda), tekan **Mulai**.
4. Pilih jawaban sebelum timer habis. Hasil benar/salah langsung tampil.
5. Kumpulkan poin, belanja skin di **Toko Avatar**, cek posisi di **Papan Peringkat**.

**Guru**

1. Daftar sebagai *Saya Guru* (butuh kode undangan guru dari admin), lalu masuk.
2. **Kelas Siswa**: buat kelas dan bagikan kodenya.
3. **Bank Soal**: tambah soal C# beserta kategorinya.
4. **Buat Kuis**: pilih kelas, jadwal, dan soal, lalu rilis. Arsipkan kuis lama bila perlu.
5. **Nilai & Analitik**: filter berdasarkan kelas, tanggal, atau bulan; unduh CSV.

## Struktur proyek

```text
arena-kuis/
├── Landing page/  # index.html, style.css, script.js (halaman perkenalan)
├── backend/       # C#: Program.cs, Endpoints/, Security/, Data/, Http/
├── frontend/      # index.html (masuk), siswa.html, guru.html, css/, js/
├── database/      # 01_skema.sql, 02_buat_user.sql
└── README.md
```

## Keamanan singkat

- Password disimpan sebagai hash BCrypt; akun terkunci 5 menit setelah 5 kali salah.
- Sesi memakai cookie HttpOnly + SameSite=Strict; semua query SQL berparameter.
- Hak akses dicek di server per peran dan per kepemilikan data.
- Pendaftaran guru wajib kode undangan.
- Untuk produksi: pakai HTTPS dan ganti semua nilai bertanda `GANTI`.


## Tambah file baru
buat file bernama atau kalau sudah ada tambah kode ini
{
  "Urls": "http://localhost:5080",
  "ConnectionStrings": {
    "Mysql": "Server=localhost;Port=3306;Database=aplikasi_kuis;User ID=kuis_app;Password=PASSWORD_DATABBASE_MU;DateTimeKind=Utc;CharSet=utf8mb4"
  },
  "Keamanan": {
    "KodeUndanganGuru": "KODE_RAHASIA_SAMA_KAMU"
  },
  "Logging": {
    "LogLevel": { "Default": "Information", "Microsoft.AspNetCore": "Warning" }
  },
  "AllowedHosts": "localhost"
}