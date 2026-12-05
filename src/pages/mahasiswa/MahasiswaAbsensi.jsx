import React, { useState, useEffect, useRef } from 'react';
import {
  ScanFace,
  CheckCircle2,
  Info,
  MapPin,
  Camera
} from 'lucide-react';
import { getWibDateParts, hitungJarakHaversine } from '../../utils/helpers';
import StatusPill from '../../components/StatusPill';
import { apiRequest } from '../../utils/api';
import { activateApprovedFaceTemplate, createFaceDescriptor } from '../../utils/faceRecognition';

/* ============================================================================
 * ABSENSI MAHASISWA (GPS REAL-TIME + VERIFIKASI WAJAH + SIMULASI TELAT)
 * ============================================================================ */
export default function MahasiswaAbsensi({
  currentUser,
  wibTime,
  jadwalList,
  lokasiList,
  mahasiswaList,
  setMahasiswaList,
  absensiList,
  setAbsensiList,
  ambangWajah,
  setActivePage,
  showNotification
}) {
  const lokasiKampus = lokasiList[0];
  const [gpsStatus, setGpsStatus] = useState({
    valid: false,
    distance: null,
    radius: lokasiList[0]?.radius ?? 0,
    usingLive: false,
    detecting: false,
    userLat: null,
    userLng: null,
    accuracy: null,
    liveAddress: '',
    lastUpdatedWib: '',
    campusLat: lokasiKampus?.lat ?? null,
    campusLng: lokasiKampus?.lng ?? null
  });
  const [faceMatch, setFaceMatch] = useState({ valid: false, score: 0, cameraActive: false, scanned: false });
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const [faceScanPhoto, setFaceScanPhoto] = useState('');
  const [approvedTemplateState, setApprovedTemplateState] = useState('idle');
  const [approvedTemplateRetry, setApprovedTemplateRetry] = useState(0);
  const [showVerificationDetails, setShowVerificationDetails] = useState(false);
  const lastGeocodedRef = useRef({ lat: null, lng: null });

  const currentMhsRecord = mahasiswaList.find((m) => m.nim === currentUser.nim);
  const hasRegisteredFace = currentMhsRecord?.faceRegistered === true
    && (currentMhsRecord?.hasFaceDescriptor === true || approvedTemplateState === 'ready')
    && currentMhsRecord?.wajah === 'Terverifikasi';

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (currentMhsRecord?.hasFaceDescriptor) {
      setApprovedTemplateState('ready');
      return undefined;
    }
    if (currentMhsRecord?.wajah !== 'Terverifikasi' || !currentMhsRecord.faceRegistered
      || !currentMhsRecord.facePhoto || !currentUser.apiToken) return undefined;
    let active = true;
    setApprovedTemplateState('upgrading');
    activateApprovedFaceTemplate(currentMhsRecord.facePhoto, currentUser.apiToken)
      .then(() => {
        if (!active) return;
        setApprovedTemplateState('ready');
        setMahasiswaList((prev) => prev.map((student) => student.nim === currentUser.nim
          ? { ...student, hasFaceDescriptor: true, faceRegistered: true, wajah: 'Terverifikasi' }
          : student));
      })
      .catch((error) => {
        if (!active) return;
        setApprovedTemplateState('error');
        showNotification(error.message || 'Template dari wajah yang disetujui belum dapat diaktifkan.', 'error');
      });
    return () => { active = false; };
  }, [currentMhsRecord?.hasFaceDescriptor, currentMhsRecord?.wajah, currentMhsRecord?.faceRegistered,
    currentMhsRecord?.facePhoto, currentUser.apiToken, currentUser.nim, setMahasiswaList, approvedTemplateRetry]);

  const jadwalHariIni =
    jadwalList.find((j) => j.kelas === (currentUser.kelas || 'TI-4A') && j.hari === wibTime.dayName);
  const [jamMulaiKelas, jamSelesaiKelas] = (jadwalHariIni?.jam || '07:30-09:10').split('-');
  const clockParts = wibTime.timeFull.split(':').map(Number);
  const currentSeconds = clockParts[0] * 3600 + clockParts[1] * 60 + clockParts[2];
  const [startHour, startMinute] = jamMulaiKelas.split(':').map(Number);
  const [endHour, endMinute] = jamSelesaiKelas.split(':').map(Number);
  const startSeconds = startHour * 3600 + startMinute * 60;
  const endSeconds = endHour * 3600 + endMinute * 60;
  const isLateWindow = currentSeconds > startSeconds + 15 * 60 && currentSeconds < endSeconds;
  const sessionEnded = Boolean(jadwalHariIni) && currentSeconds >= endSeconds;

  const todaySlash = wibTime.shortSlashDate;
  const todayIso = `${wibTime.year}-${wibTime.monthPadded}-${wibTime.dayPadded}`;
  const mkAktif = jadwalHariIni?.mk || 'Sistem Operasi';
  const absensiSesiHariIni = absensiList.filter(
    (row) => row.nim === currentUser.nim && row.isoDate === todayIso && row.mk === mkAktif
  );
  const sudahMasuk = absensiSesiHariIni.some((row) => row.masuk !== '-');
  const sudahPulang = absensiSesiHariIni.some((row) => row.pulang !== '-');

  const fetchRealAddress = async (lat, lng) => {
    const prev = lastGeocodedRef.current;
    if (prev.lat !== null && hitungJarakHaversine(prev.lat, prev.lng, lat, lng) < 35) return;
    lastGeocodedRef.current = { lat, lng };
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data.address || {};
      const bagian = [
        addr.road || addr.suburb || addr.village,
        addr.city_district || addr.district,
        addr.city || addr.regency || addr.town
      ].filter(Boolean);
      const label = bagian.length > 0 ? bagian.join(', ') : data.display_name?.split(',').slice(0, 3).join(',');
      if (label) {
        setGpsStatus((p) => ({ ...p, liveAddress: label }));
      }
    } catch {
      // Abaikan jika jaringan geocoding dibatasi
    }
  };

  useEffect(() => {
    setGpsStatus((prev) => ({
      ...prev,
      campusLat: lokasiKampus?.lat ?? null,
      campusLng: lokasiKampus?.lng ?? null,
      radius: lokasiKampus?.radius ?? 0,
      valid: false
    }));
  }, [lokasiKampus?.lat, lokasiKampus?.lng, lokasiKampus?.radius]);

  useEffect(() => {
    if (!navigator.geolocation) {
      return;
    }
    setGpsStatus((prev) => ({ ...prev, detecting: true }));

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const nowStr = getWibDateParts(new Date()).timeFull;
        setGpsStatus((prev) => {
          const jarak = prev.campusLat === null || prev.campusLng === null
            ? Infinity
            : hitungJarakHaversine(latitude, longitude, prev.campusLat, prev.campusLng);
          return {
            ...prev,
            valid: jarak <= prev.radius,
            distance: Number.isFinite(jarak) ? jarak : null,
            usingLive: true,
            detecting: false,
            userLat: latitude,
            userLng: longitude,
            accuracy: Math.round(accuracy || 0),
            lastUpdatedWib: nowStr
          };
        });
        fetchRealAddress(latitude, longitude);
      },
      () => {
        setGpsStatus((prev) => ({ ...prev, valid: false, usingLive: false, detecting: false, userLat: null, userLng: null }));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  const handleDetectRealGps = () => {
    if (!navigator.geolocation) {
      showNotification('Browser tidak mendukung Geolocation API', 'error');
      return;
    }
    setGpsStatus((prev) => ({ ...prev, detecting: true }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const nowStr = getWibDateParts(new Date()).timeFull;
        setGpsStatus((prev) => {
          const jarak = prev.campusLat === null || prev.campusLng === null
            ? Infinity
            : hitungJarakHaversine(latitude, longitude, prev.campusLat, prev.campusLng);
          return {
            ...prev,
            valid: jarak <= prev.radius,
            distance: Number.isFinite(jarak) ? jarak : null,
            usingLive: true,
            detecting: false,
            userLat: latitude,
            userLng: longitude,
            accuracy: Math.round(accuracy || 0),
            lastUpdatedWib: nowStr
          };
        });
        fetchRealAddress(latitude, longitude);
        showNotification(`Lokasi GPS real-time diperbarui (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`);
      },
      () => {
        setGpsStatus((prev) => ({ ...prev, valid: false, usingLive: false, detecting: false, userLat: null, userLng: null }));
        showNotification('Izin lokasi browser belum aktif', 'error');
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
  };

  const stopFaceCamera = () => {
    const stream = cameraStreamRef.current || videoRef.current?.srcObject;
    stream?.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    cameraStreamRef.current = null;
    setFaceMatch((prev) => ({ ...prev, cameraActive: false }));
  };

  const handleToggleCamera = async () => {
    if (!hasRegisteredFace) {
      showNotification(
        currentMhsRecord?.wajah === 'Ditolak'
          ? 'Pendaftaran wajah ditolak. Silakan daftar ulang sebelum menggunakan absensi wajah.'
          : 'Absensi wajah tersedia setelah pendaftaran wajah disetujui admin.',
        'error'
      );
      setActivePage('wajah');
      return;
    }
    if (faceMatch.cameraActive) {
      stopFaceCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showNotification('Browser tidak mendukung kamera. Gunakan browser dengan izin kamera aktif.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      cameraStreamRef.current = stream;
      setFaceScanPhoto('');
      setFaceMatch((prev) => ({ ...prev, cameraActive: true, scanned: false, score: 0, valid: false }));
      requestAnimationFrame(() => {
        if (videoRef.current && cameraStreamRef.current === stream) videoRef.current.srcObject = stream;
      });
    } catch {
      showNotification('Kamera tidak dapat dibuka. Izinkan akses kamera lalu coba lagi.', 'error');
    }
  };

  const handleAbsenMasuk = async (metode = 'wajah') => {
    if (!jadwalHariIni?.id) {
      showNotification('Jadwal untuk kelas Anda belum tersedia. Hubungi admin untuk menambahkan jadwal kuliah.', 'error');
      return;
    }
    if (sessionEnded) {
      showNotification('Waktu mata kuliah sudah selesai. Hubungi admin jika Anda hadir agar absensi dapat dikoreksi.', 'error');
      return;
    }
    if (metode === 'wajah' && !hasRegisteredFace) {
      if (approvedTemplateState === 'upgrading') {
        showNotification('Persetujuan wajah ditemukan. Template pengenalan sedang diaktifkan, tunggu sebentar.', 'info');
        return;
      }
      if (currentMhsRecord?.wajah === 'Terverifikasi') {
        setApprovedTemplateRetry((attempt) => attempt + 1);
        showNotification('Persetujuan wajah sudah ada. Mencoba mengaktifkan kembali template pencocokan.', 'info');
        return;
      }
      const message = currentMhsRecord?.wajah === 'Ditolak'
        ? 'Pendaftaran wajah ditolak. Daftarkan ulang wajah dan tunggu persetujuan admin untuk melakukan absensi wajah.'
              : currentMhsRecord?.wajah === 'Menunggu'
        ? 'Pendaftaran wajah sedang menunggu persetujuan admin. Absensi manual GPS tetap dapat digunakan.'
        : currentMhsRecord?.wajah === 'Terverifikasi' && approvedTemplateState === 'error'
        ? 'Persetujuan wajah sudah ada, tetapi template belum aktif. Coba muat ulang halaman atau daftarkan ulang wajah.'
        : 'Daftarkan wajah dan tunggu persetujuan admin sebelum melakukan absensi wajah.';
      showNotification(message, 'error');
      setActivePage('wajah');
      return;
    }
    if (metode === 'wajah' && !faceMatch.cameraActive) {
      setShowVerificationDetails(true);
      await handleToggleCamera();
      if (cameraStreamRef.current) {
        showNotification('Kamera dibuka. Posisikan wajah, lalu tekan Verifikasi & Absen Wajah.');
      }
      return;
    }
    let scoreWajah = 0;
    let faceDescriptor = null;
    if (metode === 'wajah') {
      const video = videoRef.current;
      if (!video?.videoWidth || !video?.videoHeight) {
        stopFaceCamera();
        showNotification('Kamera belum siap. Aktifkan kamera dan coba pindai kembali.', 'error');
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context) {
        stopFaceCamera();
        showNotification('Scan wajah gagal diproses. Silakan coba lagi.', 'error');
        return;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      try {
        faceDescriptor = await createFaceDescriptor(canvas);
        setFaceScanPhoto(canvas.toDataURL('image/jpeg', 0.82));
        setFaceMatch((prev) => ({ ...prev, scanned: false, valid: false, score: 0 }));
      } catch (error) {
        showNotification(error.message || 'Wajah tidak dapat dikenali. Silakan pindai ulang.', 'error');
        stopFaceCamera();
        return;
      }
      stopFaceCamera();
    }
    if (!gpsStatus.usingLive || gpsStatus.userLat === null || gpsStatus.userLng === null) {
      showNotification('Lokasi GPS perangkat belum berhasil didapatkan. Aktifkan izin lokasi lalu coba lagi.', 'error');
      return;
    }
    if (!gpsStatus.valid) {
      showNotification(`Absen ditolak: Jarak GPS (${gpsStatus.distance ?? 'tidak diketahui'} m) di luar radius lokasi kampus`, 'error');
      return;
    }
    if (metode === 'wajah' && !currentUser.apiToken) {
      showNotification('Verifikasi wajah memerlukan koneksi ke database. Login ulang setelah server aktif.', 'error');
      return;
    }

    let jamCatat = wibTime.timeShort;
    let statusKehadiran = isLateWindow ? 'Terlambat' : 'Hadir';
    let wajahText = metode === 'wajah' ? 'Memverifikasi...' : 'Manual';
    const tanggalLengkap = `${wibTime.dayNum} ${wibTime.monthLong} ${wibTime.year}`;
    const locLabel = gpsStatus.liveAddress
      ? ` • ${gpsStatus.liveAddress}`
      : gpsStatus.usingLive && gpsStatus.userLat !== null
      ? ` (${gpsStatus.userLat.toFixed(5)}, ${gpsStatus.userLng.toFixed(5)})`
      : '';

    let attendanceId = Date.now();
    if (currentUser.apiToken) {
      try {
        const saved = await apiRequest('/student/attendance', {
          method: 'POST', token: currentUser.apiToken,
          body: {
            idJadwal: jadwalHariIni?.id,
            tanggal: todayIso,
            jamMasuk: jamCatat,
            metode: metode === 'wajah' ? 'Wajah' : 'Manual GPS',
            latitude: gpsStatus.userLat,
            longitude: gpsStatus.userLng,
            faceDescriptor: metode === 'wajah' ? faceDescriptor : undefined,
            status: statusKehadiran
          }
        });
        attendanceId = saved.id;
        jamCatat = saved.jamMasuk || jamCatat;
        statusKehadiran = saved.status || statusKehadiran;
        scoreWajah = saved.similarity || 0;
        wajahText = metode === 'wajah' ? `${scoreWajah}%` : 'Manual';
        if (metode === 'wajah') setFaceMatch((prev) => ({ ...prev, scanned: true, valid: true, score: scoreWajah }));
      } catch (error) {
        const rejectedSimilarity = Number(error.message.match(/Kemiripan (\d+)%/)?.[1] || 0);
        if (metode === 'wajah' && rejectedSimilarity > 0) {
          setFaceMatch((prev) => ({ ...prev, scanned: true, valid: false, score: rejectedSimilarity }));
        }
        showNotification(error.message || 'Absensi gagal disimpan ke database.', 'error');
        return;
      }
    }

    setAbsensiList((prev) => [
      {
        id: attendanceId,
        jadwalId: jadwalHariIni?.id,
        tgl: todaySlash,
        tanggalFull: tanggalLengkap,
        isoDate: todayIso,
        nim: currentUser.nim,
        nama: currentUser.name,
        kelas: currentUser.kelas || 'TI-4A',
        mk: mkAktif,
        masuk: jamCatat,
        pulang: '-',
        gps: `${gpsStatus.distance} m${gpsStatus.usingLive ? ' (Live)' : ''}`,
        wajah: wajahText,
        status: statusKehadiran
      },
      ...prev
    ]);
    showNotification(
      statusKehadiran === 'Terlambat'
        ? `Absen tercatat TERLAMBAT pada ${jamCatat} WIB. Batas toleransi 15 menit dari ${jamMulaiKelas} WIB.`
        : metode === 'wajah'
        ? `Absen Wajah tercatat pada ${jamCatat} WIB (GPS ${gpsStatus.distance} m, Wajah ${scoreWajah}%)`
        : `Absen Manual GPS Real-Time tercatat pada ${jamCatat} WIB${locLabel}`,
      statusKehadiran === 'Terlambat' ? 'error' : 'success'
    );
    if (metode === 'manual' && !hasRegisteredFace) {
      setTimeout(() => setActivePage('wajah'), 600);
      showNotification('Absensi manual GPS berhasil. Silakan daftarkan wajah Anda sekarang.', 'info');
    }
  };

  const handleAbsenPulang = async () => {
    if (!sudahMasuk) {
      showNotification('Lakukan Absen Masuk terlebih dahulu sebelum Absen Pulang', 'error');
      return;
    }
    if (!sessionEnded) {
      showNotification(`Absen pulang baru dapat dilakukan setelah mata kuliah selesai pada ${jamSelesaiKelas} WIB.`, 'error');
      return;
    }
    let jamPulang = wibTime.timeShort;
    const attendanceItem = absensiSesiHariIni.find((item) => item.masuk !== '-');
    if (currentUser.apiToken && attendanceItem?.id) {
      try {
        const result = await apiRequest(`/student/attendance/${encodeURIComponent(attendanceItem.id)}/checkout`, {
          method: 'PATCH', token: currentUser.apiToken, body: { jamPulang }
        });
        jamPulang = result.jamPulang || jamPulang;
      } catch (error) {
        showNotification(error.message || 'Absen pulang gagal disimpan.', 'error');
        return;
      }
    }
    setAbsensiList((prev) =>
      prev.map((a) =>
        a.isoDate === todayIso && a.nim === currentUser.nim && a.mk === mkAktif
          ? { ...a, pulang: jamPulang }
          : a
      )
    );
    showNotification(`Absen Pulang berhasil dicatat pada ${jamPulang} WIB`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B]">Absensi</h1>
      </div>

      <section className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-8">
        <div className="text-center">
          <div className="font-mono text-5xl font-bold tracking-tight text-[#1E293B] sm:text-6xl">{wibTime.timeFull}</div>
          <p className="mt-2 text-sm text-slate-500">{wibTime.fullDateLabel}</p>
          {jadwalHariIni ? (
            <div className="mt-4 space-y-1">
              <p className="text-sm font-bold text-slate-800">{jadwalHariIni.mk}</p>
              <p className="text-xs text-slate-500">{currentUser.kelas} &bull; {jamMulaiKelas}–{jamSelesaiKelas} WIB</p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">Tidak ada jadwal kuliah untuk kelas Anda hari ini.</p>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={sudahMasuk || sessionEnded || !jadwalHariIni || (approvedTemplateState === 'upgrading' && currentMhsRecord?.wajah === 'Terverifikasi')}
            onClick={() => handleAbsenMasuk('wajah')}
            className="flex min-h-16 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Camera className="h-5 w-5" />
            <span>{sudahMasuk ? 'Sudah Absen Masuk' : faceMatch.cameraActive ? 'Verifikasi & Absen Wajah' : 'Absen Masuk'}</span>
          </button>
          <button
            type="button"
            disabled={!sudahMasuk || sudahPulang || !sessionEnded}
            onClick={handleAbsenPulang}
            className="flex min-h-16 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-5 w-5 text-slate-500" />
            <span>{sudahPulang ? 'Sudah Absen Pulang' : 'Absen Pulang'}</span>
          </button>
        </div>

        <div className={`mt-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${sessionEnded && !absensiSesiHariIni.length ? 'border-rose-200 bg-rose-50 text-rose-800' : isLateWindow && !sudahMasuk ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-blue-100 bg-blue-50 text-blue-800'}`}>
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {sessionEnded && !absensiSesiHariIni.length
              ? `Mata kuliah telah selesai. Sistem mencatat Alpha otomatis; hubungi admin jika ada kendala.`
              : isLateWindow && !sudahMasuk
              ? `Toleransi 15 menit terlewati. Anda masih dapat absen sampai ${jamSelesaiKelas} WIB dan status akan menjadi Terlambat.`
              : sudahMasuk && !sessionEnded
              ? `Absen masuk tercatat. Absen pulang tersedia setelah mata kuliah selesai pukul ${jamSelesaiKelas} WIB.`
              : sudahMasuk && sessionEnded
              ? `Mata kuliah selesai. Silakan lakukan absen pulang.`
              : jadwalHariIni
              ? `Silakan lakukan absen masuk untuk ${jadwalHariIni.mk} (${jamMulaiKelas}–${jamSelesaiKelas} WIB). Toleransi keterlambatan 15 menit.`
              : `Jadwal kuliah hari ini belum tersedia. Hubungi admin jika jadwal kelas Anda seharusnya ada.`}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
          <button type="button" disabled={sudahMasuk || sessionEnded || !jadwalHariIni} onClick={() => handleAbsenMasuk('manual')} className="font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-blue-700 disabled:opacity-50">
            Absen Manual GPS
          </button>
          <button type="button" onClick={() => setShowVerificationDetails((visible) => !visible)} className="font-semibold text-[#2E7CF6] underline decoration-blue-200 underline-offset-4 hover:text-blue-700">
            {showVerificationDetails ? 'Sembunyikan detail GPS & wajah' : 'Detail GPS & verifikasi wajah'}
          </button>
          <span className="text-slate-400">Status: {sudahMasuk ? absensiSesiHariIni.find((row) => row.masuk !== '-')?.status || 'Hadir' : sessionEnded ? 'Alpha' : isLateWindow ? 'Terlambat' : 'Aktif'}</span>
        </div>
      </section>

      {/* Baris Tengah: Lokasi GPS Real-Time & Verifikasi Wajah */}
      {showVerificationDetails && <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Kartu LOKASI GPS */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between mb-2.5 gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
              <MapPin className="w-4 h-4 text-[#2E7CF6]" />
              <span>LOKASI GPS REAL-TIME</span>
              {gpsStatus.usingLive && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold normal-case">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDetectRealGps}
                className="text-[11px] font-medium text-[#2E7CF6] hover:underline cursor-pointer"
              >
                {gpsStatus.detecting ? 'Melacak...' : 'Perbarui'}
              </button>
            </div>
          </div>

          <div className="relative h-48 rounded-xl border border-slate-200 overflow-hidden bg-[#EEF5E6] flex items-center justify-center">
            <svg viewBox="0 0 320 190" className="w-full h-full">
              <defs>
                <pattern id="mapGrid" width="22" height="22" patternUnits="userSpaceOnUse">
                  <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#DCE6D2" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="320" height="190" fill="url(#mapGrid)" />
              <circle
                cx="160"
                cy="95"
                r="58"
                fill="rgba(46, 124, 246, 0.14)"
                stroke="#2E7CF6"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <g transform="translate(160, 86)">
                <path
                  d="M0,-16 C-7,-16 -12,-11 -12,-4 C-12,5 0,15 0,15 C0,15 12,5 12,-4 C12,-11 7,-16 0,-16 Z"
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="2.5"
                />
                <circle cx="0" cy="-4" r="3.5" fill="#DC2626" />
              </g>
              <g
                transform={
                  gpsStatus.distance === 0
                    ? 'translate(160, 95)'
                    : gpsStatus.valid
                    ? 'translate(186, 114)'
                    : 'translate(265, 45)'
                }
              >
                <circle cx="0" cy="0" r="10" fill="rgba(46, 124, 246, 0.25)" />
                <circle cx="0" cy="0" r="7" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.5" />
                <circle cx="0" cy="0" r="4" fill="#2E7CF6" />
              </g>
            </svg>

            <div className="absolute bottom-2 left-2 right-2 bg-white/95 backdrop-blur-xs border border-slate-200/80 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-700 shadow-2xs space-y-0.5">
              {gpsStatus.liveAddress && (
                <div className="font-semibold text-slate-800 truncate">{gpsStatus.liveAddress}</div>
              )}
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-600">
                <span className="truncate">
                  {gpsStatus.usingLive && gpsStatus.userLat !== null
                    ? `${gpsStatus.userLat.toFixed(5)}, ${gpsStatus.userLng.toFixed(5)}`
                    : gpsStatus.campusLat !== null && gpsStatus.campusLng !== null
                    ? `${gpsStatus.campusLat.toFixed(5)}, ${gpsStatus.campusLng.toFixed(5)} (Lokasi kampus)`
                    : 'Lokasi kampus belum diatur'}
                </span>
                {gpsStatus.usingLive && gpsStatus.accuracy !== null && (
                  <span className="shrink-0 ml-2">&plusmn;{gpsStatus.accuracy} m</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <StatusPill status={gpsStatus.valid ? 'Dalam area' : 'Di luar area'} />
              <span className="text-slate-600 font-medium">
                {gpsStatus.distance} m (radius {gpsStatus.radius} m)
              </span>
            </div>
            {gpsStatus.lastUpdatedWib && (
              <span className="text-[10px] text-slate-400">Update {gpsStatus.lastUpdatedWib}</span>
            )}
          </div>
        </div>

        {/* Kartu VERIFIKASI WAJAH */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
              <ScanFace className="w-4 h-4 text-[#2E7CF6]" />
              <span>VERIFIKASI WAJAH</span>
            </span>
            <button
              type="button"
              onClick={hasRegisteredFace ? handleToggleCamera : () => setActivePage('wajah')}
              className="text-[11px] font-medium text-[#2E7CF6] hover:underline cursor-pointer"
            >
              {hasRegisteredFace ? (faceMatch.cameraActive ? 'Matikan Kamera' : 'Aktifkan Kamera') : 'Daftarkan Wajah'}
            </button>
          </div>

          <div className="relative h-48 rounded-xl border border-slate-200 overflow-hidden bg-slate-900 flex items-center justify-center">
            {faceMatch.cameraActive ? (
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            ) : faceScanPhoto ? (
              <img src={faceScanPhoto} alt="Hasil scan wajah absensi" className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-300">
                <div className="w-24 h-28 rounded-full border-2 border-dashed border-emerald-400 flex items-center justify-center">
                  <ScanFace className="w-10 h-10 text-emerald-400" />
                </div>
                <span className="text-[11px] mt-2 text-slate-400">Biometrik Wajah Siap Dipindai</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <StatusPill status={hasRegisteredFace
                ? faceMatch.scanned ? (faceMatch.valid ? 'Cocok' : 'Tidak cocok') : 'Siap Dipindai'
                : (currentMhsRecord?.wajah || 'Belum Terdaftar')} />
              {hasRegisteredFace && faceMatch.scanned && <span className="text-slate-600 font-medium">Kemiripan {faceMatch.score}%</span>}
            </div>
            <button
              type="button"
              onClick={() => setActivePage('wajah')}
              className="text-[11px] font-semibold text-[#2E7CF6] hover:underline cursor-pointer"
            >
              Atur Wajah
            </button>
          </div>
        </div>
      </div>}
    </div>
  );
}
