-- Jalankan satu kali setelah migration_absensiku_v2.sql.
-- Menyimpan foto hasil scan dan informasi keputusan admin.
ALTER TABLE face_biometric
  MODIFY COLUMN face_descriptor JSON NULL,
  ADD COLUMN face_photo MEDIUMBLOB NULL,
  ADD COLUMN reviewed_by_user_id INT NULL,
  ADD COLUMN reviewed_at TIMESTAMP NULL,
  ADD CONSTRAINT fk_face_reviewed_by FOREIGN KEY (reviewed_by_user_id)
    REFERENCES users(id_user) ON DELETE SET NULL;
