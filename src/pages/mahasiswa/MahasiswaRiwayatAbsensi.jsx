import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { BULAN_SINGKAT, BULAN_PANJANG } from '../../data/initialData';

/* ============================================================================
 * RIWAYAT ABSENSI (MAHASISWA)
 * ============================================================================ */
export default function MahasiswaRiwayatAbsensi({ riwayatMahasiswa, showNotification }) {
  const [startDate, setStartDate] = useState('2025-04-26');
  const [endDate, setEndDate] = useState('2025-05-26');
  const [appliedRange, setAppliedRange] = useState({ start: '2025-04-26', end: '2025-05-26' });
  const [showDatePopover, setShowDatePopover] = useState(false);

  const formatIndoShortMonth = (isoStr) => {
    if (!isoStr || !isoStr.includes('-')) return isoStr;
    const [y, m, d] = isoStr.split('-');
    const dayNum = parseInt(d, 10);
    const monthName = BULAN_SINGKAT[parseInt(m, 10) - 1] || m;
    return `${dayNum} ${monthName} ${y}`;
  };

  const formatIndoLongMonth = (isoStr) => {
    if (!isoStr || !isoStr.includes('-')) return isoStr;
    const [y, m, d] = isoStr.split('-');
    const dayNum = parseInt(d, 10);
    const monthName = BULAN_PANJANG[parseInt(m, 10) - 1] || m;
    return `${dayNum} ${monthName} ${y}`;
  };

  const handleCari = () => {
    setAppliedRange({ start: startDate, end: endDate });
    setShowDatePopover(false);
    if (showNotification) {
      showNotification(
        `Menampilkan riwayat absensi periode ${formatIndoShortMonth(startDate)} - ${formatIndoShortMonth(endDate)}`,
        'info'
      );
    }
  };

  const displayedRows = riwayatMahasiswa.filter((row) => {
    if (!row.isoDate) return true;
    if (row.isoDate >= '2026-01-01') return true;
    return row.isoDate >= appliedRange.start && row.isoDate <= appliedRange.end;
  });

  return (
    <div className="space-y-5 max-w-5xl">
      <h1 className="text-2xl font-bold text-[#1E293B]">Riwayat Absensi</h1>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 relative">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDatePopover((prev) => !prev)}
              className="inline-flex items-center justify-between gap-6 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-sm font-medium text-slate-700 min-w-[260px] transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span>
                  {formatIndoShortMonth(startDate)} - {formatIndoShortMonth(endDate)}
                </span>
              </span>
              <span className="text-slate-400 text-xs">&#9662;</span>
            </button>

            {showDatePopover && (
              <div className="absolute left-0 top-full mt-2 z-30 bg-white rounded-xl border border-slate-200 shadow-lg p-4 w-72 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-slate-700"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDatePopover(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={handleCari}
                    className="px-3.5 py-1.5 rounded-lg bg-[#2E7CF6] text-white font-semibold cursor-pointer"
                  >
                    Terapkan
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCari}
            className="px-7 py-2.5 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-sm font-semibold shadow-2xs transition cursor-pointer"
          >
            Cari
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F6FA] text-xs sm:text-sm font-bold text-slate-600">
                <th className="py-3.5 px-5 w-16">No</th>
                <th className="py-3.5 px-5">Tanggal</th>
                <th className="py-3.5 px-5">Jam Masuk</th>
                <th className="py-3.5 px-5">Jam Pulang</th>
                <th className="py-3.5 px-5 text-center w-36">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-5 text-center text-xs text-slate-400">
                    Tidak ada riwayat absensi pada rentang tanggal tersebut.
                  </td>
                </tr>
              ) : (
                displayedRows.map((row, idx) => {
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
                      <td className="py-4 px-5 font-bold text-slate-700">{idx + 1}</td>
                      <td className="py-4 px-5 font-medium text-slate-700">
                        {row.tanggalFull || formatIndoLongMonth(row.isoDate) || row.tgl}
                      </td>
                      <td className="py-4 px-5 text-slate-600">{row.masuk}</td>
                      <td className="py-4 px-5 text-slate-600">{row.pulang}</td>
                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[78px] px-3.5 py-1.5 rounded-lg text-xs font-bold ${badgeStyle}`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
