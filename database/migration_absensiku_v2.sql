-- Jalankan satu kali pada database db_absensiku yang sudah dibuat dari skema lama.
-- Instalasi baru cukup menjalankan absensiku.sql.
USE db_absensiku;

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

ALTER TABLE users
  ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE jadwal_kuliah
  ADD UNIQUE KEY uq_jadwal_kelas_hari_jam (kelas, hari, jam_mulai);

ALTER TABLE absensi
  ADD COLUMN metode_absen ENUM('Wajah','Manual GPS','Admin') NOT NULL DEFAULT 'Wajah' AFTER jam_pulang,
  ADD COLUMN latitude DECIMAL(10,7) NULL AFTER metode_absen,
  ADD COLUMN longitude DECIMAL(10,7) NULL AFTER latitude,
  ADD COLUMN diubah_oleh_user_id INT NULL AFTER status,
  ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  ADD UNIQUE KEY uq_absensi_mahasiswa_jadwal_tanggal (id_mahasiswa, id_jadwal, tanggal),
  ADD INDEX idx_absensi_tanggal_status (tanggal, status),
  ADD CONSTRAINT fk_absensi_diubah_oleh FOREIGN KEY (diubah_oleh_user_id)
    REFERENCES users(id_user) ON DELETE SET NULL;

ALTER TABLE pengajuan_izin
  ADD COLUMN lampiran VARCHAR(255) NULL AFTER alasan,
  ADD COLUMN diajukan_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN diputuskan_oleh_user_id INT NULL,
  ADD COLUMN diputuskan_pada TIMESTAMP NULL,
  ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  ADD INDEX idx_pengajuan_status_tanggal (status_validasi, tgl_mulai, tgl_selesai),
  ADD CONSTRAINT fk_izin_diputuskan_oleh FOREIGN KEY (diputuskan_oleh_user_id)
    REFERENCES users(id_user) ON DELETE SET NULL;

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

ALTER TABLE face_biometric
  ADD UNIQUE KEY uq_face_biometric_mahasiswa (id_mahasiswa);

CREATE OR REPLACE VIEW v_absensi_mahasiswa AS
SELECT
  a.id_absensi, a.id_mahasiswa, m.nim, m.nama_lengkap, m.kelas,
  a.id_jadwal, mk.kode_mk, mk.nama_mk, a.tanggal, a.jam_masuk, a.jam_pulang,
  a.metode_absen, a.latitude, a.longitude, a.jarak_gps_meter, a.skor_wajah,
  a.status, a.updated_at
FROM absensi a
JOIN mahasiswa m ON m.id_mahasiswa = a.id_mahasiswa
JOIN jadwal_kuliah j ON j.id_jadwal = a.id_jadwal
JOIN mata_kuliah mk ON mk.id_mk = j.id_mk;

CREATE OR REPLACE VIEW v_pengajuan_izin_mahasiswa AS
SELECT
  p.id_izin, p.id_mahasiswa, m.nim, m.nama_lengkap, m.kelas, p.jenis,
  p.tgl_mulai, p.tgl_selesai, p.alasan, p.lampiran, p.status_validasi,
  p.diajukan_pada, p.diputuskan_oleh_user_id, p.diputuskan_pada
FROM pengajuan_izin p
JOIN mahasiswa m ON m.id_mahasiswa = p.id_mahasiswa;

CREATE OR REPLACE VIEW v_dashboard_admin_harian AS
SELECT
  (SELECT COUNT(*) FROM mahasiswa WHERE status_akademik = 'Aktif') AS total_mahasiswa,
  (SELECT COUNT(*) FROM permintaan_akun_mahasiswa WHERE status = 'Menunggu') AS permintaan_akun_menunggu,
  (SELECT COUNT(DISTINCT a.id_mahasiswa)
   FROM absensi a
   WHERE a.tanggal = CURRENT_DATE AND a.status IN ('Hadir', 'Terlambat')) AS hadir_hari_ini,
  (SELECT COUNT(DISTINCT izin.id_mahasiswa)
   FROM (
     SELECT a.id_mahasiswa FROM absensi a
     WHERE a.tanggal = CURRENT_DATE AND a.status IN ('Izin', 'Sakit')
       AND NOT EXISTS (
         SELECT 1 FROM absensi hadir WHERE hadir.id_mahasiswa = a.id_mahasiswa
           AND hadir.tanggal = CURRENT_DATE AND hadir.status IN ('Hadir', 'Terlambat')
       )
     UNION
     SELECT p.id_mahasiswa FROM pengajuan_izin p
     WHERE p.status_validasi = 'Disetujui'
       AND CURRENT_DATE BETWEEN p.tgl_mulai AND p.tgl_selesai
       AND NOT EXISTS (
         SELECT 1 FROM absensi hadir WHERE hadir.id_mahasiswa = p.id_mahasiswa
           AND hadir.tanggal = CURRENT_DATE AND hadir.status IN ('Hadir', 'Terlambat')
       )
   ) AS izin) AS izin_sakit_hari_ini,
  (SELECT COUNT(*) FROM mahasiswa m
   WHERE m.status_akademik = 'Aktif'
     AND NOT EXISTS (
       SELECT 1 FROM absensi a WHERE a.id_mahasiswa = m.id_mahasiswa
         AND a.tanggal = CURRENT_DATE
         AND a.status IN ('Hadir', 'Terlambat', 'Izin', 'Sakit')
     )
     AND NOT EXISTS (
       SELECT 1 FROM pengajuan_izin p WHERE p.id_mahasiswa = m.id_mahasiswa
         AND p.status_validasi = 'Disetujui'
         AND CURRENT_DATE BETWEEN p.tgl_mulai AND p.tgl_selesai
     )) AS belum_hadir;
