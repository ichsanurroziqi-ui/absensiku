import React, { useState } from 'react';
import { User, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import AbsensiKuLogo from '../components/AbsensiKuLogo';
import { apiRequest } from '../utils/api';

/* ============================================================================
 * HALAMAN LOGIN AKUN MAHASISWA & ADMIN
 * ============================================================================ */
export default function AuthPortalView({
  onLogin,
  mahasiswaList,
  registrationRequests,
  onRequestRegistration,
  toast,
  showNotification
}) {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [regForm, setRegForm] = useState({
    nama: '',
    nim: '',
    email: '',
    jk: 'Laki-laki',
    semester: 4,
    kelas: 'TI-4A',
    password: ''
  });

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId) {
      showNotification('Masukkan Email atau Username terlebih dahulu', 'error');
      return;
    }
    if (!password) {
      showNotification('Password wajib diisi', 'error');
      return;
    }

    try {
      const result = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email: cleanId, password }
      });
      onLogin({ ...result.user, apiToken: result.token });
      return;
    } catch (apiError) {
      showNotification(apiError.message || 'Login gagal. Periksa email dan password Anda.', 'error');
      return;
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const nama = regForm.nama.trim();
    const nim = regForm.nim.trim();
    const email = regForm.email.trim().toLowerCase();

    if (!nama || !nim || !email || !regForm.password) {
      showNotification('Nama, NIM/Username, email, dan password wajib diisi', 'error');
      return;
    }
    if (nim.length > 20 || !/^[\p{L}\p{N}._-]+$/u.test(nim)) {
      showNotification('NIM/Username maksimal 20 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung', 'error');
      return;
    }
    if (nama.length < 2 || nama.length > 100) {
      showNotification('Nama harus terdiri dari 2 sampai 100 karakter', 'error');
      return;
    }
    if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showNotification('Format email tidak valid', 'error');
      return;
    }
    if (regForm.password.length < 6) {
      showNotification('Password harus terdiri dari minimal 6 karakter', 'error');
      return;
    }
    if (new TextEncoder().encode(regForm.password).length > 72) {
      showNotification('Password maksimal 72 byte', 'error');
      return;
    }
    if (!['Laki-laki', 'Perempuan'].includes(regForm.jk)) {
      showNotification('Pilih jenis kelamin yang valid', 'error');
      return;
    }
    if (!Number.isInteger(Number(regForm.semester)) || Number(regForm.semester) < 1 || Number(regForm.semester) > 8) {
      showNotification('Semester harus berada di antara 1 sampai 8', 'error');
      return;
    }
    if (!new RegExp(`^TI-${Number(regForm.semester)}[ABC]$`).test(regForm.kelas)) {
      showNotification('Pilih kelas yang sesuai dengan semester', 'error');
      return;
    }
    if (mahasiswaList.some((m) => m.nim?.toLowerCase() === nim.toLowerCase())) {
      showNotification('NIM/Username sudah terdaftar', 'error');
      return;
    }
    if (mahasiswaList.some((m) => m.email?.toLowerCase() === email)) {
      showNotification('Email sudah terdaftar', 'error');
      return;
    }
    if (registrationRequests.some((request) =>
      request.status === 'Menunggu' &&
      (request.nim?.toLowerCase() === nim.toLowerCase() || request.email?.toLowerCase() === email)
    )) {
      showNotification('Permintaan dengan NIM atau email ini masih menunggu persetujuan admin', 'error');
      return;
    }

    try {
      await onRequestRegistration({
        nim,
        nama,
        email,
        password: regForm.password,
        jk: regForm.jk,
        semester: Number(regForm.semester),
        kelas: regForm.kelas
      });
      showNotification('Permintaan akun tersimpan. Silakan tunggu persetujuan admin.');
      setRegForm({ nama: '', nim: '', email: '', jk: 'Laki-laki', semester: 4, kelas: 'TI-4A', password: '' });
      setAuthMode('login');
    } catch (error) {
      showNotification(error.message || 'Permintaan akun gagal dikirim', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-[#F3F6FA] rounded-3xl grid grid-cols-1 md:grid-cols-12 items-center gap-8 p-4 sm:p-8">
        {/* Sisi Kiri: Logo Kalender Biru + Ilustrasi Siluet Laptop */}
        <div className="md:col-span-6 flex flex-col items-center text-center px-2">
          <AbsensiKuLogo size="lg" variant="login" />
          <h1 className="text-3xl font-extrabold text-[#1E293B] tracking-tight mt-3">AbsensiKu</h1>
          <p className="text-sm font-medium text-slate-600 mt-1">Sistem Manajemen Absensi</p>
          <p className="text-xs sm:text-sm text-slate-500 mt-4 leading-relaxed max-w-xs">
            Kelola kehadiran dengan mudah, cepat dan efisien.
          </p>

          {/* Ilustrasi Siluet Orang Menggunakan Laptop */}
          <svg viewBox="0 0 320 185" className="w-64 sm:w-72 h-auto mt-5" fill="none">
            <path
              d="M72 156C58 134 74 96 105 90C128 85 144 62 172 64C202 66 212 96 238 104C264 112 274 140 256 156H72Z"
              fill="#E5ECF6"
            />
            <path
              d="M44 156C35 136 37 112 49 102C60 114 62 136 55 156H44Z"
              fill="#CBD7EA"
            />
            <path
              d="M57 156C54 142 60 124 70 118C74 128 72 144 66 156H57Z"
              fill="#DCE5F2"
            />
            <path
              d="M84 156C85 130 100 112 124 112C146 112 159 128 162 156H84Z"
              fill="#B9CCE6"
            />
            <rect x="114" y="96" width="14" height="20" rx="7" fill="#DCE5F2" />
            <path
              d="M107 79C107 66 116 58 128 58C140 58 147 67 146 81C145 93 137 101 126 101C115 101 107 92 107 79Z"
              fill="#E4ECF7"
            />
            <path
              d="M106 81C104 67 112 55 127 55C141 55 149 63 148 73C142 69 134 69 125 71C118 73 114 79 113 87C109 86 107 84 106 81Z"
              fill="#3A4E6C"
            />
            <path
              d="M95 132C98 144 112 149 135 148L135 154H94C88 154 85 145 95 132Z"
              fill="#9BB4D8"
            />
            <polygon points="145,114 218,114 206,154 134,154" fill="#3B4E6B" />
            <circle cx="177" cy="134" r="3.5" fill="#DCE5F2" />
            <rect x="122" y="152" width="90" height="4" rx="2" fill="#2A3950" />
            <path d="M236 138H254L251 156H239L236 138Z" fill="#7D97BD" />
            <path d="M245 138C243 128 235 122 227 123C229 131 236 137 245 138Z" fill="#5D79A3" />
            <path d="M245 138C247 126 256 120 264 122C261 130 254 136 245 138Z" fill="#46628C" />
            <path d="M245 138V116" stroke="#46628C" strokeWidth="2" strokeLinecap="round" />
            <line x1="34" y1="156" x2="286" y2="156" stroke="#2D3E57" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>

        {/* Sisi Kanan: Kartu Form Login / Registrasi */}
        <div className="md:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8">
          {toast && (
            <div
              role={toast.type === 'error' ? 'alert' : 'status'}
              className={`mb-4 rounded-xl border px-3.5 py-3 text-xs font-medium ${
                toast.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : toast.type === 'info'
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {toast.message}
            </div>
          )}
          {authMode === 'login' ? (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#1E293B]">Masuk ke Akun Anda</h2>
                <p className="text-xs text-slate-500 mt-1">Silakan login untuk melanjutkan.</p>
              </div>

              <div>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Email / Username"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7CF6]"
                  />
                </div>
              </div>

              <div>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7CF6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-sm font-semibold shadow-2xs transition cursor-pointer"
              >
                Login
              </button>

              <p className="text-center text-xs text-slate-500 pt-1">
                Belum punya akun?{' '}
                <a
                  href="#permintaan-akun"
                  onClick={(event) => {
                    event.preventDefault();
                    setAuthMode('register');
                  }}
                  className="text-[#2E7CF6] font-semibold hover:underline"
                >
                  Hubungi admin
                </a>{' '}
                untuk mengirim permintaan akun.
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3">
              <div>
                <h2 id="permintaan-akun" className="text-lg font-bold text-[#1E293B]">Permintaan Akun Mahasiswa</h2>
                <p className="text-xs text-slate-500 mt-0.5">Admin akan memeriksa dan menyetujui permintaan akun Anda.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={regForm.nama}
                    onChange={(e) => setRegForm({ ...regForm, nama: e.target.value })}
                    placeholder="Masukkan nama lengkap"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#2E7CF6]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">NIM / Username *</label>
                  <input
                    type="text"
                    required
                    value={regForm.nim}
                    onChange={(e) => setRegForm({ ...regForm, nim: e.target.value })}
                    placeholder="Masukkan NIM"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#2E7CF6]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Kampus *</label>
                  <input
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    placeholder="nama@email.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#2E7CF6]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Program Studi</label>
                  <input
                    type="text"
                    disabled
                    value="Teknik Informatika (TI)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-600 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Jenis Kelamin</label>
                  <select
                    value={regForm.jk}
                    onChange={(e) => setRegForm({ ...regForm, jk: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#2E7CF6]"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester (1 - 8)</label>
                  <select
                    value={regForm.semester}
                    onChange={(e) => {
                      const smt = Number(e.target.value);
                      const huruf = regForm.kelas.slice(-1) || 'A';
                      setRegForm({ ...regForm, semester: smt, kelas: `TI-${smt}${huruf}` });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#2E7CF6]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kelas (A, B, C)</label>
                  <select
                    value={regForm.kelas}
                    onChange={(e) => setRegForm({ ...regForm, kelas: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#2E7CF6]"
                  >
                    {['A', 'B', 'C'].map((huruf) => (
                      <option key={huruf} value={`TI-${regForm.semester}${huruf}`}>
                        TI-{regForm.semester}{huruf} (Kelas {huruf})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#2E7CF6]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-xs font-semibold shadow-2xs transition cursor-pointer mt-1"
              >
                Kirim Permintaan ke Admin
              </button>

              <p className="text-center text-xs text-slate-500">
                Ingin kembali?{' '}
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className="text-[#2E7CF6] font-semibold hover:underline cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
