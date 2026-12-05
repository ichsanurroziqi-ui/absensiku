import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  ClipboardCheck,
  FileCheck,
  ScanFace,
  LogOut,
  User,
  Calendar,
  UserCheck,
  FileText,
  Menu,
  X
} from 'lucide-react';
import {
  INITIAL_MAHASISWA,
  INITIAL_MATA_KULIAH,
  INITIAL_JADWAL,
  INITIAL_LOKASI,
  INITIAL_ABSENSI,
  INITIAL_PENGAJUAN_IZIN
} from './data/initialData';
import { getWibDateParts } from './utils/helpers';
import { apiRequest } from './utils/api';
import AbsensiKuLogo from './components/AbsensiKuLogo';
import AuthPortalView from './pages/AuthPortalView';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminDataMahasiswa from './pages/admin/AdminDataMahasiswa';
import AdminMataKuliahSemester from './pages/admin/AdminMataKuliahSemester';
import AdminDataAbsensiLaporan from './pages/admin/AdminDataAbsensiLaporan';
import AdminValidasiIzin from './pages/admin/AdminValidasiIzin';
import AdminVerifikasiWajah from './pages/admin/AdminVerifikasiWajah';
import MahasiswaDashboard from './pages/mahasiswa/MahasiswaDashboard';
import MahasiswaAbsensi from './pages/mahasiswa/MahasiswaAbsensi';
import MahasiswaRiwayatAbsensi from './pages/mahasiswa/MahasiswaRiwayatAbsensi';
import MahasiswaPengajuanIzin from './pages/mahasiswa/MahasiswaPengajuanIzin';
import MahasiswaJadwalKuliah from './pages/mahasiswa/MahasiswaJadwalKuliah';
import MahasiswaVerifikasiWajah from './pages/mahasiswa/MahasiswaVerifikasiWajah';

/* ============================================================================
 * ROOT APPLICATION COMPONENT
 * ============================================================================ */
export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activePage, setActivePage] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wibTime, setWibTime] = useState(() => getWibDateParts(new Date()));
  const [toast, setToast] = useState(null);

  const [mahasiswaList, setMahasiswaList] = useState(INITIAL_MAHASISWA);
  const [registrationRequests, setRegistrationRequests] = useState([]);
  const [mataKuliahList, setMataKuliahList] = useState(INITIAL_MATA_KULIAH);
  const [jadwalList, setJadwalList] = useState(INITIAL_JADWAL);
  const [lokasiList, setLokasiList] = useState(INITIAL_LOKASI);
  const [absensiList, setAbsensiList] = useState(INITIAL_ABSENSI);
  const [pengajuanIzinList, setPengajuanIzinList] = useState(INITIAL_PENGAJUAN_IZIN);
  const [ambangWajah, setAmbangWajah] = useState(80);

  useEffect(() => {
    const timer = setInterval(() => {
      setWibTime(getWibDateParts(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activePage]);

  useEffect(() => {
    if (!currentUser?.apiToken) return undefined;
    let active = true;
    const syncDatabase = async (notifyError = false) => {
      try {
        const data = await apiRequest('/sync', { token: currentUser.apiToken });
        if (!active) return;
        setMahasiswaList((prev) => (data.students || []).map((student) => ({
          ...student,
          facePhoto: prev.find((item) => item.nim === student.nim)?.facePhoto || ''
        })));
        setMataKuliahList(data.courses || []);
        setJadwalList(data.schedules || []);
        setLokasiList(data.locations || []);
        setAbsensiList(data.attendance || []);
        setPengajuanIzinList(data.leaves || []);
      } catch (error) {
        if (active && notifyError) showNotification(error.message || 'Sinkronisasi database gagal.', 'error');
      }
    };
    syncDatabase(true);
    const timer = setInterval(() => syncDatabase(), 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [currentUser?.apiToken]);

  const showNotification = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const submitRegistrationRequest = async (request) => {
    const result = await apiRequest('/registration-requests', { method: 'POST', body: request });
    setRegistrationRequests((prev) => [result, ...prev]);
    return result;
  };

  const handleLogin = (userPayload) => {
    if (!userPayload || !['admin', 'mahasiswa'].includes(userPayload.role)) return;
    if (userPayload.role === 'mahasiswa') {
      setMahasiswaList((prev) => {
        if (prev.some((student) => student.nim === userPayload.nim)) {
          return prev.map((student) => student.nim === userPayload.nim
            ? { ...student, faceRegistered: userPayload.faceRegistered ?? student.faceRegistered,
                hasFaceDescriptor: userPayload.hasFaceDescriptor ?? student.hasFaceDescriptor,
                biometricId: userPayload.biometricId ?? student.biometricId,
                facePhoto: userPayload.facePhoto || student.facePhoto,
                wajah: userPayload.wajah || student.wajah }
            : student);
        }
        return [{
          id: userPayload.id || Date.now(),
          nim: userPayload.nim,
          nama: userPayload.name,
          email: userPayload.email,
          jk: userPayload.jk || 'Laki-laki',
          prodi: userPayload.prodi || 'Teknik Informatika',
          kelas: userPayload.kelas,
          semester: userPayload.semester,
          faceRegistered: Boolean(userPayload.faceRegistered),
          hasFaceDescriptor: Boolean(userPayload.hasFaceDescriptor),
          biometricId: userPayload.biometricId || null,
          facePhoto: userPayload.facePhoto || '',
          wajah: userPayload.wajah || 'Menunggu',
          status: 'Aktif'
        }, ...prev];
      });
    }
    setCurrentUser(userPayload);
    setActivePage(userPayload.role === 'admin' ? 'dashboard' : 'absensi');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActivePage('dashboard');
  };

  if (!currentUser) {
    return (
      <>
        <AuthPortalView
          onLogin={handleLogin}
          mahasiswaList={mahasiswaList}
          registrationRequests={registrationRequests}
          onRequestRegistration={submitRegistrationRequest}
          toast={toast}
          showNotification={showNotification}
        />
      </>
    );
  }

  const riwayatMahasiswa = absensiList
    .filter((row) => row.nim === currentUser.nim)
    .map((row) => ({
      id: row.id,
      tgl: row.tgl,
      tanggalFull: row.tanggalFull,
      isoDate: row.isoDate,
      mk: row.mk,
      masuk: row.masuk,
      pulang: row.pulang,
      status: row.status
    }));
  const izinMahasiswa = pengajuanIzinList
    .filter((row) => row.nim === currentUser.nim)
    .map((row) => ({
      ...row,
      tglMulai: row.tglMulai || row.rentang,
      tglSelesai: row.tglSelesai || row.rentang
    }));

  const adminMenus = [
    { id: 'dashboard', label: 'Dashboard', compactLabel: 'Dashboard', icon: LayoutDashboard },
    { id: 'mahasiswa', label: 'Data Mahasiswa', compactLabel: 'Mahasiswa', icon: Users },
    { id: 'data_absensi', label: 'Data Absensi', compactLabel: 'Absensi', icon: ClipboardCheck },
    { id: 'mata_kuliah', label: 'Mata Kuliah & Jadwal', compactLabel: 'Jadwal', icon: BookOpen },
    { id: 'validasi_izin', label: 'Validasi Izin', compactLabel: 'Izin', icon: FileCheck },
    { id: 'verifikasi_wajah', label: 'Verifikasi Wajah', compactLabel: 'Wajah', icon: ScanFace }
  ];

  const mahasiswaMenus = [
    { id: 'dashboard', label: 'Dashboard', compactLabel: 'Dashboard', icon: LayoutDashboard },
    { id: 'absensi', label: 'Absensi', compactLabel: 'Absen', icon: UserCheck },
    { id: 'riwayat', label: 'Riwayat Absensi', compactLabel: 'Riwayat', icon: ClipboardCheck },
    { id: 'izin', label: 'Pengajuan Izin', compactLabel: 'Izin', icon: FileText },
    { id: 'jadwal', label: 'Jadwal Kuliah', compactLabel: 'Jadwal', icon: Calendar },
    { id: 'wajah', label: 'Biometrik Wajah', compactLabel: 'Wajah', icon: ScanFace }
  ];

  const menus = currentUser.role === 'admin' ? adminMenus : mahasiswaMenus;

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex flex-col lg:flex-row text-slate-800">
      {/* Toast Notifikasi */}
      {toast && (
        <div
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-50 w-auto sm:max-w-sm px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-600'
              : toast.type === 'info'
              ? 'bg-slate-800'
              : 'bg-emerald-600'
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sidebar Kiri */}
      <aside className="w-full lg:w-60 lg:sticky lg:top-0 lg:h-screen bg-[#1E2B3E] text-white flex flex-col justify-between shrink-0">
        <div>
          <div className="px-4 sm:px-5 py-3 sm:py-5 flex items-center gap-3 border-b border-white/10">
            <AbsensiKuLogo size="md" variant="sidebar" />
            <span className="text-lg font-extrabold tracking-tight">AbsensiKu</span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-controls="app-navigation"
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-white/70 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          <nav
            id="app-navigation"
            className={`${mobileMenuOpen ? 'grid' : 'hidden'} max-w-full min-w-0 grid-cols-2 sm:grid-cols-3 gap-1 p-2 sm:p-3 lg:flex lg:flex-col lg:overflow-visible`}
          >
            {menus.map((item) => {
              const IconComp = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setActivePage(item.id); setMobileMenuOpen(false); }}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-11 lg:w-full shrink-0 flex items-center justify-start gap-2 lg:gap-3 px-3 lg:px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-[#2E7CF6] text-white shadow-2xs'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <IconComp className="w-[18px] h-[18px] shrink-0" />
                  <span className="inline lg:hidden whitespace-nowrap">{item.compactLabel}</span>
                  <span className="hidden lg:inline whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => { setMobileMenuOpen(false); handleLogout(); }}
              title="Logout"
              aria-label="Logout"
              className="w-full min-h-11 lg:w-full shrink-0 flex items-center justify-start gap-2 lg:gap-3 px-3 lg:px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 transition cursor-pointer lg:mt-2"
            >
              <LogOut className="w-[18px] h-[18px] shrink-0" />
              <span className="inline lg:hidden whitespace-nowrap">Keluar</span>
              <span className="hidden lg:inline whitespace-nowrap">Logout</span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-white/10 text-[11px] text-slate-400">
          Teknik Informatika &bull; WIB
        </div>
      </aside>

      {/* Konten Utama Kanan */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header Atas */}
        <header className="bg-white border-b border-slate-200/80 px-3 sm:px-5 lg:px-8 py-3 flex items-center justify-between gap-3 min-w-0">
          <div className="text-xs font-medium text-slate-500 hidden sm:block">
            {wibTime.fullDateLabel} &bull; <span className="font-mono font-semibold text-slate-700">{wibTime.timeFull} WIB</span>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-2.5 text-slate-700">
              <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-slate-600" />
              </div>
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="max-w-[58vw] sm:max-w-none truncate text-sm font-semibold text-slate-800">{currentUser.name}</span>
                {currentUser.role === 'mahasiswa' && currentUser.nim && (
                  <span className="text-[11px] font-medium text-slate-500 mt-0.5">
                    NIM {currentUser.nim}
                  </span>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Area Halaman Dinamis */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-8 overflow-x-hidden overflow-y-auto">
          {currentUser.role === 'admin' ? (
            <>
              {activePage === 'dashboard' && (
                <AdminDashboard
                  absensiList={absensiList}
                  mahasiswaList={mahasiswaList}
                  pengajuanIzinList={pengajuanIzinList}
                  registrationRequests={registrationRequests}
                  setRegistrationRequests={setRegistrationRequests}
                  setMahasiswaList={setMahasiswaList}
                  adminToken={currentUser.apiToken}
                  wibTime={wibTime}
                  setActivePage={setActivePage}
                  showNotification={showNotification}
                />
              )}
              {activePage === 'mahasiswa' && (
                <AdminDataMahasiswa
                  mahasiswaList={mahasiswaList}
                  setMahasiswaList={setMahasiswaList}
                  setAbsensiList={setAbsensiList}
                  setPengajuanIzinList={setPengajuanIzinList}
                  showNotification={showNotification}
                  adminToken={currentUser.apiToken}
                />
              )}
              {activePage === 'mata_kuliah' && (
                <AdminMataKuliahSemester
                  mataKuliahList={mataKuliahList}
                  setMataKuliahList={setMataKuliahList}
                  jadwalList={jadwalList}
                  setJadwalList={setJadwalList}
                  setAbsensiList={setAbsensiList}
                  lokasiList={lokasiList}
                  setLokasiList={setLokasiList}
                  showNotification={showNotification}
                  adminToken={currentUser.apiToken}
                />
              )}
              {activePage === 'data_absensi' && (
                <AdminDataAbsensiLaporan
                  absensiList={absensiList}
                  setAbsensiList={setAbsensiList}
                  mahasiswaList={mahasiswaList}
                  jadwalList={jadwalList}
                  wibTime={wibTime}
                  showNotification={showNotification}
                  adminToken={currentUser.apiToken}
                />
              )}
              {activePage === 'validasi_izin' && (
                <AdminValidasiIzin
                  pengajuanIzinList={pengajuanIzinList}
                  setPengajuanIzinList={setPengajuanIzinList}
                  showNotification={showNotification}
                  adminToken={currentUser.apiToken}
                />
              )}
              {activePage === 'verifikasi_wajah' && (
                <AdminVerifikasiWajah
                  mahasiswaList={mahasiswaList}
                  setMahasiswaList={setMahasiswaList}
                  ambangWajah={ambangWajah}
                  setAmbangWajah={setAmbangWajah}
                  showNotification={showNotification}
                  adminToken={currentUser.apiToken}
                />
              )}
            </>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <MahasiswaDashboard
                  currentUser={currentUser}
                  wibTime={wibTime}
                  jadwalList={jadwalList}
                  riwayatMahasiswa={riwayatMahasiswa}
                  izinMahasiswa={izinMahasiswa}
                  setActivePage={setActivePage}
                />
              )}
              {activePage === 'absensi' && (
                <MahasiswaAbsensi
                  currentUser={currentUser}
                  wibTime={wibTime}
                  jadwalList={jadwalList}
                  lokasiList={lokasiList}
                  mahasiswaList={mahasiswaList}
                  setMahasiswaList={setMahasiswaList}
                  setAbsensiList={setAbsensiList}
                  absensiList={absensiList}
                  ambangWajah={ambangWajah}
                  setActivePage={setActivePage}
                  showNotification={showNotification}
                />
              )}
              {activePage === 'riwayat' && (
                <MahasiswaRiwayatAbsensi
                  riwayatMahasiswa={riwayatMahasiswa}
                  showNotification={showNotification}
                />
              )}
              {activePage === 'izin' && (
                <MahasiswaPengajuanIzin
                  currentUser={currentUser}
                  izinMahasiswa={izinMahasiswa}
                  setPengajuanIzinList={setPengajuanIzinList}
                  showNotification={showNotification}
                />
              )}
              {activePage === 'jadwal' && (
                <MahasiswaJadwalKuliah
                  currentUser={currentUser}
                  jadwalList={jadwalList}
                  mataKuliahList={mataKuliahList}
                />
              )}
              {activePage === 'wajah' && (
                <MahasiswaVerifikasiWajah
                  currentUser={currentUser}
                  mahasiswaList={mahasiswaList}
                  setMahasiswaList={setMahasiswaList}
                  showNotification={showNotification}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
