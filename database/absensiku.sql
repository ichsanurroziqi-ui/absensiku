-- Database AbsensiKu - Teknik Informatika (Semester 1 - 8)
CREATE DATABASE IF NOT EXISTS db_absensiku;
USE db_absensiku;

CREATE TABLE IF NOT EXISTS users (
  id_user INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','mahasiswa') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Form Hubungi admin membuat permintaan; API meng-hash password sebelum menyimpannya.
CREATE TABLE IF NOT EXISTS permintaan_akun_mahasiswa (
  id_permohonan BIGINT AUTO_INCREMENT PRIMARY KEY,
  nim VARCHAR(20) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  jenis_kelamin ENUM('Laki-laki','Perempuan') NOT NULL,
  kelas VARCHAR(15) NOT NULL,
  semester TINYINT NOT NULL,
  status ENUM('Menunggu','Disetujui','Ditolak') NOT NULL DEFAULT 'Menunggu',
  catatan_admin VARCHAR(255) NULL,
  diajukan_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  diputuskan_oleh_user_id INT NULL,
  diputuskan_pada TIMESTAMP NULL,
  id_user_terbuat INT NULL,
  INDEX idx_permohonan_akun_status (status, diajukan_pada),
  INDEX idx_permohonan_akun_identitas (nim, email),
  FOREIGN KEY (diputuskan_oleh_user_id) REFERENCES users(id_user) ON DELETE SET NULL,
  FOREIGN KEY (id_user_terbuat) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mahasiswa (
  id_mahasiswa INT AUTO_INCREMENT PRIMARY KEY,
  id_user INT NOT NULL,
  nim VARCHAR(20) UNIQUE NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  jenis_kelamin ENUM('Laki-laki','Perempuan') NOT NULL,
  prodi VARCHAR(50) DEFAULT 'Teknik Informatika',
  kelas VARCHAR(15) NOT NULL,
  semester TINYINT NOT NULL,
  status_akademik ENUM('Aktif','Nonaktif') DEFAULT 'Aktif',
  FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mata_kuliah (
  id_mk INT AUTO_INCREMENT PRIMARY KEY,
  kode_mk VARCHAR(15) UNIQUE NOT NULL,
  nama_mk VARCHAR(100) NOT NULL,
  sks TINYINT NOT NULL,
  semester TINYINT NOT NULL,
  dosen_pengampu VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jadwal_kuliah (
  id_jadwal INT AUTO_INCREMENT PRIMARY KEY,
  id_mk INT NOT NULL,
  kelas VARCHAR(15) NOT NULL,
  hari VARCHAR(15) NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  ruang VARCHAR(30) NOT NULL,
  UNIQUE KEY uq_jadwal_kelas_hari_jam (kelas, hari, jam_mulai),
  FOREIGN KEY (id_mk) REFERENCES mata_kuliah(id_mk) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS absensi (
  id_absensi INT AUTO_INCREMENT PRIMARY KEY,
  id_mahasiswa INT NOT NULL,
  id_jadwal INT NOT NULL,
  tanggal DATE NOT NULL,
  jam_masuk TIME NULL,
  jam_pulang TIME NULL,
  metode_absen ENUM('Wajah','Manual GPS','Admin') NOT NULL DEFAULT 'Wajah',
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  jarak_gps_meter DECIMAL(6,2) DEFAULT 0,
  skor_wajah DECIMAL(5,2) DEFAULT 0,
  status ENUM('Hadir','Terlambat','Izin','Sakit','Alpha') NOT NULL,
  diubah_oleh_user_id INT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_absensi_mahasiswa_jadwal_tanggal (id_mahasiswa, id_jadwal, tanggal),
  INDEX idx_absensi_tanggal_status (tanggal, status),
  FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  FOREIGN KEY (id_jadwal) REFERENCES jadwal_kuliah(id_jadwal) ON DELETE CASCADE,
  FOREIGN KEY (diubah_oleh_user_id) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pengajuan_izin (
  id_izin INT AUTO_INCREMENT PRIMARY KEY,
  id_mahasiswa INT NOT NULL,
  jenis ENUM('Izin','Sakit') NOT NULL,
  tgl_mulai DATE NOT NULL,
  tgl_selesai DATE NOT NULL,
  alasan TEXT NOT NULL,
  lampiran VARCHAR(255) NULL,
  status_validasi ENUM('Menunggu','Disetujui','Ditolak') NOT NULL DEFAULT 'Menunggu',
  diajukan_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  diputuskan_oleh_user_id INT NULL,
  diputuskan_pada TIMESTAMP NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_pengajuan_status_tanggal (status_validasi, tgl_mulai, tgl_selesai),
  FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  FOREIGN KEY (diputuskan_oleh_user_id) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lokasi_kampus (
  id_lokasi INT AUTO_INCREMENT PRIMARY KEY,
  nama_lokasi VARCHAR(100) NOT NULL,
  UNIQUE KEY uq_lokasi_nama (nama_lokasi),
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  radius_meter INT UNSIGNED NOT NULL DEFAULT 100,
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CHECK (radius_meter > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO lokasi_kampus (nama_lokasi, latitude, longitude, radius_meter, aktif)
VALUES ('Gedung Utama Kampus Teknik Informatika', -7.1631240, 111.8814210, 100, TRUE)
ON DUPLICATE KEY UPDATE
  latitude = VALUES(latitude), longitude = VALUES(longitude), radius_meter = VALUES(radius_meter), aktif = VALUES(aktif);

CREATE TABLE IF NOT EXISTS face_biometric (
  id_biometric INT AUTO_INCREMENT PRIMARY KEY,
  id_mahasiswa INT NOT NULL,
  face_descriptor JSON NULL,
  face_photo MEDIUMBLOB NOT NULL,
  status_verifikasi ENUM('Terverifikasi','Menunggu','Ditolak') DEFAULT 'Menunggu',
  reviewed_by_user_id INT NULL,
  reviewed_at TIMESTAMP NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_face_biometric_mahasiswa (id_mahasiswa),
  FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS face_verification_history (
  id_history BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_mahasiswa INT NOT NULL,
  id_biometric INT NOT NULL,
  face_photo MEDIUMBLOB NOT NULL,
  status_verifikasi ENUM('Menunggu','Terverifikasi','Ditolak') NOT NULL DEFAULT 'Menunggu',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by_user_id INT NULL,
  reviewed_at TIMESTAMP NULL,
  INDEX idx_face_history_student_date (id_mahasiswa, submitted_at),
  INDEX idx_face_history_status_date (status_verifikasi, reviewed_at),
  FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- View bersama untuk riwayat mahasiswa dan laporan admin.
CREATE OR REPLACE VIEW v_absensi_mahasiswa AS
SELECT
  a.id_absensi,
  a.id_mahasiswa,
  m.nim,
  m.nama_lengkap,
  m.kelas,
  a.id_jadwal,
  mk.kode_mk,
  mk.nama_mk,
  a.tanggal,
  a.jam_masuk,
  a.jam_pulang,
  a.metode_absen,
  a.latitude,
  a.longitude,
  a.jarak_gps_meter,
  a.skor_wajah,
  a.status,
  a.updated_at
FROM absensi a
JOIN mahasiswa m ON m.id_mahasiswa = a.id_mahasiswa
JOIN jadwal_kuliah j ON j.id_jadwal = a.id_jadwal
JOIN mata_kuliah mk ON mk.id_mk = j.id_mk;

-- View bersama untuk daftar izin mahasiswa dan validasi admin.
CREATE OR REPLACE VIEW v_pengajuan_izin_mahasiswa AS
SELECT
  p.id_izin,
  p.id_mahasiswa,
  m.nim,
  m.nama_lengkap,
  m.kelas,
  p.jenis,
  p.tgl_mulai,
  p.tgl_selesai,
  p.alasan,
  p.lampiran,
  p.status_validasi,
  p.diajukan_pada,
  p.diputuskan_oleh_user_id,
  p.diputuskan_pada
FROM pengajuan_izin p
JOIN mahasiswa m ON m.id_mahasiswa = p.id_mahasiswa;

-- Ringkasan dashboard admin. Set zona waktu koneksi database ke WIB (+07:00).
CREATE OR REPLACE VIEW v_dashboard_admin_harian AS
SELECT
  (SELECT COUNT(*) FROM mahasiswa WHERE status_akademik = 'Aktif') AS total_mahasiswa,
  (SELECT COUNT(*) FROM permintaan_akun_mahasiswa WHERE status = 'Menunggu') AS permintaan_akun_menunggu,
  (SELECT COUNT(DISTINCT a.id_mahasiswa)
   FROM absensi a
   WHERE a.tanggal = CURRENT_DATE AND a.status IN ('Hadir', 'Terlambat')) AS hadir_hari_ini,
  (SELECT COUNT(DISTINCT izin.id_mahasiswa)
   FROM (
     SELECT a.id_mahasiswa
     FROM absensi a
     WHERE a.tanggal = CURRENT_DATE AND a.status IN ('Izin', 'Sakit')
       AND NOT EXISTS (
         SELECT 1 FROM absensi hadir
         WHERE hadir.id_mahasiswa = a.id_mahasiswa
           AND hadir.tanggal = CURRENT_DATE
           AND hadir.status IN ('Hadir', 'Terlambat')
       )
     UNION
     SELECT p.id_mahasiswa
     FROM pengajuan_izin p
     WHERE p.status_validasi = 'Disetujui'
       AND CURRENT_DATE BETWEEN p.tgl_mulai AND p.tgl_selesai
       AND NOT EXISTS (
         SELECT 1 FROM absensi hadir
         WHERE hadir.id_mahasiswa = p.id_mahasiswa
           AND hadir.tanggal = CURRENT_DATE
           AND hadir.status IN ('Hadir', 'Terlambat')
       )
   ) AS izin) AS izin_sakit_hari_ini,
  (SELECT COUNT(*)
   FROM mahasiswa m
   WHERE m.status_akademik = 'Aktif'
     AND NOT EXISTS (
       SELECT 1 FROM absensi a
       WHERE a.id_mahasiswa = m.id_mahasiswa
         AND a.tanggal = CURRENT_DATE
         AND a.status IN ('Hadir', 'Terlambat', 'Izin', 'Sakit')
     )
     AND NOT EXISTS (
       SELECT 1 FROM pengajuan_izin p
       WHERE p.id_mahasiswa = m.id_mahasiswa
         AND p.status_validasi = 'Disetujui'
         AND CURRENT_DATE BETWEEN p.tgl_mulai AND p.tgl_selesai
     )) AS belum_hadir;
