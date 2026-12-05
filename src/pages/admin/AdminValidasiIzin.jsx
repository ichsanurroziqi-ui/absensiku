import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import StatusPill from '../../components/StatusPill';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * VALIDASI IZIN & SAKIT (ADMIN)
 * ============================================================================ */
export default function AdminValidasiIzin({ pengajuanIzinList, setPengajuanIzinList, showNotification, adminToken }) {
  const [savingId, setSavingId] = useState(null);
  const [activeTab, setActiveTab] = useState('Menunggu');

  useEffect(() => {
    if (!adminToken) return undefined;
    let active = true;
    const refreshRequests = async (notifyError = false) => {
      try {
        const { requests } = await apiRequest('/admin/leave-requests', { token: adminToken });
        if (active) setPengajuanIzinList(requests || []);
      } catch (error) {
        if (active && notifyError) showNotification(error.message || 'Daftar pengajuan izin gagal dimuat.', 'error');
      }
    };
    refreshRequests(true);
    const timer = setInterval(() => refreshRequests(), 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [adminToken]);

  const handleDecision = async (izin, statusBaru) => {
    setSavingId(izin.id);
    try {
      await apiRequest(`/admin/leave-requests/${encodeURIComponent(izin.id)}`, {
        method: 'PATCH', token: adminToken, body: { status: statusBaru }
      });
      setPengajuanIzinList((prev) => prev.map((item) => (
        item.id === izin.id ? { ...item, status: statusBaru } : item
      )));
      showNotification(`Pengajuan ${izin.jenis.toLowerCase()} ${statusBaru.toLowerCase()}.`);
    } catch (error) {
      showNotification(error.message || 'Keputusan pengajuan izin gagal disimpan.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteHistory = async (izin) => {
    setSavingId(izin.id);
    try {
      await apiRequest(`/admin/leave-request-history/${encodeURIComponent(izin.id)}`, {
        method: 'DELETE', token: adminToken
      });
      setPengajuanIzinList((prev) => prev.filter((item) => item.id !== izin.id));
      showNotification('Riwayat pengajuan izin dihapus dari database.');
    } catch (error) {
      showNotification(error.message || 'Riwayat izin gagal dihapus.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const pendingRequests = pengajuanIzinList.filter((izin) => izin.status === 'Menunggu');
  const historyRequests = pengajuanIzinList.filter((izin) => izin.status !== 'Menunggu');
  const visibleRequests = activeTab === 'Menunggu' ? pendingRequests : historyRequests;

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B]">Validasi Pengajuan Izin & Sakit</h1>
        <p className="text-xs text-slate-500 mt-0.5">Tinjau pengajuan mahasiswa, lalu setujui atau tolak.</p>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {['Menunggu', 'Riwayat'].map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold ${activeTab === tab ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {tab}{' '}<span className="text-xs">({tab === 'Menunggu' ? pendingRequests.length : historyRequests.length})</span>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visibleRequests.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            {activeTab === 'Menunggu' ? 'Belum ada pengajuan izin atau sakit yang menunggu keputusan.' : 'Belum ada riwayat pengajuan izin atau sakit.'}
          </div>
        ) : visibleRequests.map((izin) => (
          <div
            key={izin.id}
            className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs"
          >
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-slate-800">{izin.nama}</span>
                <span className="text-slate-400">({izin.nim} &bull; {izin.kelas})</span>
                <StatusPill status={izin.jenis} />
                <StatusPill status={izin.status} />
              </div>
              <p className="text-slate-600">{izin.alasan}</p>
              <p className="text-[11px] text-slate-400">
                Tanggal: {izin.tglMulai}{izin.tglSelesai !== izin.tglMulai ? ` s.d. ${izin.tglSelesai}` : ''}
                {' '}&bull; Lampiran: <span className="text-[#2E7CF6]">{izin.lampiran || 'Tidak ada'}</span>
              </p>
              {activeTab === 'Riwayat' && <p className="text-[11px] text-slate-500">Diputuskan: {izin.diputuskanPada || '-'}{izin.diputuskanOleh ? ` oleh ${izin.diputuskanOleh}` : ''}</p>}
            </div>

            {activeTab === 'Menunggu' ? <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDecision(izin, 'Disetujui')}
                disabled={savingId === izin.id}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingId === izin.id ? 'Menyimpan...' : 'Setujui'}
              </button>
              <button
                type="button"
                onClick={() => handleDecision(izin, 'Ditolak')}
                disabled={savingId === izin.id}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Tolak
              </button>
            </div> : <button type="button" onClick={() => handleDeleteHistory(izin)} disabled={savingId === izin.id}
              aria-label={`Hapus riwayat pengajuan ${izin.nama}`} title="Hapus riwayat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                <Trash2 className="h-3.5 w-3.5" />{savingId === izin.id ? 'Menghapus...' : 'Hapus'}
              </button>}
          </div>
        ))}
      </div>
    </div>
  );
}
