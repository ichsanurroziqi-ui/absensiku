import { HARI_INDONESIA, BULAN_PANJANG } from '../data/initialData';

/* ============================================================================
 * FUNGSI BANTUAN WAKTU WIB & HAVERSINE GPS
 * ============================================================================ */
export function getWibDateParts(dateObj = new Date()) {
  const utcMs = dateObj.getTime() + dateObj.getTimezoneOffset() * 60000;
  const wibDate = new Date(utcMs + 7 * 3600000);

  const dayName = HARI_INDONESIA[wibDate.getDay()];
  const dayNum = wibDate.getDate();
  const dayPadded = String(dayNum).padStart(2, '0');
  const monthIdx = wibDate.getMonth();
  const monthPadded = String(monthIdx + 1).padStart(2, '0');
  const year = wibDate.getFullYear();
  const hours = String(wibDate.getHours()).padStart(2, '0');
  const minutes = String(wibDate.getMinutes()).padStart(2, '0');
  const seconds = String(wibDate.getSeconds()).padStart(2, '0');

  return {
    dayName,
    dayNum,
    dayPadded,
    monthPadded,
    monthLong: BULAN_PANJANG[monthIdx],
    year,
    timeFull: `${hours}:${minutes}:${seconds}`,
    timeShort: `${hours}:${minutes}`,
    shortSlashDate: `${dayPadded}/${monthPadded}`,
    fullDateLabel: `${dayName}, ${dayNum} ${BULAN_PANJANG[monthIdx]} ${year}`
  };
}

export function hitungJarakHaversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
