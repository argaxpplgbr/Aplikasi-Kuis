# Arena Kuis C#

Platform kuis interaktif ala Kahoot untuk belajar bahasa C#. Siswa bermain kuis,
mengumpulkan poin, dan menukarnya dengan skin avatar. Guru mengelola kelas,
bank soal, jadwal kuis, serta memantau nilai dan perkembangan siswa.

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
$env:ConnectionStrings__Mysql="Server=localhost;Port=3306;Database=aplikasi_kuis;User ID=kuis_app;Password=belajar123;DateTimeKind=Utc;CharSet=utf8mb4"
$env:Keamanan__KodeUndanganGuru="GuruPrakaryaInternasional"
```

4. Jalankan:

```bash
cd backend
dotnet run
```

Buka <http://localhost:5080>. Backend sekaligus menyajikan folder `frontend/`,
jadi tidak perlu server web terpisah.

## Struktur proyek

```text
arena-kuis/
├── backend/     # C#: Program.cs, Endpoints/, Security/, Data/, Http/
├── frontend/    # index.html, siswa.html, guru.html, css/, js/
├── database/    # 01_skema.sql, 02_buat_user.sql
└── README.md
```

## Keamanan singkat

- Password disimpan sebagai hash BCrypt; akun terkunci 5 menit setelah 5 kali salah.
- Sesi memakai cookie HttpOnly + SameSite=Strict; semua query SQL berparameter.
- Hak akses dicek di server per peran dan per kepemilikan data.
- Pendaftaran guru wajib kode undangan.
- Untuk produksi: pakai HTTPS dan ganti semua nilai bertanda `GANTI`.
