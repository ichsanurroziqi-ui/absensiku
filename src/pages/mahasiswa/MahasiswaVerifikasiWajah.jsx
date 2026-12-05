import React, { useEffect, useRef, useState } from 'react';
import { ScanFace, Camera, RotateCcw } from 'lucide-react';
import StatusPill from '../../components/StatusPill';
import { apiRequest } from '../../utils/api';
import { createFaceDescriptor } from '../../utils/faceRecognition';

/* ============================================================================
 * PENDAFTARAN BIOMETRIK WAJAH (MAHASISWA)
 * ============================================================================ */
export default function MahasiswaVerifikasiWajah({ currentUser, mahasiswaList, setMahasiswaList, showNotification }) {
  const nim = currentUser.nim;
  const record = mahasiswaList.find((m) => m.nim === nim);
  const statusWajah = record?.faceRegistered && record.wajah === 'Terverifikasi'
    ? 'Terverifikasi'
    : record?.faceRegistered && record.wajah === 'Ditolak'
    ? 'Ditolak'
    : 'Menunggu';
  const [cameraStream, setCameraStream] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState('');
  const [capturedDescriptor, setCapturedDescriptor] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && cameraStream) videoRef.current.srcObject = cameraStream;
    return () => cameraStream?.getTracks().forEach((track) => track.stop());
  }, [cameraStream]);

  const stopCamera = () => {
    cameraStream?.getTracks().forEach((track) => track.stop());
    setCameraStream(null);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showNotification('Browser tidak mendukung kamera. Gunakan browser dengan izin kamera aktif.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      setCapturedPhoto('');
      setCapturedDescriptor(null);
      setCameraStream(stream);
    } catch {
      showNotification('Kamera tidak dapat dibuka. Izinkan akses kamera lalu coba lagi.', 'error');
    }
  };

  const captureFace = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video?.videoHeight) {
      showNotification('Kamera belum siap. Tunggu sebentar lalu coba pindai kembali.', 'error');
      return;
    }
    setIsCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const descriptor = await createFaceDescriptor(canvas);
      setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.82));
      setCapturedDescriptor(descriptor);
      stopCamera();
    } catch (error) {
      stopCamera();
      showNotification(error.message || 'Wajah gagal dipindai. Coba lagi dengan pencahayaan cukup.', 'error');
    } finally {
      setIsCapturing(false);
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitFaceRegistration = async () => {
    if (!record || !capturedPhoto || !capturedDescriptor) {
      showNotification('Pindai wajah terlebih dahulu sebelum mengirim pendaftaran.', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const saved = currentUser.apiToken
        ? await apiRequest('/student/face-registration', {
            method: 'POST', token: currentUser.apiToken, body: { photoDataUrl: capturedPhoto, faceDescriptor: capturedDescriptor }
          })
        : {};
      setMahasiswaList((prev) => prev.map((student) => (
      student.nim === nim
        ? { ...student, ...saved, faceRegistered: true, hasFaceDescriptor: true, facePhoto: capturedPhoto, wajah: 'Menunggu' }
        : student
      )));
      setCapturedPhoto('');
      showNotification('Hasil scan wajah dikirim ke admin untuk ditinjau. Proses ini tidak mencatat absensi.');
    } catch (error) {
      showNotification(error.message || 'Hasil scan gagal dikirim ke admin.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const needsDescriptorUpgrade = statusWajah === 'Terverifikasi' && !record?.hasFaceDescriptor;
  const canSubmitRegistration = !record?.faceRegistered || statusWajah === 'Ditolak'
    || statusWajah === 'Terverifikasi' || needsDescriptorUpgrade;
  const actionLabel = cameraStream
    ? 'Ambil Foto Wajah'
    : capturedPhoto
    ? 'Kirim Hasil Scan ke Admin'
    : needsDescriptorUpgrade
    ? 'Daftarkan Ulang Wajah'
    : statusWajah === 'Terverifikasi'
    ? 'Daftarkan Ulang Wajah'
    : statusWajah === 'Ditolak'
    ? 'Scan Ulang Wajah'
    : 'Mulai Scan Wajah';

  const handleAction = () => {
    if (cameraStream) captureFace();
    else if (capturedPhoto) submitFaceRegistration();
    else startCamera();
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B]">Pendaftaran Biometrik Wajah</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Scan wajah secara terpisah dari absensi. Hasil scan dikirim ke admin untuk disetujui atau ditolak.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col items-center text-center space-y-4 shadow-2xs">
        <div className="relative w-full max-w-md aspect-video rounded-xl border border-slate-200 overflow-hidden bg-slate-900 flex items-center justify-center">
          {cameraStream ? (
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          ) : capturedPhoto ? (
            <img src={capturedPhoto} alt="Pratinjau scan wajah" className="w-full h-full object-cover" />
          ) : record?.facePhoto ? (
            <img src={record.facePhoto} alt="Wajah yang telah didaftarkan" className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center text-slate-300">
              <ScanFace className="w-14 h-14 text-blue-300" />
              <span className="text-[11px] mt-2 text-slate-300">Posisikan wajah di depan kamera</span>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="text-sm font-bold text-slate-800">{currentUser.name} ({nim})</div>
          <div className="flex items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Status Biometrik:</span>
            <StatusPill status={statusWajah} />
          </div>
        </div>

        {!record?.faceRegistered && (
          <p className="text-xs text-amber-700">Wajah belum didaftarkan. Mulai scan untuk mengirim hasilnya ke admin.</p>
        )}
        {record?.faceRegistered && statusWajah === 'Menunggu' && (
          <p className="text-xs text-amber-700">Hasil scan sudah diterima dan menunggu keputusan admin.</p>
        )}
        {statusWajah === 'Ditolak' && (
          <p className="text-xs text-rose-700">Pendaftaran ditolak. Silakan scan ulang dan kirim untuk ditinjau kembali.</p>
        )}
        {statusWajah === 'Terverifikasi' && (
          <p className={`text-xs ${needsDescriptorUpgrade ? 'text-blue-700' : 'text-emerald-700'}`}>
            {needsDescriptorUpgrade
              ? 'Wajah Anda sudah disetujui admin. Sistem akan mencoba mengaktifkan template dari foto yang sama saat membuka Absensi. Anda juga dapat memindai ulang untuk meminta persetujuan admin.'
              : 'Wajah Anda sudah disetujui dan dapat digunakan untuk absensi. Jika mendaftar ulang, hasil scan akan dikirim ke admin; absensi wajah dapat digunakan kembali setelah disetujui.'}
          </p>
        )}

        {canSubmitRegistration && (
          <div className="flex flex-wrap justify-center gap-2">
          <button
              type="button"
              onClick={handleAction}
              disabled={isSubmitting || isCapturing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E7CF6] hover:bg-[#1D6CE0] text-white text-xs font-semibold shadow-2xs"
            >
              <Camera className="w-4 h-4" />
              <span>{isCapturing ? 'Memindai...' : isSubmitting ? 'Mengirim...' : actionLabel}</span>
            </button>
            {cameraStream && (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold"
              >
                Batal
              </button>
            )}
            {capturedPhoto && (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                Scan ulang
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
