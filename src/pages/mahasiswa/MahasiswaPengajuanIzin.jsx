import React, { useState } from 'react';
import StatusPill from '../../components/StatusPill';
import { getWibDateParts } from '../../utils/helpers';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * PENGAJUAN IZIN (MAHASISWA)
 * ============================================================================ */
export default function MahasiswaPengajuanIzin({
  currentUser,
  izinMahasiswa,
  setPengajuanIzinList,
  showNotification
}) {
  const today = getWibDateParts();
  const todayIso = `${today.year}-${today.monthPadded}-${today.dayPadded}`;
  const [form, setForm] = useState(() => ({
    jenis: 'Izin',
    tglMulai: todayIso,
    tglSelesai: todayIso,
    alasan: '',
    lampiran: ''
  }));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.alasan.trim()) {
      showNotification('Tuliskan alasan pengajuan izin/sakit terlebih dahulu', 'error');
      return;
    }
    if (!form.tglMulai || !form.tglSelesai || form.tglSelesai < form.tglMulai) {
      showNotification('Pastikan tanggal mulai dan tanggal selesai valid', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const { request } = await apiRequest('/student/leave-requests', {
        method: 'POST',
        token: currentUser.apiToken,
        body: { ...form, alasan: form.alasan.trim() }
      });
      setPengajuanIzinList((prev) => [request, ...prev]);
      setForm((prev) => ({ ...prev, alasan: '', lampiran: '' }));
      showNotification('Pengajuan izin berhasil dikirim dan menunggu keputusan admin');
    } catch (error) {
      showNotification(error.message || 'Pengajuan izin gagal dikirim.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B]">Pengajuan Izin & Sakit</h1>
        <p className="text-xs text-slate-500 mt-0.5">Kirim permohonan izin tidak masuk kuliah beserta bukti</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-5 space-y-3 text-xs h-fit shadow-2xs"
        >
          <h2 className="text-sm font-bold text-[#1E293B]">Formulir Pengajuan</h2>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Jenis Pengajuan</label>
            <select
              value={form.jenis}
              onChange={(e) => setForm({ ...form, jenis: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={form.tglMulai}
                onChange={(e) => setForm({ ...form, tglMulai: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                value={form.tglSelesai}
                onChange={(e) => setForm({ ...form, tglSelesai: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Alasan / Keterangan *</label>
            <textarea
              rows={3}
              required
              value={form.alasan}
              onChange={(e) => setForm({ ...form, alasan: e.target.value })}
              placeholder="Jelaskan alasan izin atau sakit..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Lampiran Bukti (PDF / JPG)</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) =>
                setForm({ ...form, lampiran: e.target.files?.[0]?.name || '' })
              }
              className="w-full text-[11px] text-slate-500"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] disabled:opacity-60 text-white font-semibold cursor-pointer"
          >
            {isSubmitting ? 'Mengirim...' : 'Kirim Pengajuan'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 space-y-3 shadow-2xs">
          <h2 className="text-sm font-bold text-[#1E293B]">Riwayat Pengajuan Saya</h2>
          <div className="space-y-2.5">
            {izinMahasiswa.map((iz) => (
              <div key={iz.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <StatusPill status={iz.jenis} />
                    <span className="font-bold text-slate-800">
                      {iz.tglMulai === iz.tglSelesai ? iz.tglMulai : `${iz.tglMulai} s.d. ${iz.tglSelesai}`}
                    </span>
                  </div>
                  <StatusPill status={iz.status} />
                </div>
                <p className="text-slate-600">{iz.alasan}</p>
                <p className="text-[11px] text-slate-400">File: {iz.lampiran}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
