-- Perbaiki pengajuan izin lama tanpa status dan cegah status NULL pada pengajuan berikutnya.
USE db_absensiku;

UPDATE pengajuan_izin
SET status_validasi = 'Menunggu'
WHERE status_validasi IS NULL;

ALTER TABLE pengajuan_izin
  MODIFY COLUMN status_validasi ENUM('Menunggu','Disetujui','Ditolak') NOT NULL DEFAULT 'Menunggu';
