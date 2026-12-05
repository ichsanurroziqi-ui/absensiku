import React from 'react';

/* ============================================================================
 * JADWAL KULIAH (MAHASISWA)
 * ============================================================================ */
export default function MahasiswaJadwalKuliah({ currentUser, jadwalList, mataKuliahList }) {
  const kelasMhs = currentUser.kelas || 'TI-4A';
  const jadwalKelas = jadwalList.filter((j) => j.kelas === kelasMhs);

  const totalSks = jadwalKelas.reduce((acc, j) => {
    const mkInfo = mataKuliahList.find((m) => m.kode === j.kode);
    return acc + (mkInfo ? mkInfo.sks : 3);
  }, 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B]">Jadwal Kuliah</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Program Studi Teknik Informatika &bull; Kelas {kelasMhs} &bull; Total {totalSks} SKS
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-bold">
              <th className="py-3 px-4">Hari</th>
              <th className="py-3 px-4">Jam (WIB)</th>
              <th className="py-3 px-4">Kode</th>
              <th className="py-3 px-4">Mata Kuliah</th>
              <th className="py-3 px-4">Ruang</th>
              <th className="py-3 px-4">Dosen Pengampu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jadwalKelas.map((j) => (
              <tr key={j.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4 font-bold text-slate-800">{j.hari}</td>
                <td className="py-3.5 px-4 font-mono text-slate-600">{j.jam}</td>
                <td className="py-3.5 px-4 font-mono font-semibold text-[#2E7CF6]">{j.kode}</td>
                <td className="py-3.5 px-4 font-semibold text-slate-800">{j.mk}</td>
                <td className="py-3.5 px-4 text-slate-600">{j.ruang}</td>
                <td className="py-3.5 px-4 text-slate-600">{j.dosen}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
