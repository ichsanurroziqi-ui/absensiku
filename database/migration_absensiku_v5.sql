-- Riwayat keputusan pendaftaran wajah.
-- Jalankan satu kali setelah migration_absensiku_v3.sql dan migration_absensiku_v4.sql.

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
  CONSTRAINT fk_face_history_student FOREIGN KEY (id_mahasiswa)
    REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  CONSTRAINT fk_face_history_reviewer FOREIGN KEY (reviewed_by_user_id)
    REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Salin data pendaftaran terakhir yang sudah ada agar riwayat lama tetap terlihat.
INSERT INTO face_verification_history
  (id_mahasiswa, id_biometric, face_photo, status_verifikasi, submitted_at, reviewed_by_user_id, reviewed_at)
SELECT f.id_mahasiswa, f.id_biometric, f.face_photo, f.status_verifikasi,
       COALESCE(f.updated_at, CURRENT_TIMESTAMP), f.reviewed_by_user_id, f.reviewed_at
FROM face_biometric f
WHERE f.face_photo IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM face_verification_history h WHERE h.id_biometric = f.id_biometric
  );
