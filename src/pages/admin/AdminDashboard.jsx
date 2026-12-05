import React, { useEffect } from 'react';
import { User, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * DASHBOARD ADMIN (PERSIS GAMBAR REFERENSI)
 * ============================================================================ */
export default function AdminDashboard({
  absensiList,
  mahasiswaList,
  setMahasiswaList,
  pengajuanIzinList,
  registrationRequests,
  setRegistrationRequests,
  adminToken,
  wibTime,
  setActivePage,
  showNotification
}) {
  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    const refresh = async (notifyError = false) => {
      try {
        const { requests } = await apiRequest('/admin/registration-requests', { token: adminToken });
        if (active) setRegistrationRequests(requests || []);
      } catch (error) {
        if (active && notifyError) showNotification(error.message, 'error');
      }
    };
    refresh(true);
    const timer = setInterval(() => refresh(), 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [adminToken]);
  const activeStudents = mahasiswaList.filter((student) => student.status !== 'Nonaktif');
  const todayIso = `${wibTime.year}-${wibTime.monthPadded}-${wibTime.dayPadded}`;
  const todayRows = absensiList.filter((row) => row.isoDate === todayIso);
  const presentNims = new Set(
    todayRows.filter((row) => ['Hadir', 'Terlambat'].includes(row.status)).map((row) => row.nim)
  );
  const leaveRowsToday = pengajuanIzinList.filter((item) => {
    if (item.status !== 'Disetujui') return false;
    const starts = item.tglMulai || item.rentang;
    const ends = item.tglSelesai || item.rentang;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(starts) || !/^\d{4}-\d{2}-\d{2}$/.test(ends)) return false;
    return starts <= todayIso && ends >= todayIso;
  });
  const leaveNims = new Set([
    ...todayRows
      .filter((row) => ['Izin', 'Sakit'].includes(row.status) && !presentNims.has(row.nim))
      .map((row) => row.nim),
    ...leaveRowsToday.filter((item) => !presentNims.has(item.nim)).map((item) => item.nim)
  ]);
  const accountedNims = new Set([...presentNims, ...leaveNims]);
  const stats = [
    {
      label: 'Total Mahasiswa',
      value: activeStudents.length,
      iconBg: 'bg-[#2E7CF6]',
      icon: <User className="w-5 h-5 text-white" />
    },
    {
      label: 'Hadir Hari Ini',
      value: presentNims.size,
      iconBg: 'bg-[#22C55E]',
      icon: <CheckCircle2 className="w-5 h-5 text-white" />
    },
    {
      label: 'Izin/Sakit',
      value: leaveNims.size,
      iconBg: 'bg-[#F59E0B]',
      icon: <AlertCircle className="w-5 h-5 text-white" />
    },
    {
      label: 'Belum Hadir',
      value: Math.max(0, activeStudents.length - accountedNims.size),
      iconBg: 'bg-[#F87171]',
      icon: <Clock className="w-5 h-5 text-white" />
    }
  ];

  const recentList = absensiList.slice(0, 5);
  const pendingRegistrationRequests = registrationRequests.filter((request) => request.status === 'Menunggu');

  const handleRegistrationDecision = async (request, status) => {
    try {
      const result = await apiRequest(`/admin/registration-requests/${encodeURIComponent(request.id)}`, {
        method: 'PATCH',
        token: adminToken,
        body: { status }
      });
      if (result.student) setMahasiswaList((prev) => [result.student, ...prev]);
      setRegistrationRequests((prev) => prev.filter((item) =>
        item.id !== request.id
        && item.nim?.toLowerCase() !== request.nim?.toLowerCase()
        && item.email?.toLowerCase() !== request.email?.toLowerCase()
      ));
      showNotification(status === 'Disetujui' ? 'Permintaan disetujui dan akun mahasiswa dibuat' : 'Permintaan akun ditolak');
    } catch (error) {
      if (error.message === 'Akun tidak dibuat karena NIM atau email sudah digunakan.') {
        setRegistrationRequests((prev) => prev.filter((item) =>
          item.id !== request.id
          && item.nim?.toLowerCase() !== request.nim?.toLowerCase()
          && item.email?.toLowerCase() !== request.email?.toLowerCase()
        ));
      }
      showNotification(error.message || 'Keputusan permintaan gagal disimpan', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B]">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-0.5">Selamat datang, Admin!</p>
      </div>

      {/* 4 Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between"
          >
            <div className={`w-10 h-10 rounded-full ${item.iconBg} flex items-center justify-center mb-3`}>
              {item.icon}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className="text-2xl font-extrabold text-[#1E293B] mt-0.5">{item.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">Permintaan Akun Mahasiswa</h2>
            <p className="text-xs text-slate-500 mt-1">Setujui untuk membuat akun atau tolak permintaan.</p>
          </div>
          <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
            {pendingRegistrationRequests.length} menunggu
          </span>
        </div>
        {pendingRegistrationRequests.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
            Belum ada permintaan akun.
          </p>
        ) : (
          <div className="space-y-2.5">
            {pendingRegistrationRequests.map((request) => (
              <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5">
                <div className="text-xs">
                  <p className="font-bold text-slate-800">{request.nama} <span className="font-normal text-slate-500">({request.nim})</span></p>
                  <p className="mt-0.5 text-slate-500">{request.email} · Semester {request.semester} · {request.kelas}</p>
                  {request.catatan && <p className="mt-1 text-rose-600">{request.catatan}</p>}
                </div>
                {request.status === 'Menunggu' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRegistrationDecision(request, 'Disetujui')}
                      className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegistrationDecision(request, 'Ditolak')}
                      className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Tolak
                    </button>
                  </div>
                ) : (
                  <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${request.status === 'Disetujui' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {request.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabel Absensi Terbaru */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E293B]">Absensi Terbaru</h2>
          <button
            type="button"
            onClick={() => setActivePage('data_absensi')}
            className="text-xs font-semibold text-[#2E7CF6] hover:underline cursor-pointer"
          >
            Lihat semua &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-500">
                <th className="py-3 px-4 w-14">No</th>
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">NIM</th>
                <th className="py-3 px-4">Waktu Absensi</th>
                <th className="py-3 px-4 text-center w-32">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {recentList.map((row, idx) => {
                const badgeStyle =
                  row.status === 'Hadir'
                    ? 'bg-[#BCEEC8] text-[#15803D]'
                    : row.status === 'Terlambat' || row.status === 'Izin'
                    ? 'bg-[#FCE39C] text-[#92400E]'
                    : row.status === 'Sakit'
                    ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                    : 'bg-[#FEE2E2] text-[#B91C1C]';

                return (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-700">{idx + 1}</td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">{row.nama}</td>
                    <td className="py-3.5 px-4 text-slate-600">{row.nim}</td>
                    <td className="py-3.5 px-4 text-slate-600">{row.masuk}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center justify-center min-w-[74px] px-3 py-1 rounded-lg text-xs font-bold ${badgeStyle}`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
