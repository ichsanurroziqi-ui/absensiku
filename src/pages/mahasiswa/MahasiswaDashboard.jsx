import React from 'react';
import StatusPill from '../../components/StatusPill';

/* ============================================================================
 * DASHBOARD MAHASISWA
 * ============================================================================ */
export default function MahasiswaDashboard({
  currentUser,
  wibTime,
  jadwalList,
  riwayatMahasiswa,
  izinMahasiswa,
  setActivePage
}) {
  const kelasMhs = currentUser.kelas || 'TI-4A';
  const jadwalKelas = jadwalList.filter((j) => j.kelas === kelasMhs);
  const todayIso = `${wibTime.year}-${wibTime.monthPadded}-${wibTime.dayPadded}`;
  const absenHariIni = riwayatMahasiswa.find((r) => r.isoDate === todayIso);
  const izinDisetujuiHariIni = izinMahasiswa.find((item) => {
    if (item.status !== 'Disetujui') return false;
    const starts = item.tglMulai || item.rentang;
    const ends = item.tglSelesai || item.rentang;
    return /^\d{4}-\d{2}-\d{2}$/.test(starts) && /^\d{4}-\d{2}-\d{2}$/.test(ends) && starts <= todayIso && ends >= todayIso;
  });
  const statusAbsenHariIni = absenHariIni?.status || (izinDisetujuiHariIni ? izinDisetujuiHariIni.jenis : 'Menunggu');

  const mataKuliahKelas = [...new Map(jadwalKelas.map((jadwal) => [jadwal.kode, jadwal])).values()];
  const rekapMataKuliah = mataKuliahKelas.map((jadwal) => {
    const rows = riwayatMahasiswa.filter((row) => row.mk === jadwal.mk || row.mk === jadwal.kode);
    const hadir = rows.filter((row) => ['Hadir', 'Terlambat'].includes(row.status)).length;
    const izin = rows.filter((row) => row.status === 'Izin').length;
    const sakit = rows.filter((row) => row.status === 'Sakit').length;
    const alpha = rows.filter((row) => row.status === 'Alpha').length;
    const total = Math.max(14, rows.length);
    return { kode: jadwal.kode, nama: jadwal.mk, hadir, izin, sakit, alpha, total };
  });

  const pengumumanList = [
    {
      id: 1,
      sumber: 'Dosen Pengampu • Zakki Alawi, S.Kom., M.M',
      judul: 'Praktikum Pemrograman Berorientasi Objek Minggu Ini',
      isi: 'Mahasiswa wajib membawa laptop dan melakukan presensi GPS & Wajah maksimal 15 menit setelah jam masuk.',
      waktu: 'Hari ini, 07:00 WIB'
    },
    {
      id: 2,
      sumber: 'Akademik Teknik Informatika',
      judul: 'Batas Minimal Kehadiran Ujian Akhir Semester (75%)',
      isi: 'Pastikan persentase kehadiran tiap mata kuliah minimal 75% untuk dapat mengikuti UAS.',
      waktu: 'Kemarin, 14:30 WIB'
    }
  ];

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B]">Dashboard Mahasiswa</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentUser.name} &bull; NIM {currentUser.nim || '-'} &bull; Teknik Informatika ({kelasMhs})
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActivePage('absensi')}
          className="px-4 py-2 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-xs font-semibold shadow-2xs cursor-pointer"
        >
          Buka Halaman Absensi &rarr;
        </button>
      </div>

      {/* Baris Atas: Status Hari Ini & Jadwal Berikutnya */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              STATUS ABSENSI HARI INI ({wibTime.fullDateLabel})
            </span>
            <StatusPill status={statusAbsenHariIni} />
          </div>
          {absenHariIni ? (
            <div className="text-xs text-slate-700 pt-1">
              Mata Kuliah <strong>{absenHariIni.mk}</strong> &bull; Masuk{' '}
              <span className="font-mono font-bold">{absenHariIni.masuk} WIB</span> &bull; Pulang{' '}
              <span className="font-mono font-bold">{absenHariIni.pulang}</span>
            </div>
          ) : izinDisetujuiHariIni ? (
            <p className="text-xs text-slate-600 pt-1">
              Pengajuan {izinDisetujuiHariIni.jenis.toLowerCase()} Anda telah disetujui untuk hari ini.
            </p>
          ) : (
            <p className="text-xs text-slate-600 pt-1">
              Anda belum melakukan absensi masuk hari ini. Silakan lakukan absensi pada menu <strong>Absensi</strong>.
            </p>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2E7CF6]">
            JADWAL KULIAH BERIKUTNYA ({kelasMhs})
          </span>
          <div className="text-sm font-bold text-[#1E293B]">
            {jadwalKelas[0]?.mk || 'Sistem Operasi'}
          </div>
          <p className="text-xs text-slate-500">
            {jadwalKelas[0]?.hari || 'Senin'}, {jadwalKelas[0]?.jam || '07:30-09:10'} WIB &bull; Ruang{' '}
            {jadwalKelas[0]?.ruang || 'R.401'}
          </p>
        </div>
      </div>

      {/* Persentase Kehadiran per Mata Kuliah + Peringatan Minimum */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1E293B]">Persentase Kehadiran per Mata Kuliah</h2>
            <p className="text-[11px] text-slate-500">Batas minimum kehadiran kampus adalah 75%</p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
            Peringatan otomatis aktif jika &le; 78%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {rekapMataKuliah.map((mk) => {
            const persen = Math.round((mk.hadir / mk.total) * 100);
            const mendekatiBatas = persen <= 78;

            return (
              <div
                key={mk.kode}
                className={`p-3.5 rounded-xl border ${
                  mendekatiBatas ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200/80 bg-slate-50/40'
                } space-y-2`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-[#2E7CF6]">{mk.kode}</span>
                    <h3 className="text-xs font-bold text-slate-800">{mk.nama}</h3>
                  </div>
                  <span
                    className={`text-sm font-extrabold ${
                      mendekatiBatas ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {persen}%
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      mendekatiBatas ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${persen}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span>
                    Hadir: <strong>{mk.hadir}</strong> &bull; Izin: <strong>{mk.izin}</strong> &bull; Sakit:{' '}
                    <strong>{mk.sakit}</strong> &bull; Alpha: <strong>{mk.alpha}</strong>
                  </span>
                  {mendekatiBatas && (
                    <span className="text-amber-800 font-semibold">Mendekati batas 75%!</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Baris Bawah: Status Pengajuan Izin & Pengumuman Dosen/Kampus */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1E293B]">Status Pengajuan Izin</h3>
            <button
              type="button"
              onClick={() => setActivePage('izin')}
              className="text-xs font-semibold text-[#2E7CF6] hover:underline cursor-pointer"
            >
              Ajukan Izin
            </button>
          </div>
          <div className="space-y-2.5">
            {izinMahasiswa.map((iz) => (
              <div key={iz.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    {iz.jenis} ({iz.tglMulai})
                  </span>
                  <StatusPill status={iz.status} />
                </div>
                <p className="text-slate-600 line-clamp-2">{iz.alasan}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-[#1E293B]">Pengumuman Dosen & Kampus</h3>
          <div className="space-y-2.5">
            {pengumumanList.map((p) => (
              <div key={p.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70 text-xs space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#2E7CF6] font-semibold">
                  <span>{p.sumber}</span>
                  <span className="text-slate-400 font-normal">{p.waktu}</span>
                </div>
                <div className="font-bold text-slate-800">{p.judul}</div>
                <p className="text-slate-600 leading-relaxed">{p.isi}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
