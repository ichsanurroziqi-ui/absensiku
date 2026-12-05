import React, { useEffect, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { MYSQL_SCHEMA_TABLES } from '../../data/initialData';
import { apiRequest } from '../../utils/api';

/* ============================================================================
 * MATA KULIAH, JADWAL & DATABASE MYSQL (ADMIN)
 * ============================================================================ */
export default function AdminMataKuliahSemester({
  mataKuliahList,
  setMataKuliahList,
  jadwalList,
  setJadwalList,
  setAbsensiList,
  lokasiList,
  setLokasiList,
  showNotification,
  adminToken
}) {
  const [selectedSemester, setSelectedSemester] = useState(4);
  const [activeTab, setActiveTab] = useState('mk'); // 'mk' | 'jadwal' | 'lokasi' | 'mysql'
  const [newMk, setNewMk] = useState({ kode: '', nama: '', sks: 3, semester: 4, dosen: '' });
  const [newSchedule, setNewSchedule] = useState({ idMk: '', kelas: `TI-${selectedSemester}A`, hari: 'Senin', jamMulai: '07:30', jamSelesai: '09:10', ruang: '' });
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [locationDraft, setLocationDraft] = useState(lokasiList[0] || null);
  const [locationDirty, setLocationDirty] = useState(false);
  const [locationSaving, setLocationSaving] = useState(false);

  useEffect(() => {
    if (!locationDirty) setLocationDraft(lokasiList[0] || null);
  }, [lokasiList, locationDirty]);

  const updateLocationDraft = (location, changes) => {
    setLocationDraft((prev) => ({ ...(prev?.id === location.id ? prev : location), ...changes }));
    setLocationDirty(true);
  };

  const saveLocation = async (location) => {
    const draft = locationDraft?.id === location.id ? locationDraft : location;
    setLocationSaving(true);
    try {
      await apiRequest(`/admin/locations/${encodeURIComponent(location.id)}`, {
        method: 'PUT', token: adminToken,
        body: { nama: draft.nama, lat: draft.lat, lng: draft.lng, radius: draft.radius }
      });
      setLokasiList((prev) => prev.map((item) => item.id === location.id ? draft : item));
      setLocationDirty(false);
      showNotification('Titik koordinat kampus berhasil disimpan ke database');
    } catch (error) {
      showNotification(error.message || 'Lokasi kampus gagal disimpan.', 'error');
    } finally {
      setLocationSaving(false);
    }
  };

  const useCurrentLocation = (location) => {
    if (!navigator.geolocation) {
      showNotification('Browser tidak mendukung akses lokasi.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => updateLocationDraft(location, { lat: Number(coords.latitude.toFixed(7)), lng: Number(coords.longitude.toFixed(7)) }),
      () => showNotification('Lokasi perangkat tidak dapat dibaca. Izinkan akses lokasi lalu coba lagi.', 'error'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const filteredMk = mataKuliahList.filter((mk) => mk.semester === Number(selectedSemester));
  const filteredJadwal = jadwalList.filter((j) => j.kelas.startsWith(`TI-${selectedSemester}`));
  const coursesForSemester = mataKuliahList.filter((mk) => Number(mk.semester) === Number(selectedSemester));

  useEffect(() => {
    setNewSchedule((prev) => ({
      ...prev,
      idMk: coursesForSemester.some((course) => String(course.id) === String(prev.idMk))
        ? prev.idMk : String(coursesForSemester[0]?.id || ''),
      kelas: `TI-${selectedSemester}A`
    }));
  }, [selectedSemester, mataKuliahList]);

  const handleSaveSchedule = async (event) => {
    event.preventDefault();
    const course = coursesForSemester.find((item) => String(item.id) === String(newSchedule.idMk));
    if (!course) {
      showNotification(`Tambahkan mata kuliah Semester ${selectedSemester} terlebih dahulu.`, 'error');
      return;
    }
    if (!newSchedule.ruang.trim()) {
      showNotification('Ruang kuliah wajib diisi.', 'error');
      return;
    }
    if (!newSchedule.jamMulai || !newSchedule.jamSelesai || newSchedule.jamSelesai <= newSchedule.jamMulai) {
      showNotification('Jam selesai harus lebih akhir dari jam mulai.', 'error');
      return;
    }
    const jam = `${newSchedule.jamMulai}-${newSchedule.jamSelesai}`;
    setScheduleSaving(true);
    try {
      const isEditing = editingScheduleId !== null;
      const result = await apiRequest(isEditing ? `/admin/schedules/${encodeURIComponent(editingScheduleId)}` : '/admin/schedules', {
        method: isEditing ? 'PUT' : 'POST', token: adminToken,
        body: { idMk: course.id, kelas: newSchedule.kelas, hari: newSchedule.hari, jam, ruang: newSchedule.ruang.trim() }
      });
      const savedSchedule = {
        id: isEditing ? editingScheduleId : result.id, kode: course.kode, mk: course.nama,
        kelas: newSchedule.kelas, hari: newSchedule.hari, jam, ruang: newSchedule.ruang.trim(), dosen: course.dosen
      };
      setJadwalList((prev) => {
        const next = isEditing
          ? prev.map((item) => item.id === editingScheduleId ? savedSchedule : item)
          : [...prev, savedSchedule];
        return next.sort((a, b) => ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].indexOf(a.hari) - ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].indexOf(b.hari) || a.jam.localeCompare(b.jam));
      });
      setEditingScheduleId(null);
      setNewSchedule((prev) => ({ ...prev, ruang: '' }));
      showNotification(`Jadwal ${course.nama} berhasil ${isEditing ? 'diperbarui' : 'disimpan'} dan disinkronkan ke mahasiswa.`);
    } catch (error) {
      showNotification(error.message || 'Jadwal gagal disimpan.', 'error');
    } finally {
      setScheduleSaving(false);
    }
  };

  const startEditSchedule = (schedule) => {
    const course = mataKuliahList.find((item) => item.kode === schedule.kode);
    const [jamMulai, jamSelesai] = (schedule.jam || '').split('-');
    if (!course || !jamMulai || !jamSelesai) {
      showNotification('Data jadwal tidak lengkap dan tidak dapat diubah.', 'error');
      return;
    }
    setEditingScheduleId(schedule.id);
    setNewSchedule({ idMk: String(course.id), kelas: schedule.kelas, hari: schedule.hari, jamMulai, jamSelesai, ruang: schedule.ruang || '' });
  };

  const cancelEditSchedule = () => {
    setEditingScheduleId(null);
    setNewSchedule({ idMk: String(coursesForSemester[0]?.id || ''), kelas: `TI-${selectedSemester}A`, hari: 'Senin', jamMulai: '07:30', jamSelesai: '09:10', ruang: '' });
  };

  const handleDeleteSchedule = async (schedule) => {
    try {
      await apiRequest(`/admin/schedules/${encodeURIComponent(schedule.id)}`, { method: 'DELETE', token: adminToken });
      setJadwalList((prev) => prev.filter((item) => item.id !== schedule.id));
      if (editingScheduleId === schedule.id) cancelEditSchedule();
      showNotification('Jadwal dihapus dan perubahan akan tersinkron ke mahasiswa.', 'info');
    } catch (error) {
      showNotification(error.message || 'Jadwal gagal dihapus.', 'error');
    }
  };

  const handleAddMk = async (e) => {
    e.preventDefault();
    const kode = newMk.kode.trim().toUpperCase();
    const nama = newMk.nama.trim();
    const sks = Number(newMk.sks);
    if (!kode || !nama) {
      showNotification('Kode dan nama mata kuliah wajib diisi', 'error');
      return;
    }
    if (!Number.isInteger(sks) || sks < 1 || sks > 6) {
      showNotification('SKS harus berupa angka bulat antara 1 sampai 6', 'error');
      return;
    }
    if (mataKuliahList.some((mk) => mk.kode.toLowerCase() === kode.toLowerCase())) {
      showNotification('Kode mata kuliah sudah digunakan', 'error');
      return;
    }
    setSaving(true);
    try {
      const course = { kode, nama, sks, semester: Number(selectedSemester), dosen: newMk.dosen.trim() || 'Dosen Pengampu TI' };
      const result = await apiRequest('/admin/courses', { method: 'POST', token: adminToken, body: course });
      setMataKuliahList((prev) => [result.course, ...prev.filter((item) => item.id !== result.course.id)]);
      setNewMk({ kode: '', nama: '', sks: 3, semester: selectedSemester, dosen: '' });
      showNotification(`Mata kuliah tersimpan di database Semester ${selectedSemester}`);
    } catch (error) {
      showNotification(error.message || 'Mata kuliah gagal disimpan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMk = async (mk) => {
    try {
      await apiRequest(`/admin/courses/${encodeURIComponent(mk.id)}`, { method: 'DELETE', token: adminToken });
    setMataKuliahList((prev) => prev.filter((item) => item.id !== mk.id));
    setJadwalList((prev) => prev.filter((item) => item.kode !== mk.kode));
    setAbsensiList((prev) => prev.filter((item) => item.mk !== mk.nama && item.mk !== mk.kode));
      showNotification(`Mata kuliah ${mk.nama}, jadwal, dan absensinya dihapus`, 'info');
    } catch (error) {
      showNotification(error.message || 'Mata kuliah gagal dihapus.', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B]">Mata Kuliah, Jadwal & Database</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kurikulum Teknik Informatika Semester 1 - 8 &bull; Konfigurasi Geofencing & Skema MySQL
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-slate-200/80 text-xs">
          {[
            { id: 'mk', label: 'Mata Kuliah' },
            { id: 'jadwal', label: 'Jadwal Kelas' },
            { id: 'lokasi', label: 'Lokasi GPS' },
            { id: 'mysql', label: 'Skema MySQL' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                activeTab === tab.id ? 'bg-[#2E7CF6] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pilihan Semester 1 - 8 */}
      {(activeTab === 'mk' || activeTab === 'jadwal') && (
        <div className="flex flex-wrap items-center gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((smt) => (
            <button
              key={smt}
              type="button"
              onClick={() => { setSelectedSemester(smt); setEditingScheduleId(null); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                selectedSemester === smt
                  ? 'bg-[#1E293B] text-white border-[#1E293B]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Semester {smt}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'mk' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200/80 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Daftar Mata Kuliah Teknik Informatika - Semester {selectedSemester}
              </span>
              <span className="text-[11px] font-semibold text-[#2E7CF6]">
                {filteredMk.length} Mata Kuliah
              </span>
            </div>
            <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold">
                  <th className="py-2.5 px-4">Kode</th>
                  <th className="py-2.5 px-4">Mata Kuliah</th>
                  <th className="py-2.5 px-4">SKS</th>
                  <th className="py-2.5 px-4">Dosen Pengampu</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMk.map((mk) => (
                  <tr key={mk.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#2E7CF6]">{mk.kode}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{mk.nama}</td>
                    <td className="py-3 px-4 text-slate-600">{mk.sks} SKS</td>
                    <td className="py-3 px-4 text-slate-600">{mk.dosen}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteMk(mk)}
                        aria-label={`Hapus mata kuliah ${mk.nama}`}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>

          <form
            onSubmit={handleAddMk}
            className="lg:col-span-4 bg-white rounded-xl border border-slate-200/80 p-4 space-y-3 text-xs h-fit"
          >
            <h3 className="font-bold text-slate-800">Tambah MK Semester {selectedSemester}</h3>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Kode MK</label>
              <input
                type="text"
                required
                value={newMk.kode}
                onChange={(e) => setNewMk({ ...newMk, kode: e.target.value })}
                placeholder={`TI${selectedSemester}05`}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Nama Mata Kuliah</label>
              <input
                type="text"
                required
                value={newMk.nama}
                onChange={(e) => setNewMk({ ...newMk, nama: e.target.value })}
                placeholder="Nama mata kuliah baru"
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Dosen Pengampu</label>
              <input
                type="text"
                value={newMk.dosen}
                onChange={(e) => setNewMk({ ...newMk, dosen: e.target.value })}
                placeholder="Nama dosen"
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Jumlah SKS</label>
              <select
                value={newMk.sks}
                onChange={(e) => setNewMk({ ...newMk, sks: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                {[1, 2, 3, 4, 5, 6].map((sks) => <option key={sks} value={sks}>{sks} SKS</option>)}
              </select>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2 rounded-lg bg-[#2E7CF6] text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Mata Kuliah'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'jadwal' && (
        <div className="space-y-4">
        <form onSubmit={handleSaveSchedule} className="bg-white rounded-xl border border-slate-200/80 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mata Kuliah</label>
            <select value={newSchedule.idMk} onChange={(event) => setNewSchedule((prev) => ({ ...prev, idMk: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs" required>
              <option value="">Pilih mata kuliah</option>
              {coursesForSemester.map((course) => <option key={course.id} value={course.id}>{course.kode} · {course.nama}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kelas</label>
            <select value={newSchedule.kelas} onChange={(event) => setNewSchedule((prev) => ({ ...prev, kelas: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs">
              {['A','B','C'].map((group) => <option key={group} value={`TI-${selectedSemester}${group}`}>TI-{selectedSemester}{group}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Hari</label>
            <select value={newSchedule.hari} onChange={(event) => setNewSchedule((prev) => ({ ...prev, hari: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs">
              {['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].map((day) => <option key={day}>{day}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Mulai</label>
            <input type="time" value={newSchedule.jamMulai} onChange={(event) => setNewSchedule((prev) => ({ ...prev, jamMulai: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs" required />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Selesai</label>
            <input type="time" value={newSchedule.jamSelesai} onChange={(event) => setNewSchedule((prev) => ({ ...prev, jamSelesai: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs" required />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Ruang</label>
            <input value={newSchedule.ruang} onChange={(event) => setNewSchedule((prev) => ({ ...prev, ruang: event.target.value }))} placeholder="R.401" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs" required />
          </div>
          <div className="sm:col-span-2 lg:col-span-7 flex flex-wrap justify-end gap-2">
          {editingScheduleId !== null && <button type="button" onClick={cancelEditSchedule} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"><X size={14} /> Batal</button>}
          <button disabled={scheduleSaving || !coursesForSemester.length} className="rounded-lg bg-[#2E7CF6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            {scheduleSaving ? 'Menyimpan...' : editingScheduleId !== null ? 'Simpan Perubahan' : 'Tambah Jadwal'}
          </button>
          </div>
        </form>
        <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-700">
            Jadwal Perkuliahan Semester {selectedSemester} (waktu ditampilkan dari mulai sampai selesai)
          </div>
          <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold">
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Hari</th>
                <th className="py-3 px-4">Jam (WIB)</th>
                <th className="py-3 px-4">Mata Kuliah</th>
                <th className="py-3 px-4">Ruang</th>
                <th className="py-3 px-4">Dosen</th>
                <th className="py-3 px-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredJadwal.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 px-4 text-center text-slate-400">
                    Belum ada jadwal pada semester ini. Tambahkan jadwal agar tampil di akun mahasiswa.
                  </td>
                </tr>
              ) : (
                filteredJadwal.map((j) => (
                  <tr key={j.id}>
                    <td className="py-3 px-4 font-bold text-[#2E7CF6]">{j.kelas}</td>
                    <td className="py-3 px-4 font-medium text-slate-700">{j.hari}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{j.jam}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{j.mk}</td>
                    <td className="py-3 px-4 text-slate-600">{j.ruang}</td>
                    <td className="py-3 px-4 text-slate-600">{j.dosen}</td>
                    <td className="py-3 px-4"><div className="flex items-center gap-2">
                      <button type="button" onClick={() => startEditSchedule(j)} className="text-blue-600 hover:text-blue-700" aria-label={`Ubah jadwal ${j.mk} ${j.kelas}`}><Pencil size={15} /></button>
                      <button type="button" onClick={() => handleDeleteSchedule(j)} className="text-rose-600 hover:text-rose-700" aria-label={`Hapus jadwal ${j.mk} ${j.kelas}`}><Trash2 size={15} /></button>
                    </div></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </div>
        </div>
      )}

      {activeTab === 'lokasi' && (
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-4 max-w-xl text-xs">
          <h3 className="text-sm font-bold text-slate-800">Titik Pusat Geofencing Kampus</h3>
          {lokasiList.map((lok) => (
            <div key={lok.id} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Nama Lokasi</label>
                <input
                  type="text"
                  value={locationDraft?.id === lok.id ? locationDraft.nama : lok.nama}
                  onChange={(e) => updateLocationDraft(lok, { nama: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={locationDraft?.id === lok.id ? locationDraft.lat : lok.lat}
                    onChange={(e) => updateLocationDraft(lok, { lat: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={locationDraft?.id === lok.id ? locationDraft.lng : lok.lng}
                    onChange={(e) => updateLocationDraft(lok, { lng: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Radius (m)</label>
                  <input
                    type="number"
                    value={locationDraft?.id === lok.id ? locationDraft.radius : lok.radius}
                    onChange={(e) => updateLocationDraft(lok, { radius: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => useCurrentLocation(lok)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Ambil Lokasi Perangkat
                </button>
                <button
                  type="button"
                  disabled={locationSaving}
                  onClick={() => saveLocation(lok)}
                  className="px-4 py-2 rounded-lg bg-[#2E7CF6] text-white font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {locationSaving ? 'Menyimpan...' : 'Simpan Titik GPS'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'mysql' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MYSQL_SCHEMA_TABLES.map((tbl) => (
            <div key={tbl.name} className="bg-white rounded-xl border border-slate-200/80 overflow-hidden text-xs">
              <div className="px-4 py-3 bg-[#1E293B] text-white flex items-center justify-between">
                <span className="font-mono font-bold">{tbl.name}</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700">{tbl.engine}</span>
              </div>
              <p className="px-4 py-2 text-[11px] text-slate-500 border-b border-slate-100">{tbl.description}</p>
              <div className="divide-y divide-slate-100">
                {tbl.columns.map((col) => (
                  <div key={col.field} className="px-4 py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-slate-800">{col.field}</span>
                      {col.key && (
                        <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-[#2E7CF6]">
                          {col.key}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{col.type}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
