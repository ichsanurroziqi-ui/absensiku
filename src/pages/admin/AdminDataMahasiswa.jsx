import React, { useState } from 'react';
import { Search, Plus, Trash2, X } from 'lucide-react';
import StatusPill from '../../components/StatusPill';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * DATA MAHASISWA (ADMIN)
 * ============================================================================ */
export default function AdminDataMahasiswa({
  mahasiswaList,
  setMahasiswaList,
  setAbsensiList,
  setPengajuanIzinList,
  showNotification,
  adminToken
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSemester, setFilterSemester] = useState('Semua');
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMhs, setNewMhs] = useState({
    nim: '',
    nama: '',
    email: '',
    password: '',
    jk: 'Laki-laki',
    semester: 4,
    kelas: 'TI-4A'
  });

  const filtered = mahasiswaList.filter((m) => {
    const matchText =
      m.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.nim.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.kelas.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSmt = filterSemester === 'Semua' || String(m.semester) === filterSemester;
    const matchKls = filterKelas === 'Semua' || m.kelas.endsWith(filterKelas);
    return matchText && matchSmt && matchKls;
  });

  const [saving, setSaving] = useState(false);
  const handleAddMahasiswa = async (e) => {
    e.preventDefault();
    const nim = newMhs.nim.trim();
    const nama = newMhs.nama.trim();
    const email = newMhs.email.trim().toLowerCase();
    if (!nim || !nama || !email || !newMhs.password) {
      showNotification('NIM, nama, email, dan password wajib diisi', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showNotification('Format email tidak valid', 'error');
      return;
    }
    if (newMhs.password.length < 6) {
      showNotification('Password minimal 6 karakter', 'error');
      return;
    }
    if (mahasiswaList.some((m) => m.nim.toLowerCase() === nim.toLowerCase())) {
      showNotification('NIM sudah digunakan mahasiswa lain', 'error');
      return;
    }
    if (mahasiswaList.some((m) => m.email?.toLowerCase() === email)) {
      showNotification('Email sudah digunakan mahasiswa lain', 'error');
      return;
    }
    setSaving(true);
    try {
      const { student } = await apiRequest('/admin/students', {
        method: 'POST', token: adminToken,
        body: { ...newMhs, nim, nama, email, semester: Number(newMhs.semester) }
      });
      setMahasiswaList((prev) => [student, ...prev.filter((item) => item.id !== student.id)]);
      setNewMhs({ nim: '', nama: '', email: '', password: '', jk: 'Laki-laki', semester: 4, kelas: 'TI-4A' });
      setShowAddModal(false);
      showNotification('Data mahasiswa berhasil disimpan ke database');
    } catch (error) {
      showNotification(error.message || 'Data mahasiswa gagal disimpan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, nama) => {
    const student = mahasiswaList.find((item) => item.id === id);
    try {
      await apiRequest(`/admin/students/${encodeURIComponent(id)}`, { method: 'DELETE', token: adminToken });
    setMahasiswaList((prev) => prev.filter((m) => m.id !== id));
    if (student) {
      setAbsensiList((prev) => prev.filter((row) => row.nim !== student.nim));
      setPengajuanIzinList((prev) => prev.filter((row) => row.nim !== student.nim));
    }
      showNotification(`Data ${nama} beserta absensi dan pengajuan izinnya dihapus`, 'info');
    } catch (error) {
      showNotification(error.message || 'Data mahasiswa gagal dihapus.', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B]">Data Mahasiswa</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Program Studi Teknik Informatika (TI) &bull; Semester 1 - 8 (Kelas A, B, C)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Mahasiswa</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari NIM, nama mahasiswa, atau kelas..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#2E7CF6]"
          />
        </div>

        <select
          value={filterSemester}
          onChange={(e) => setFilterSemester(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
        >
          <option value="Semua">Semua Semester (1-8)</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={String(s)}>
              Semester {s}
            </option>
          ))}
        </select>

        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
        >
          <option value="Semua">Semua Kelas (A, B, C)</option>
          <option value="A">Kelas A</option>
          <option value="B">Kelas B</option>
          <option value="C">Kelas C</option>
        </select>
      </div>

      {/* Tabel Mahasiswa */}
      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-bold">
                <th className="py-3 px-4">NIM</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Prodi</th>
                <th className="py-3 px-4">Semester</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Biometrik Wajah</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-700">{m.nim}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-800">{m.nama}</div>
                    <div className="text-[11px] text-slate-400">{m.email}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{m.prodi}</td>
                  <td className="py-3 px-4 text-slate-600">Semester {m.semester}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{m.kelas}</td>
                  <td className="py-3 px-4">
                    <StatusPill status={m.wajah} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusPill status={m.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id, m.nama)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus Mahasiswa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah Mahasiswa */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1E293B]">Tambah Mahasiswa TI</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddMahasiswa} noValidate className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">NIM *</label>
                <input
                  type="text"
                  required
                  value={newMhs.nim}
                  onChange={(e) => setNewMhs({ ...newMhs, nim: e.target.value })}
                  placeholder="251101100"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={newMhs.nama}
                  onChange={(e) => setNewMhs({ ...newMhs, nama: e.target.value })}
                  placeholder="Nama mahasiswa"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Email Login *</label>
                <input
                  type="email"
                  value={newMhs.email}
                  onChange={(e) => setNewMhs({ ...newMhs, email: e.target.value })}
                  placeholder="nama@email.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Password Login *</label>
                <input
                  type="password"
                  value={newMhs.password}
                  onChange={(e) => setNewMhs({ ...newMhs, password: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Semester (1-8)</label>
                  <select
                    value={newMhs.semester}
                    onChange={(e) => {
                      const smt = Number(e.target.value);
                      const huruf = newMhs.kelas.slice(-1) || 'A';
                      setNewMhs({ ...newMhs, semester: smt, kelas: `TI-${smt}${huruf}` });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Kelas (A, B, C)</label>
                  <select
                    value={newMhs.kelas}
                    onChange={(e) => setNewMhs({ ...newMhs, kelas: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {['A', 'B', 'C'].map((h) => (
                      <option key={h} value={`TI-${newMhs.semester}${h}`}>
                        TI-{newMhs.semester}{h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#2E7CF6] text-white font-semibold cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
