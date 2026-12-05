export async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...options.headers
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
  } catch {
    throw new Error('Server database tidak tersambung. Pastikan backend AbsensiKu sedang berjalan.');
  }

  const contentType = response.headers.get('content-type') || '';
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (!result.error && !contentType.includes('application/json')) {
      throw new Error('Server AbsensiKu tidak aktif atau gagal terhubung ke database. Aktifkan MySQL di XAMPP, lalu jalankan kembali npm run server.');
    }
    throw new Error(result.error || `Permintaan ke server gagal (HTTP ${response.status}).`);
  }
  return result;
}
