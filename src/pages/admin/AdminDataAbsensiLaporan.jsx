import React, { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import StatusPill from '../../components/StatusPill';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * DATA ABSENSI & LAPORAN (ADMIN)
 * ============================================================================ */
export default function AdminDataAbsensiLaporan({
  absensiList,
  setAbsensiList,
  mahasiswaList,
  jadwalList,
  wibTime,
  showNotification,
  adminToken
}) {
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [filterSemester, setFilterSemester] = useState('Semua');
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [selectedNim, setSelectedNim] = useState('');
  const [manualStatus, setManualStatus] = useState('Hadir');

  const currentStudentByNim = new Map(mahasiswaList.map((student) => [student.nim, student]));
  const rows = absensiList.map((item) => {
    const student = currentStudentByNim.get(item.nim);
    const kelas = student?.kelas || item.kelas || '';
    const semester = Number(student?.semester) || Number(kelas.match(/^TI-(\d+)/)?.[1]) || null;
    return student ? { ...item, nama: student.nama, kelas, semester } : { ...item, kelas, semester: Number(kelas.match(/^TI-(\d+)/)?.[1]) || null };
  });
  const kelasOptions = [...new Set(mahasiswaList
    .filter((student) => filterSemester === 'Semua' || Number(student.semester) === Number(filterSemester)
      || Number(String(student.kelas || '').match(/^TI-(\d+)/)?.[1]) === Number(filterSemester))
    .map((student) => student.kelas).filter(Boolean))].sort();
  const filtered = rows.filter((item) =>
    (filterStatus === 'Semua' || item.status === filterStatus)
    && (filterSemester === 'Semua' || item.semester === Number(filterSemester))
    && (filterKelas === 'Semua' || item.kelas === filterKelas)
  );
  const mahasiswaTerfilter = mahasiswaList.filter((student) =>
    (filterSemester === 'Semua' || Number(student.semester) === Number(filterSemester)
      || Number(String(student.kelas || '').match(/^TI-(\d+)/)?.[1]) === Number(filterSemester))
    && (filterKelas === 'Semua' || student.kelas === filterKelas)
  );
  const effectiveSelectedNim = mahasiswaTerfilter.some((student) => student.nim === selectedNim)
    ? selectedNim : mahasiswaTerfilter[0]?.nim || '';

  const handleExportCsv = () => {
    const header = 'Tanggal,NIM,Nama,Kelas,Mata Kuliah,Jam Masuk,Jam Pulang,GPS,Wajah,Status\n';
    const csvRows = filtered
      .map((r) => `${r.tgl},${r.nim},"${r.nama}",${r.kelas},"${r.mk}",${r.masuk},${r.pulang},${r.gps},${r.wajah},${r.status}`)
      .join('\n');
    const blob = new Blob([header + csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan_absensi_ti.csv';
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Laporan absensi CSV berhasil diunduh');
  };

  const handleManualAttendance = async () => {
    const student = mahasiswaTerfilter.find((item) => item.nim === effectiveSelectedNim);
    if (!student) {
      showNotification('Belum ada data mahasiswa untuk dicatat', 'error');
      return;
    }

    const schedule =
      jadwalList.find((item) => item.kelas === student.kelas && item.hari === wibTime.dayName) ||
      jadwalList.find((item) => item.kelas === student.kelas);
    if (!schedule?.id) {
      showNotification('Jadwal mahasiswa belum tersedia di database.', 'error');
      return;
    }
    const course = schedule?.mk || 'Absensi Manual';
    const todayIso = `${wibTime.year}-${wibTime.monthPadded}-${wibTime.dayPadded}`;
    if (absensiList.some((item) => item.nim === student.nim && item.isoDate === todayIso && item.mk === course)) {
      showNotification('Absensi mahasiswa ini untuk sesi hari ini sudah tercatat', 'error');
      return;
    }

    try {
      const { id } = await apiRequest('/admin/attendance', {
        method: 'POST', token: adminToken,
        body: {
          nim: student.nim, idJadwal: schedule.id, tanggal: todayIso, status: manualStatus,
          jamMasuk: ['Hadir', 'Terlambat'].includes(manualStatus) ? wibTime.timeShort : ''
        }
      });
      setAbsensiList((prev) => [
        {
        id,
        jadwalId: schedule.id,
        tgl: wibTime.shortSlashDate,
        tanggalFull: `${wibTime.dayNum} ${wibTime.monthLong} ${wibTime.year}`,
        isoDate: todayIso,
        nim: student.nim,
        nama: student.nama,
        kelas: student.kelas,
        mk: course,
        masuk: ['Hadir', 'Terlambat'].includes(manualStatus) ? wibTime.timeShort : '-',
        pulang: '-',
        gps: 'Admin',
        wajah: '-',
        status: manualStatus
        },
        ...prev
      ]);
      showNotification(`Absensi ${student.nama} berhasil dicatat ke database sebagai ${manualStatus}`);
    } catch (error) {
      showNotification(error.message || 'Absensi manual gagal disimpan.', 'error');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      const result = await apiRequest(`/admin/attendance/${encodeURIComponent(id)}`, { method: 'PATCH', token: adminToken, body: { status } });
      setAbsensiList((prev) => prev.map((item) => (item.id === id ? { ...item, status, masuk: result.jamMasuk || '-' } : item)));
      showNotification(`Status absensi tersimpan sebagai ${status}`);
    } catch (error) {
      showNotification(error.message || 'Status absensi gagal disimpan.', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/admin/attendance/${encodeURIComponent(id)}`, { method: 'DELETE', token: adminToken });
      setAbsensiList((prev) => prev.filter((item) => item.id !== id));
      showNotification('Data absensi dihapus dari database', 'info');
    } catch (error) {
      showNotification(error.message || 'Data absensi gagal dihapus.', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B]">Data Absensi & Laporan</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekap kehadiran harian, validasi GPS live, keterlambatan, dan ekspor laporan
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-xs font-semibold shadow-2xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Unduh CSV</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {['Semua', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpha'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              filterStatus === st
                ? 'bg-[#1E293B] text-white border-[#1E293B]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Filter Semester</label>
          <select value={filterSemester} onChange={(event) => { setFilterSemester(event.target.value); setFilterKelas('Semua'); }} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs">
            <option value="Semua">Semua Semester</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Filter Kelas</label>
          <select value={filterKelas} onChange={(event) => setFilterKelas(event.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs">
            <option value="Semua">Semua Kelas</option>
            {kelasOptions.map((kelas) => <option key={kelas} value={kelas}>{kelas}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpha'].map((status) => (
          <div key={status} className="bg-white rounded-xl border border-slate-200/80 p-3">
            <div className="text-[11px] text-slate-500">{status}</div>
            <div className="mt-1 text-lg font-bold text-slate-800">{filtered.filter((row) => row.status === status).length}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-wrap items-end gap-3 shadow-2xs">
        <div className="min-w-[220px] flex-1">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Mahasiswa</label>
          <select
            value={effectiveSelectedNim}
            onChange={(event) => setSelectedNim(event.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
          >
            {mahasiswaTerfilter.map((student) => (
              <option key={student.id} value={student.nim}>{student.nama} ({student.nim})</option>
            ))}
          </select>
        </div>
        <div className="min-w-[150px]">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Status absensi</label>
          <select
            value={manualStatus}
            onChange={(event) => setManualStatus(event.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
          >
            {['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpha'].map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
        <button
          type="button"
          onClick={handleManualAttendance}
          className="px-4 py-2 rounded-lg bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-xs font-semibold"
        >
          Catat Absensi
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-slate-100 text-xs text-slate-600">
          Menampilkan <strong>{filtered.length}</strong> data absensi untuk {filterSemester === 'Semua' ? 'semua semester' : `Semester ${filterSemester}`} · {filterKelas === 'Semua' ? 'semua kelas' : filterKelas}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-bold">
                <th className="py-3 px-4">Tgl</th>
                <th className="py-3 px-4">NIM</th>
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Mata Kuliah</th>
                <th className="py-3 px-4">Masuk</th>
                <th className="py-3 px-4">Pulang</th>
                <th className="py-3 px-4">GPS</th>
                <th className="py-3 px-4">Wajah</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 text-slate-600">{r.tgl}</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{r.nim}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{r.nama}</td>
                  <td className="py-3 px-4 text-slate-600">{r.kelas}</td>
                  <td className="py-3 px-4 text-slate-700">{r.mk}</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{r.masuk}</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{r.pulang}</td>
                  <td className="py-3 px-4 text-slate-600">{r.gps}</td>
                  <td className="py-3 px-4 text-slate-600">{r.wajah}</td>
                  <td className="py-3 px-4">
                    <div className="space-y-1.5">
                      <StatusPill status={r.status} />
                      <select
                        aria-label={`Ubah status absensi ${r.nama}`}
                        value={r.status}
                        onChange={(event) => handleStatusChange(r.id, event.target.value)}
                        className="block w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                      >
                        {['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpha'].map((status) => <option key={status}>{status}</option>)}
                      </select>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      aria-label={`Hapus absensi ${r.nama}`}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={11} className="py-8 px-4 text-center text-slate-500">Tidak ada data absensi untuk semester, kelas, dan status yang dipilih.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
