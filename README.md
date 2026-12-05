# AbsensiKu - Sistem Manajemen Absensi (Struktur Modular)

## Struktur Folder `src/`
- `src/data/initialData.js` : Konstanta skema MySQL & data awal mahasiswa, mata kuliah, jadwal, dan absensi.
- `src/utils/helpers.js` : Fungsi waktu lokal WIB (`getWibDateParts`) & kalkulasi radius GPS (`hitungJarakHaversine`).
- `src/components/` : Komponen UI bersama (`AbsensiKuLogo.jsx`, `StatusPill.jsx`).
- `src/pages/AuthPortalView.jsx` : Halaman Login & Registrasi Mahasiswa.
- `src/pages/admin/` : Halaman-halaman Portal Admin (`AdminDashboard.jsx`, `AdminDataMahasiswa.jsx`, `AdminMataKuliahSemester.jsx`, `AdminDataAbsensiLaporan.jsx`, `AdminValidasiIzin.jsx`, `AdminVerifikasiWajah.jsx`).
- `src/pages/mahasiswa/` : Halaman-halaman Portal Mahasiswa (`MahasiswaDashboard.jsx`, `MahasiswaAbsensi.jsx`, `MahasiswaRiwayatAbsensi.jsx`, `MahasiswaPengajuanIzin.jsx`, `MahasiswaJadwalKuliah.jsx`, `MahasiswaVerifikasiWajah.jsx`).
- `src/App.jsx` : Komponen utama yang menghubungkan state global, sidebar navigasi, dan routing halaman.

## Menyiapkan Database dan Backend

1. Jalankan `database/absensiku.sql` pada MySQL untuk membuat database dan tabel.
   Jika database lama sudah ada, jalankan `database/migration_absensiku_v2.sql` satu kali. Untuk menyimpan scan wajah dan keputusan admin, lanjutkan dengan `database/migration_absensiku_v3.sql` satu kali.
2. Salin `.env.example` menjadi `.env`, lalu isi pengaturan koneksi MySQL. Ganti `ADMIN_PASSWORD` dan `API_TOKEN_SECRET`; rahasia token harus berupa nilai acak minimal 32 karakter.
3. Pasang dependensi dan jalankan backend:
   ```bash
   npm install
   npm run server
   ```
4. Buka terminal kedua dan jalankan aplikasi web:
   ```bash
   npm run dev
   ```
5. Buka `http://localhost:5173/`.

Backend berjalan pada `http://localhost:3001`. Permintaan akun disimpan ke tabel `permintaan_akun_mahasiswa`, password di-hash dengan bcrypt, dan akun mahasiswa dibuat dalam satu transaksi saat admin menyetujui permintaan. Login admin memakai `ADMIN_EMAIL` dan `ADMIN_PASSWORD` dari `.env`.

Data mahasiswa, mata kuliah, jadwal, lokasi kampus, absensi, pengajuan izin, dan status wajah dibaca dari MySQL. Perubahan yang dilakukan dari web disimpan lewat API; perubahan langsung di MySQL dimuat kembali ke aplikasi secara berkala selama sesi aktif. Jika database belum memiliki mata kuliah atau jadwal, backend mengisi data kurikulum awal satu kali.
