-- Skema Arena Kuis C# | MySQL 8.0 | database: aplikasi_kuis
CREATE DATABASE IF NOT EXISTS aplikasi_kuis
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE aplikasi_kuis;

-- Skin / avatar yang dijual di toko
CREATE TABLE skin (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  nama       VARCHAR(40)  NOT NULL,
  deskripsi  VARCHAR(120) NOT NULL,
  emoji      VARCHAR(8)   NOT NULL,
  warna      CHAR(7)      NOT NULL,
  harga      INT          NOT NULL DEFAULT 0 CHECK (harga >= 0)
) ENGINE=InnoDB;

-- Tabel guru: password hanya disimpan sebagai hash BCrypt (60 karakter)
CREATE TABLE guru (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  nama            VARCHAR(80)  NOT NULL,
  username        VARCHAR(30)  NOT NULL UNIQUE,
  email           VARCHAR(100) NOT NULL UNIQUE,
  password_hash   VARCHAR(100) NOT NULL,
  role            ENUM('guru') NOT NULL DEFAULT 'guru',
  gagal_login     INT          NOT NULL DEFAULT 0,
  terkunci_sampai DATETIME(3)  NULL,
  dibuat_pada     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

-- Tabel siswa: sama seperti guru, ditambah point dan skin aktif
CREATE TABLE siswa (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  nama            VARCHAR(80)   NOT NULL,
  username        VARCHAR(30)   NOT NULL UNIQUE,
  email           VARCHAR(100)  NOT NULL UNIQUE,
  password_hash   VARCHAR(100)  NOT NULL,
  point           INT           NOT NULL DEFAULT 0 CHECK (point >= 0),
  role            ENUM('siswa') NOT NULL DEFAULT 'siswa',
  skin_aktif_id   INT           NOT NULL DEFAULT 1,
  gagal_login     INT           NOT NULL DEFAULT 0,
  terkunci_sampai DATETIME(3)   NULL,
  dibuat_pada     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_siswa_point (point),
  CONSTRAINT fk_siswa_skin FOREIGN KEY (skin_aktif_id) REFERENCES skin(id)
) ENGINE=InnoDB;

CREATE TABLE skin_siswa (
  siswa_id    INT NOT NULL,
  skin_id     INT NOT NULL,
  dibeli_pada DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (siswa_id, skin_id),
  FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE,
  FOREIGN KEY (skin_id)  REFERENCES skin(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kelas (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  guru_id     INT         NOT NULL,
  nama        VARCHAR(60) NOT NULL,
  kode        CHAR(6)     NOT NULL UNIQUE,
  dibuat_pada DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (guru_id) REFERENCES guru(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kelas_siswa (
  kelas_id       INT NOT NULL,
  siswa_id       INT NOT NULL,
  bergabung_pada DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (kelas_id, siswa_id),
  FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE CASCADE,
  FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Bank soal milik guru
CREATE TABLE soal (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  guru_id       INT           NOT NULL,
  kategori      VARCHAR(40)   NOT NULL,
  pertanyaan    VARCHAR(600)  NOT NULL,
  opsi_a        VARCHAR(200)  NOT NULL,
  opsi_b        VARCHAR(200)  NOT NULL,
  opsi_c        VARCHAR(200)  NOT NULL,
  opsi_d        VARCHAR(200)  NOT NULL,
  jawaban_benar ENUM('a','b','c','d') NOT NULL,
  batas_detik   INT           NOT NULL DEFAULT 20 CHECK (batas_detik BETWEEN 5 AND 120),
  dibuat_pada   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_soal_guru_kategori (guru_id, kategori),
  FOREIGN KEY (guru_id) REFERENCES guru(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kuis (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  kelas_id      INT          NOT NULL,
  judul         VARCHAR(100) NOT NULL,
  jadwal_tayang DATETIME(3)  NOT NULL,
  diarsipkan    TINYINT(1)   NOT NULL DEFAULT 0,
  dibuat_pada   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_kuis_kelas (kelas_id, jadwal_tayang),
  FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kuis_soal (
  kuis_id INT NOT NULL,
  soal_id INT NOT NULL,
  urutan  INT NOT NULL,
  PRIMARY KEY (kuis_id, soal_id),
  FOREIGN KEY (kuis_id) REFERENCES kuis(id) ON DELETE CASCADE,
  FOREIGN KEY (soal_id) REFERENCES soal(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Satu baris = satu kali siswa mengerjakan kuis
CREATE TABLE percobaan (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  kuis_id          INT         NOT NULL,
  siswa_id         INT         NOT NULL,
  soal_sekarang_id INT         NULL,
  soal_mulai       DATETIME(3) NULL,
  skor             INT         NOT NULL DEFAULT 0,
  jumlah_benar     INT         NOT NULL DEFAULT 0,
  poin_sah         TINYINT(1)  NOT NULL DEFAULT 0,
  poin_diberikan   INT         NOT NULL DEFAULT 0,
  mulai            DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  selesai          DATETIME(3) NULL,
  INDEX idx_percobaan_siswa (siswa_id, kuis_id),
  INDEX idx_percobaan_kuis (kuis_id, selesai),
  FOREIGN KEY (kuis_id)  REFERENCES kuis(id)  ON DELETE CASCADE,
  FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE jawaban (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  percobaan_id BIGINT      NOT NULL,
  soal_id      INT         NOT NULL,
  pilihan      ENUM('a','b','c','d') NULL,
  benar        TINYINT(1)  NOT NULL,
  poin         INT         NOT NULL DEFAULT 0,
  waktu_ms     INT         NOT NULL DEFAULT 0,
  UNIQUE KEY uq_jawaban (percobaan_id, soal_id),
  FOREIGN KEY (percobaan_id) REFERENCES percobaan(id) ON DELETE CASCADE,
  FOREIGN KEY (soal_id)      REFERENCES soal(id)      ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Data awal toko (id 1 = skin gratis bawaan)
INSERT INTO skin (nama, deskripsi, emoji, warna, harga) VALUES
 ('Gelembung Ungu',   'Skin bawaan yang selalu setia.',         '🫧', '#E3DFF4', 0),
 ('Robot Kode',       'Berpikir dalam biner, berhati lembut.',  '🤖', '#D6E6F5', 300),
 ('Kucing Kompilasi', 'Selalu mendarat dengan build hijau.',    '🐱', '#F9DE8A', 500),
 ('Roket Looping',    'Meluncur tanpa infinite loop.',          '🚀', '#F4D3D9', 800),
 ('Ninja Debug',      'Menangkap bug tanpa suara.',             '🥷', '#DCDCE8', 1200),
 ('Naga Objek',       'Mewarisi semua kekuatan class induk.',   '🐲', '#D6EFDA', 1500),
 ('Mahkota Juara',    'Hanya untuk raja dan ratu leaderboard.', '👑', '#F9DE8A', 2500);
