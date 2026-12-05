import React from 'react';

export default function StatusPill({ status }) {
  const styles = {
    Hadir: 'bg-emerald-100 text-emerald-700',
    Terlambat: 'bg-amber-100 text-amber-800',
    Aktif: 'bg-emerald-100 text-emerald-700',
    Disetujui: 'bg-emerald-100 text-emerald-700',
    Terverifikasi: 'bg-emerald-100 text-emerald-700',
    'Dalam area': 'bg-emerald-100 text-emerald-700',
    Cocok: 'bg-emerald-100 text-emerald-700',
    Izin: 'bg-amber-100 text-amber-700',
    Menunggu: 'bg-amber-100 text-amber-700',
    Sakit: 'bg-blue-100 text-blue-700',
    Alpha: 'bg-rose-100 text-rose-700',
    Ditolak: 'bg-rose-100 text-rose-700',
    'Di luar area': 'bg-rose-100 text-rose-700',
    'Tidak cocok': 'bg-rose-100 text-rose-700'
  };
  const cls = styles[status] || 'bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
}
