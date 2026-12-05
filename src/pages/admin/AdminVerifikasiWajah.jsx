import React, { useEffect, useState } from 'react';
import { Maximize2, Trash2, X } from 'lucide-react';
import StatusPill from '../../components/StatusPill';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * VERIFIKASI BIOMETRIK WAJAH (ADMIN)
 * ============================================================================ */
export default function AdminVerifikasiWajah({
  mahasiswaList,
  setMahasiswaList,
  ambangWajah,
  setAmbangWajah,
  showNotification,
  adminToken
}) {
  const [remoteRegistrations, setRemoteRegistrations] = useState([]);
  const [faceHistory, setFaceHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('Menunggu');
  const [savingNim, setSavingNim] = useState('');
  const [selectedRegistration, setSelectedRegistration] = useState(null);

  useEffect(() => {
    if (!selectedRegistration) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedRegistration(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedRegistration]);

  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    const refreshRegistrations = async (notifyError = false) => {
      try {
        const [{ registrations }, { history }] = await Promise.all([
          apiRequest('/admin/face-registrations', { token: adminToken }),
          apiRequest('/admin/face-registration-history', { token: adminToken })
        ]);
        if (active) setRemoteRegistrations(registrations || []);
        if (active) setFaceHistory(history || []);
      } catch (error) {
        if (active && notifyError) showNotification(error.message || 'Data pendaftaran wajah gagal dimuat.', 'error');
      }
    };
    refreshRegistrations(true);
    const timer = setInterval(() => refreshRegistrations(), 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [adminToken]);

  const reviewList = activeTab === 'Menunggu' ? remoteRegistrations : faceHistory;

  const handleVerify = async (nim, statusBaru) => {
    const student = reviewList.find((m) => m.nim === nim);
    if (!student?.faceRegistered) {
      showNotification('Mahasiswa harus mendaftarkan wajah terlebih dahulu', 'error');
      return;
    }
    if (student.wajah !== 'Menunggu') {
      showNotification('Tidak ada pendaftaran wajah yang menunggu keputusan', 'error');
      return;
    }
    setSavingNim(nim);
    try {
      if (student.biometricId && adminToken) {
        await apiRequest(`/admin/face-registrations/${student.biometricId}`, {
          method: 'PATCH', token: adminToken, body: { status: statusBaru }
        });
      }
      setMahasiswaList((prev) => prev.map((m) => (m.nim === nim ? { ...m, wajah: statusBaru } : m)));
      setRemoteRegistrations((prev) => prev.filter((m) => m.nim !== nim));
      showNotification(`Status biometrik wajah diperbarui ke ${statusBaru}`);
    } catch (error) {
      showNotification(error.message || 'Keputusan gagal disimpan.', 'error');
    } finally {
      setSavingNim('');
    }
  };

  const handleDeleteHistory = async (entry) => {
    setSavingNim(entry.nim);
    try {
      await apiRequest(`/admin/face-registration-history/${encodeURIComponent(entry.id)}`, {
        method: 'DELETE', token: adminToken
      });
      setFaceHistory((prev) => prev.filter((item) => item.id !== entry.id));
      if (selectedRegistration?.id === entry.id) setSelectedRegistration(null);
      showNotification('Riwayat verifikasi wajah dihapus dari database.');
    } catch (error) {
      showNotification(error.message || 'Riwayat verifikasi wajah gagal dihapus.', 'error');
    } finally {
      setSavingNim('');
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B]">Verifikasi Biometrik Wajah</h1>
          <p className="text-xs text-slate-500 mt-0.5">Atur ambang kemiripan & validasi wajah mahasiswa</p>
        </div>
        <div className="bg-white px-4 py-2 rounded-xl border border-slate-200/80 flex items-center gap-3 text-xs">
          <span className="font-semibold text-slate-600">Ambang Kemiripan:</span>
          <input
            type="number"
            min={80}
            max={80}
            value={ambangWajah}
            readOnly
            aria-label="Ambang kemiripan minimum 80 persen"
            className="w-16 px-2 py-1 rounded border border-slate-200 font-bold text-center"
          />
          <span className="font-bold text-[#2E7CF6]">%</span>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {['Menunggu', 'Riwayat'].map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold ${activeTab === tab ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {tab}{' '}<span className="text-xs">({tab === 'Menunggu' ? remoteRegistrations.length : faceHistory.length})</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reviewList.length === 0 ? (
          <p className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500">
            {activeTab === 'Menunggu' ? 'Belum ada pendaftaran wajah yang menunggu persetujuan.' : 'Belum ada riwayat keputusan verifikasi wajah.'}
          </p>
        ) : reviewList.map((m) => (
          <div
            key={m.id}
            className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-col gap-3 shadow-2xs"
          >
            {m.facePhoto && (
              <button
                type="button"
                onClick={() => setSelectedRegistration(m)}
                className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label={`Perbesar scan wajah ${m.nama}`}
              >
                <img src={m.facePhoto} alt={`Scan wajah ${m.nama}`} className="h-64 w-full object-contain" />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-lg bg-black/65 px-2.5 py-1.5 text-[11px] font-semibold text-white opacity-90 group-hover:opacity-100">
                  <Maximize2 className="h-3.5 w-3.5" /> Perbesar foto
                </span>
              </button>
            )}
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-xs">
                <div className="font-bold text-slate-800">{m.nama}</div>
                <div className="text-slate-500">
                  {m.nim} &bull; {m.kelas}
                </div>
                <div className="mt-1">
                  <StatusPill status={m.wajah} />
                  <span className="ml-2 text-[10px] text-slate-500">
                    {activeTab === 'Menunggu' ? 'Wajah terdaftar' : `Diajukan ${m.diajukanPada || '-'}`}
                  </span>
                </div>
                {activeTab === 'Riwayat' && <div className="mt-1 text-[10px] text-slate-500">Diputuskan {m.diputuskanPada || '-'}{m.diputuskanOleh ? ` oleh ${m.diputuskanOleh}` : ''}</div>}
              </div>
              {activeTab === 'Menunggu' ? <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleVerify(m.nim, 'Terverifikasi')}
                disabled={!m.faceRegistered || m.wajah !== 'Menunggu' || savingNim === m.nim}
                title={!m.faceRegistered ? 'Mahasiswa belum mendaftarkan wajah' : 'Setujui pendaftaran wajah'}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Setujui
              </button>
              <button
                type="button"
                onClick={() => handleVerify(m.nim, 'Ditolak')}
                disabled={!m.faceRegistered || m.wajah !== 'Menunggu' || savingNim === m.nim}
                className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Tolak
              </button>
              </div> : <button
                type="button"
                onClick={() => handleDeleteHistory(m)}
                disabled={savingNim === m.nim}
                aria-label={`Hapus riwayat wajah ${m.nama}`}
                title="Hapus riwayat"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />{savingNim === m.nim ? 'Menghapus...' : 'Hapus'}
              </button>}
            </div>
          </div>
        ))}
      </div>

      {selectedRegistration && (
        <div
          role="presentation"
          onClick={() => setSelectedRegistration(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 sm:p-8"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Foto pendaftaran wajah ${selectedRegistration.nama}`}
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-full max-w-6xl flex-col items-center gap-3"
          >
            <button
              type="button"
              onClick={() => setSelectedRegistration(null)}
              aria-label="Tutup foto"
              className="absolute -right-2 -top-12 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 sm:right-0"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={selectedRegistration.facePhoto}
              alt={`Scan wajah ${selectedRegistration.nama} (${selectedRegistration.nim})`}
              className="max-h-[82vh] max-w-[92vw] rounded-xl object-contain"
            />
            <p className="text-center text-sm font-medium text-white">
              {selectedRegistration.nama} · {selectedRegistration.nim} · {selectedRegistration.kelas}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
