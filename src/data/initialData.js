/* ============================================================================
 * KONSTANTA & DATA AWAL (TERSTRUKTUR SESUAI RELASI MYSQL ABSENSIKU)
 * ============================================================================ */

export const MYSQL_SCHEMA_TABLES = [
  {
    name: 'users',
    engine: 'InnoDB',
    description: 'Tabel autentikasi terpadu untuk Admin & Mahasiswa',
    columns: [
      { field: 'id_user', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'username', type: 'VARCHAR(50)', key: 'UNI', note: 'NIM atau username admin' },
      { field: 'email', type: 'VARCHAR(100)', key: 'UNI', note: 'Email institusi' },
      { field: 'password_hash', type: 'VARCHAR(255)', key: '', note: 'Bcrypt hash' },
      { field: 'role', type: "ENUM('admin','mahasiswa')", key: '', note: 'Hak akses portal' },
      { field: 'created_at', type: 'TIMESTAMP', key: '', note: 'Waktu pembuatan akun' },
      { field: 'updated_at', type: 'TIMESTAMP', key: '', note: 'Perubahan akun terakhir' }
    ]
  },
  {
    name: 'permintaan_akun_mahasiswa',
    engine: 'InnoDB',
    description: 'Permintaan akun dari halaman login yang menunggu keputusan admin',
    columns: [
      { field: 'id_permohonan', type: 'BIGINT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'nim', type: 'VARCHAR(20)', key: '', note: 'NIM yang diminta' },
      { field: 'nama_lengkap', type: 'VARCHAR(100)', key: '', note: 'Nama pemohon' },
      { field: 'email', type: 'VARCHAR(100)', key: '', note: 'Email akun yang diminta' },
      { field: 'password_hash', type: 'VARCHAR(255)', key: '', note: 'Password di-hash oleh backend' },
      { field: 'kelas', type: 'VARCHAR(15)', key: '', note: 'Kelas mahasiswa' },
      { field: 'semester', type: 'TINYINT', key: '', note: 'Semester mahasiswa' },
      { field: 'status', type: "ENUM('Menunggu','Disetujui','Ditolak')", key: '', note: 'Keputusan admin' },
      { field: 'diputuskan_oleh_user_id', type: 'INT', key: 'FK', note: 'Admin yang memutus permintaan' },
      { field: 'id_user_terbuat', type: 'INT', key: 'FK', note: 'Akun yang dibuat saat disetujui' }
    ]
  },
  {
    name: 'mahasiswa',
    engine: 'InnoDB',
    description: 'Biodata akademik mahasiswa aktif (Prodi Teknik Informatika)',
    columns: [
      { field: 'id_mahasiswa', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'id_user', type: 'INT', key: 'FK', note: 'Relasi ke users(id_user)' },
      { field: 'nim', type: 'VARCHAR(20)', key: 'UNI', note: 'Nomor Induk Mahasiswa' },
      { field: 'nama_lengkap', type: 'VARCHAR(100)', key: '', note: 'Nama lengkap mahasiswa' },
      { field: 'jenis_kelamin', type: "ENUM('Laki-laki','Perempuan')", key: '', note: 'Jenis kelamin' },
      { field: 'prodi', type: 'VARCHAR(50)', key: '', note: 'Teknik Informatika (TI)' },
      { field: 'kelas', type: 'VARCHAR(15)', key: '', note: 'TI-1A s.d. TI-8C' },
      { field: 'semester', type: 'TINYINT', key: '', note: 'Semester 1 - 8' },
      { field: 'status_akademik', type: "ENUM('Aktif','Nonaktif')", key: '', note: 'Status perkuliahan' }
    ]
  },
  {
    name: 'mata_kuliah',
    engine: 'InnoDB',
    description: 'Daftar mata kuliah kurikulum Teknik Informatika (Semester 1-8)',
    columns: [
      { field: 'id_mk', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'kode_mk', type: 'VARCHAR(15)', key: 'UNI', note: 'Kode MK (mis. TI301)' },
      { field: 'nama_mk', type: 'VARCHAR(100)', key: '', note: 'Nama mata kuliah' },
      { field: 'sks', type: 'TINYINT', key: '', note: 'Bobot SKS' },
      { field: 'semester', type: 'TINYINT', key: '', note: 'Semester 1 - 8' },
      { field: 'dosen_pengampu', type: 'VARCHAR(100)', key: '', note: 'Nama dosen' }
    ]
  },
  {
    name: 'jadwal_kuliah',
    engine: 'InnoDB',
    description: 'Jadwal pertemuan mingguan per kelas & ruang kampus',
    columns: [
      { field: 'id_jadwal', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'id_mk', type: 'INT', key: 'FK', note: 'Relasi ke mata_kuliah(id_mk)' },
      { field: 'kelas', type: 'VARCHAR(15)', key: '', note: 'Kelas TI-1A s.d. TI-8C' },
      { field: 'hari', type: 'VARCHAR(15)', key: '', note: 'Senin - Sabtu' },
      { field: 'jam_mulai', type: 'TIME', key: '', note: 'Jam mulai kuliah (WIB)' },
      { field: 'jam_selesai', type: 'TIME', key: '', note: 'Jam selesai kuliah (WIB)' },
      { field: 'ruang', type: 'VARCHAR(30)', key: '', note: 'Ruang kelas / Lab' }
    ]
  },
  {
    name: 'absensi',
    engine: 'InnoDB',
    description: 'Transaksi kehadiran harian dengan validasi GPS & Face Recognition',
    columns: [
      { field: 'id_absensi', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'id_mahasiswa', type: 'INT', key: 'FK', note: 'Relasi ke mahasiswa(id_mahasiswa)' },
      { field: 'id_jadwal', type: 'INT', key: 'FK', note: 'Relasi ke jadwal_kuliah(id_jadwal)' },
      { field: 'tanggal', type: 'DATE', key: '', note: 'Tanggal perkuliahan' },
      { field: 'jam_masuk', type: 'TIME', key: '', note: 'Waktu scan masuk (WIB)' },
      { field: 'jam_pulang', type: 'TIME', key: '', note: 'Waktu scan pulang (WIB)' },
      { field: 'metode_absen', type: "ENUM('Wajah','Manual GPS','Admin')", key: '', note: 'Cara pencatatan absensi' },
      { field: 'latitude', type: 'DECIMAL(10,7)', key: '', note: 'Latitude lokasi perangkat' },
      { field: 'longitude', type: 'DECIMAL(10,7)', key: '', note: 'Longitude lokasi perangkat' },
      { field: 'jarak_gps_meter', type: 'DECIMAL(6,2)', key: '', note: 'Jarak Haversine dari kampus' },
      { field: 'skor_wajah', type: 'DECIMAL(5,2)', key: '', note: 'Confidence face match (%)' },
      { field: 'status', type: "ENUM('Hadir','Terlambat','Izin','Sakit','Alpha')", key: '', note: 'Status kehadiran yang dapat diubah admin' },
      { field: 'diubah_oleh_user_id', type: 'INT', key: 'FK', note: 'Admin terakhir yang mengubah absensi' },
      { field: 'updated_at', type: 'TIMESTAMP', key: '', note: 'Perubahan absensi terakhir' }
    ]
  },
  {
    name: 'pengajuan_izin',
    engine: 'InnoDB',
    description: 'Pengajuan izin/sakit mahasiswa beserta lampiran bukti',
    columns: [
      { field: 'id_izin', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'id_mahasiswa', type: 'INT', key: 'FK', note: 'Relasi ke mahasiswa(id_mahasiswa)' },
      { field: 'jenis', type: "ENUM('Izin','Sakit')", key: '', note: 'Kategori pengajuan' },
      { field: 'tgl_mulai', type: 'DATE', key: '', note: 'Tanggal mulai' },
      { field: 'tgl_selesai', type: 'DATE', key: '', note: 'Tanggal selesai' },
      { field: 'alasan', type: 'TEXT', key: '', note: 'Keterangan alasan' },
      { field: 'lampiran', type: 'VARCHAR(255)', key: '', note: 'Lokasi berkas bukti' },
      { field: 'status_validasi', type: "ENUM('Menunggu','Disetujui','Ditolak')", key: '', note: 'Status bersama mahasiswa dan admin' },
      { field: 'diajukan_pada', type: 'TIMESTAMP', key: '', note: 'Waktu pengajuan' },
      { field: 'diputuskan_oleh_user_id', type: 'INT', key: 'FK', note: 'Admin pemutus pengajuan' },
      { field: 'diputuskan_pada', type: 'TIMESTAMP', key: '', note: 'Waktu keputusan admin' }
    ]
  },
  {
    name: 'lokasi_kampus',
    engine: 'InnoDB',
    description: 'Titik GPS dan radius lokasi absensi kampus yang diatur admin',
    columns: [
      { field: 'id_lokasi', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'nama_lokasi', type: 'VARCHAR(100)', key: '', note: 'Nama lokasi kampus' },
      { field: 'latitude', type: 'DECIMAL(10,7)', key: '', note: 'Latitude titik kampus' },
      { field: 'longitude', type: 'DECIMAL(10,7)', key: '', note: 'Longitude titik kampus' },
      { field: 'radius_meter', type: 'INT UNSIGNED', key: '', note: 'Radius absensi dalam meter' },
      { field: 'aktif', type: 'BOOLEAN', key: '', note: 'Status lokasi' },
      { field: 'updated_at', type: 'TIMESTAMP', key: '', note: 'Perubahan lokasi terakhir' }
    ]
  },
  {
    name: 'face_biometric',
    engine: 'InnoDB',
    description: 'Descriptor biometrik wajah mahasiswa yang terverifikasi',
    columns: [
      { field: 'id_biometric', type: 'INT AUTO_INCREMENT', key: 'PK', note: 'Primary Key' },
      { field: 'id_mahasiswa', type: 'INT', key: 'FK', note: 'Relasi ke mahasiswa(id_mahasiswa)' },
      { field: 'face_descriptor', type: 'JSON NULL', key: '', note: 'Embedding wajah bila tersedia' },
      { field: 'face_photo', type: 'MEDIUMBLOB', key: '', note: 'Foto hasil scan untuk ditinjau admin' },
      { field: 'status_verifikasi', type: "ENUM('Terverifikasi','Menunggu','Ditolak')", key: '', note: 'Validasi admin' },
      { field: 'reviewed_by_user_id', type: 'INT', key: 'FK', note: 'Admin yang memberi keputusan' },
      { field: 'reviewed_at', type: 'TIMESTAMP', key: '', note: 'Waktu keputusan admin' },
      { field: 'updated_at', type: 'TIMESTAMP', key: '', note: 'Pembaruan terakhir' }
    ]
  }
];

export const INITIAL_MAHASISWA = [];

export const INITIAL_MATA_KULIAH = [
  // Semester 1
  { id: 101, kode: 'TI101', nama: 'Algoritma & Pemrograman Dasar', sks: 3, semester: 1, dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 102, kode: 'TI102', nama: 'Matematika Diskrit', sks: 3, semester: 1, dosen: 'Rina Kusuma, M.Si' },
  // Semester 2
  { id: 201, kode: 'TI201', nama: 'Struktur Data', sks: 3, semester: 2, dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 202, kode: 'TI202', nama: 'Arsitektur & Organisasi Komputer', sks: 3, semester: 2, dosen: 'Fajar Nugroho, M.T' },
  // Semester 3
  { id: 301, kode: 'TI301', nama: 'Rekayasa Perangkat Lunak', sks: 3, semester: 3, dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 302, kode: 'TI302', nama: 'Basis Data Lanjut', sks: 3, semester: 3, dosen: 'Siti Rahmawati, M.Kom' },
  { id: 303, kode: 'TI303', nama: 'Jaringan Komputer', sks: 3, semester: 3, dosen: 'Fajar Nugroho, M.T' },
  { id: 304, kode: 'TI304', nama: 'Pemrograman Web', sks: 3, semester: 3, dosen: 'Ahmad Fauzi, M.Kom' },
  // Semester 4 (4 Mata Kuliah)
  { id: 401, kode: 'TI401', nama: 'Sistem Operasi', sks: 3, semester: 4, dosen: 'Fajar Nugroho, M.T' },
  { id: 402, kode: 'TI402', nama: 'Pemrograman Berorientasi Objek', sks: 3, semester: 4, dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 403, kode: 'TI403', nama: 'Interaksi Manusia & Komputer', sks: 3, semester: 4, dosen: 'Nadia Putri, M.Kom' },
  { id: 404, kode: 'TI404', nama: 'Analisis & Desain Algoritma', sks: 3, semester: 4, dosen: 'Dr. Hendra Wijaya, M.Kom' },
  // Semester 5 (4 Mata Kuliah)
  { id: 501, kode: 'TI501', nama: 'Kecerdasan Buatan', sks: 3, semester: 5, dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 502, kode: 'TI502', nama: 'Pemrograman Mobile', sks: 3, semester: 5, dosen: 'Ahmad Fauzi, M.Kom' },
  { id: 503, kode: 'TI503', nama: 'Data Mining & Data Warehouse', sks: 3, semester: 5, dosen: 'Siti Rahmawati, M.Kom' },
  { id: 504, kode: 'TI504', nama: 'Manajemen Proyek Perangkat Lunak', sks: 3, semester: 5, dosen: 'Zakki Alawi, S.Kom., M.M' },
  // Semester 6 (4 Mata Kuliah)
  { id: 601, kode: 'TI601', nama: 'Keamanan Siber', sks: 3, semester: 6, dosen: 'Fajar Nugroho, M.T' },
  { id: 602, kode: 'TI602', nama: 'Komputasi Awan (Cloud Computing)', sks: 3, semester: 6, dosen: 'Ahmad Fauzi, M.Kom' },
  { id: 603, kode: 'TI603', nama: 'Machine Learning', sks: 3, semester: 6, dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 604, kode: 'TI604', nama: 'Internet of Things (IoT)', sks: 3, semester: 6, dosen: 'Bagus Prakoso, M.T' },
  // Semester 7 & 8
  { id: 701, kode: 'TI701', nama: 'Metodologi Penelitian Informatika', sks: 2, semester: 7, dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 801, kode: 'TI801', nama: 'Skripsi / Tugas Akhir', sks: 6, semester: 8, dosen: 'Tim Dosen Pembimbing TI' }
];

export const INITIAL_JADWAL = [
  // Kelas TI-3A, TI-3B, TI-3C
  { id: 1, kode: 'TI301', mk: 'Rekayasa Perangkat Lunak', kelas: 'TI-3A', hari: 'Senin', jam: '07:30-09:10', ruang: 'R.305', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 2, kode: 'TI302', mk: 'Basis Data Lanjut', kelas: 'TI-3A', hari: 'Selasa', jam: '09:30-11:10', ruang: 'Lab DB-1', dosen: 'Siti Rahmawati, M.Kom' },
  { id: 3, kode: 'TI303', mk: 'Jaringan Komputer', kelas: 'TI-3A', hari: 'Rabu', jam: '13:00-14:40', ruang: 'Lab Jar-2', dosen: 'Fajar Nugroho, M.T' },
  { id: 4, kode: 'TI304', mk: 'Pemrograman Web', kelas: 'TI-3A', hari: 'Kamis', jam: '08:00-09:40', ruang: 'Lab Web-1', dosen: 'Ahmad Fauzi, M.Kom' },
  { id: 5, kode: 'TI301', mk: 'Rekayasa Perangkat Lunak', kelas: 'TI-3B', hari: 'Senin', jam: '09:30-11:10', ruang: 'R.306', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 6, kode: 'TI301', mk: 'Rekayasa Perangkat Lunak', kelas: 'TI-3C', hari: 'Selasa', jam: '07:30-09:10', ruang: 'R.307', dosen: 'Zakki Alawi, S.Kom., M.M' },
  // Semester 4 (TI-4A, TI-4B, TI-4C)
  { id: 7, kode: 'TI401', mk: 'Sistem Operasi', kelas: 'TI-4A', hari: 'Senin', jam: '07:30-09:10', ruang: 'R.401', dosen: 'Fajar Nugroho, M.T' },
  { id: 8, kode: 'TI402', mk: 'Pemrograman Berorientasi Objek', kelas: 'TI-4A', hari: 'Selasa', jam: '09:30-11:10', ruang: 'Lab PBO-1', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 9, kode: 'TI403', mk: 'Interaksi Manusia & Komputer', kelas: 'TI-4A', hari: 'Rabu', jam: '10:00-11:40', ruang: 'R.402', dosen: 'Nadia Putri, M.Kom' },
  { id: 10, kode: 'TI404', mk: 'Analisis & Desain Algoritma', kelas: 'TI-4A', hari: 'Kamis', jam: '13:00-14:40', ruang: 'R.403', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 11, kode: 'TI401', mk: 'Sistem Operasi', kelas: 'TI-4B', hari: 'Senin', jam: '09:30-11:10', ruang: 'R.401', dosen: 'Fajar Nugroho, M.T' },
  { id: 12, kode: 'TI402', mk: 'Pemrograman Berorientasi Objek', kelas: 'TI-4C', hari: 'Rabu', jam: '07:30-09:10', ruang: 'Lab PBO-2', dosen: 'Zakki Alawi, S.Kom., M.M' },
  // Semester 5 (TI-5A, TI-5B, TI-5C)
  { id: 13, kode: 'TI501', mk: 'Kecerdasan Buatan', kelas: 'TI-5A', hari: 'Senin', jam: '08:00-09:40', ruang: 'Lab AI-1', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 14, kode: 'TI502', mk: 'Pemrograman Mobile', kelas: 'TI-5A', hari: 'Selasa', jam: '10:00-11:40', ruang: 'Lab Mob-1', dosen: 'Ahmad Fauzi, M.Kom' },
  { id: 15, kode: 'TI503', mk: 'Data Mining & Data Warehouse', kelas: 'TI-5A', hari: 'Rabu', jam: '13:00-14:40', ruang: 'Lab DB-2', dosen: 'Siti Rahmawati, M.Kom' },
  { id: 16, kode: 'TI504', mk: 'Manajemen Proyek Perangkat Lunak', kelas: 'TI-5A', hari: 'Kamis', jam: '09:30-11:10', ruang: 'R.501', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 17, kode: 'TI501', mk: 'Kecerdasan Buatan', kelas: 'TI-5B', hari: 'Selasa', jam: '08:00-09:40', ruang: 'Lab AI-1', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 18, kode: 'TI502', mk: 'Pemrograman Mobile', kelas: 'TI-5C', hari: 'Kamis', jam: '13:00-14:40', ruang: 'Lab Mob-2', dosen: 'Ahmad Fauzi, M.Kom' },
  // Semester 6 (TI-6A, TI-6B, TI-6C)
  { id: 19, kode: 'TI601', mk: 'Keamanan Siber', kelas: 'TI-6A', hari: 'Senin', jam: '10:00-11:40', ruang: 'Lab Sec-1', dosen: 'Fajar Nugroho, M.T' },
  { id: 20, kode: 'TI602', mk: 'Komputasi Awan (Cloud Computing)', kelas: 'TI-6A', hari: 'Selasa', jam: '13:00-14:40', ruang: 'Lab Cloud', dosen: 'Ahmad Fauzi, M.Kom' },
  { id: 21, kode: 'TI603', mk: 'Machine Learning', kelas: 'TI-6A', hari: 'Rabu', jam: '08:00-09:40', ruang: 'Lab AI-2', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 22, kode: 'TI604', mk: 'Internet of Things (IoT)', kelas: 'TI-6A', hari: 'Jumat', jam: '08:30-10:10', ruang: 'Lab IoT', dosen: 'Bagus Prakoso, M.T' },
  { id: 23, kode: 'TI601', mk: 'Keamanan Siber', kelas: 'TI-6B', hari: 'Rabu', jam: '10:00-11:40', ruang: 'Lab Sec-1', dosen: 'Fajar Nugroho, M.T' },
  { id: 24, kode: 'TI603', mk: 'Machine Learning', kelas: 'TI-6C', hari: 'Kamis', jam: '08:00-09:40', ruang: 'Lab AI-2', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  // Jadwal dasar agar seluruh kelas semester 1, 2, 7, dan 8 memiliki sesi absensi.
  { id: 25, kode: 'TI101', mk: 'Algoritma & Pemrograman Dasar', kelas: 'TI-1A', hari: 'Senin', jam: '07:30-09:10', ruang: 'R.101', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 26, kode: 'TI101', mk: 'Algoritma & Pemrograman Dasar', kelas: 'TI-1B', hari: 'Selasa', jam: '07:30-09:10', ruang: 'R.101', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 27, kode: 'TI101', mk: 'Algoritma & Pemrograman Dasar', kelas: 'TI-1C', hari: 'Rabu', jam: '07:30-09:10', ruang: 'R.101', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 28, kode: 'TI201', mk: 'Struktur Data', kelas: 'TI-2A', hari: 'Senin', jam: '09:30-11:10', ruang: 'R.201', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 29, kode: 'TI201', mk: 'Struktur Data', kelas: 'TI-2B', hari: 'Selasa', jam: '09:30-11:10', ruang: 'R.201', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 30, kode: 'TI201', mk: 'Struktur Data', kelas: 'TI-2C', hari: 'Rabu', jam: '09:30-11:10', ruang: 'R.201', dosen: 'Zakki Alawi, S.Kom., M.M' },
  { id: 31, kode: 'TI701', mk: 'Metodologi Penelitian Informatika', kelas: 'TI-7A', hari: 'Senin', jam: '13:00-14:40', ruang: 'R.701', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 32, kode: 'TI701', mk: 'Metodologi Penelitian Informatika', kelas: 'TI-7B', hari: 'Selasa', jam: '13:00-14:40', ruang: 'R.701', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 33, kode: 'TI701', mk: 'Metodologi Penelitian Informatika', kelas: 'TI-7C', hari: 'Rabu', jam: '13:00-14:40', ruang: 'R.701', dosen: 'Dr. Hendra Wijaya, M.Kom' },
  { id: 34, kode: 'TI801', mk: 'Skripsi / Tugas Akhir', kelas: 'TI-8A', hari: 'Senin', jam: '15:00-16:40', ruang: 'R.801', dosen: 'Tim Dosen Pembimbing TI' },
  { id: 35, kode: 'TI801', mk: 'Skripsi / Tugas Akhir', kelas: 'TI-8B', hari: 'Selasa', jam: '15:00-16:40', ruang: 'R.801', dosen: 'Tim Dosen Pembimbing TI' },
  { id: 36, kode: 'TI801', mk: 'Skripsi / Tugas Akhir', kelas: 'TI-8C', hari: 'Rabu', jam: '15:00-16:40', ruang: 'R.801', dosen: 'Tim Dosen Pembimbing TI' }
];

export const INITIAL_LOKASI = [
  {
    id: 1,
    nama: 'Gedung Utama Kampus Teknik Informatika',
    lat: -7.163124,
    lng: 111.881421,
    radius: 100
  }
];

export const INITIAL_ABSENSI = [];

export const INITIAL_RIWAYAT_MAHASISWA = [];

export const INITIAL_PENGAJUAN_IZIN = [];

export const INITIAL_IZIN_MAHASISWA = [];

export const HARI_INDONESIA = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];
