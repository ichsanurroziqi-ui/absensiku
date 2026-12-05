import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { INITIAL_MATA_KULIAH, INITIAL_JADWAL } from '../src/data/initialData.js';

const app = express();
const port = Number(process.env.API_PORT || 3001);
const adminEmail = (process.env.ADMIN_EMAIL || 'admin@kampus.ac.id').trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || '';
let adminPasswordHash = '';
const tokenSecret = process.env.API_TOKEN_SECRET || '';
const mysqlPort = Number(process.env.MYSQL_PORT || 3306);
const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: mysqlPort,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'db_absensiku',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
  ...(mysqlPort === 4000
    ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }
    : {})
});

app.use(cors({
  origin: process.env.APP_ORIGIN
    ? process.env.APP_ORIGIN.split(',').map((s) => s.trim())
    : true
}));
app.use(express.json({ limit: '3mb' }));

let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = initDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

app.use('/api', async (_req, _res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (error) {
    next(error);
  }
});

function createToken(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const signature = createHmac('sha256', tokenSecret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

function requireRole(role) {
  return (req, res, next) => {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token || !tokenSecret) return res.status(401).json({ error: 'Sesi tidak valid.' });
    const [body, signature] = token.split('.');
    if (!body || !signature) return res.status(401).json({ error: 'Sesi tidak valid.' });
    const expected = createHmac('sha256', tokenSecret).update(body).digest();
    let supplied;
    try {
      supplied = Buffer.from(signature, 'base64url');
    } catch {
      return res.status(401).json({ error: 'Sesi tidak valid.' });
    }
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ error: 'Sesi tidak valid.' });
    }
    try {
      const session = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (session.role !== role || session.exp < Date.now()) {
        return res.status(401).json({ error: 'Sesi sudah berakhir atau tidak memiliki akses.' });
      }
      req.auth = session;
      next();
    } catch {
      return res.status(401).json({ error: 'Sesi tidak valid.' });
    }
  };
}

const requireAdmin = requireRole('admin');
const requireStudent = requireRole('mahasiswa');
const isFaceSchemaMissing = (error) => error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR';

function validateStudentInput(data) {
  const nim = String(data.nim || '').trim();
  const nama = String(data.nama || '').trim();
  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.password || '');
  const semester = Number(data.semester);
  const kelas = String(data.kelas || '');
  const jk = data.jk;
  const invalid = (message) => Object.assign(new Error(message), { status: 400 });
  if (!nim || !nama || !email || !password) throw invalid('NIM, nama, email, dan password wajib diisi.');
  if (nim.length > 20 || !/^[\p{L}\p{N}._-]+$/u.test(nim)) throw invalid('NIM/username maksimal 20 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.');
  if (nama.length < 2 || nama.length > 100) throw invalid('Nama harus terdiri dari 2 sampai 100 karakter.');
  if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('Format email tidak valid atau melebihi 100 karakter.');
  if (password.length < 6) throw invalid('Password minimal 6 karakter.');
  if (Buffer.byteLength(password, 'utf8') > 72) throw invalid('Password maksimal 72 byte.');
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) throw invalid('Semester harus 1 sampai 8.');
  if (jk !== 'Laki-laki' && jk !== 'Perempuan') throw invalid('Jenis kelamin tidak valid.');
  if (kelas !== `TI-${semester}A` && kelas !== `TI-${semester}B` && kelas !== `TI-${semester}C`) {
    throw invalid('Kelas harus sesuai dengan semester.');
  }
  return { nim, nama, email, password, semester, kelas, jk };
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.get('/api/sync', (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token || !tokenSecret) return res.status(401).json({ error: 'Sesi tidak valid.' });
  const [body, signature] = token.split('.');
  try {
    if (!body || !signature) throw new Error('invalid token');
    const expected = createHmac('sha256', tokenSecret).update(body).digest();
    const supplied = Buffer.from(signature, 'base64url');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new Error('invalid token');
    const session = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!['admin', 'mahasiswa'].includes(session.role) || session.exp < Date.now()) throw new Error('expired token');
    req.auth = session;
  } catch {
    return res.status(401).json({ error: 'Sesi tidak valid atau sudah berakhir.' });
  }
  next();
}, async (req, res, next) => {
  try {
    const isAdmin = req.auth.role === 'admin';
    let students;
    try {
      [students] = await pool.execute(
        `SELECT m.id_mahasiswa AS id, m.nim, m.nama_lengkap AS nama, u.email,
                m.jenis_kelamin AS jk, m.prodi, m.kelas, m.semester,
                m.status_akademik AS status, f.id_biometric AS biometricId,
                f.status_verifikasi AS wajah, (f.face_photo IS NOT NULL) AS hasFacePhoto,
                (f.face_descriptor IS NOT NULL) AS hasFaceDescriptor
         FROM mahasiswa m JOIN users u ON u.id_user = m.id_user
         LEFT JOIN face_biometric f ON f.id_mahasiswa = m.id_mahasiswa
         ${isAdmin ? '' : 'WHERE m.id_user = ?'} ORDER BY m.nama_lengkap`,
        isAdmin ? [] : [req.auth.sub]
      );
    } catch (error) {
      if (!isFaceSchemaMissing(error)) throw error;
      [students] = await pool.execute(
        `SELECT m.id_mahasiswa AS id, m.nim, m.nama_lengkap AS nama, u.email,
                m.jenis_kelamin AS jk, m.prodi, m.kelas, m.semester,
                m.status_akademik AS status, NULL AS biometricId,
                'Menunggu' AS wajah, FALSE AS hasFacePhoto, FALSE AS hasFaceDescriptor
         FROM mahasiswa m JOIN users u ON u.id_user = m.id_user
         ${isAdmin ? '' : 'WHERE m.id_user = ?'} ORDER BY m.nama_lengkap`,
        isAdmin ? [] : [req.auth.sub]
      );
    }
    const [courses] = await pool.execute(
      `SELECT id_mk AS id, kode_mk AS kode, nama_mk AS nama, sks, semester,
              dosen_pengampu AS dosen FROM mata_kuliah ORDER BY semester, kode_mk`
    );
    const [schedules] = await pool.execute(
      `SELECT j.id_jadwal AS id, mk.kode_mk AS kode, mk.nama_mk AS mk, j.kelas, j.hari,
              CONCAT(TIME_FORMAT(j.jam_mulai, '%H:%i'), '-', TIME_FORMAT(j.jam_selesai, '%H:%i')) AS jam,
              j.ruang, mk.dosen_pengampu AS dosen
       FROM jadwal_kuliah j JOIN mata_kuliah mk ON mk.id_mk = j.id_mk
       ${isAdmin ? '' : 'JOIN mahasiswa sm ON sm.kelas = j.kelas WHERE sm.id_user = ?'}
       ORDER BY FIELD(j.hari,'Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'), j.jam_mulai`,
      isAdmin ? [] : [req.auth.sub]
    );
    const [locations] = await pool.execute(
      `SELECT id_lokasi AS id, nama_lokasi AS nama, latitude AS lat, longitude AS lng,
              radius_meter AS radius FROM lokasi_kampus WHERE aktif = TRUE ORDER BY id_lokasi`
    );
    const [attendance] = await pool.execute(
      `SELECT a.id_absensi AS id, a.id_jadwal AS jadwalId, m.nim, m.nama_lengkap AS nama,
              m.kelas, mk.nama_mk AS mk, DATE_FORMAT(a.tanggal,'%d/%m') AS tgl,
              DATE_FORMAT(a.tanggal,'%Y-%m-%d') AS isoDate,
              DATE_FORMAT(a.tanggal,'%d %M %Y') AS tanggalFull,
              COALESCE(TIME_FORMAT(a.jam_masuk,'%H:%i'),'-') AS masuk,
              COALESCE(TIME_FORMAT(a.jam_pulang,'%H:%i'),'-') AS pulang,
              CASE WHEN a.metode_absen = 'Admin' THEN 'Admin'
                   WHEN a.jarak_gps_meter IS NULL THEN '-' ELSE CONCAT(ROUND(a.jarak_gps_meter),' m') END AS gps,
              CASE WHEN a.skor_wajah IS NULL OR a.skor_wajah = 0 THEN '-'
                   ELSE CONCAT(ROUND(a.skor_wajah),'%') END AS wajah,
              a.status
       FROM absensi a JOIN mahasiswa m ON m.id_mahasiswa = a.id_mahasiswa
       JOIN jadwal_kuliah j ON j.id_jadwal = a.id_jadwal
       JOIN mata_kuliah mk ON mk.id_mk = j.id_mk
       ${isAdmin ? '' : 'WHERE m.id_user = ?'} ORDER BY a.tanggal DESC, a.id_absensi DESC`,
      isAdmin ? [] : [req.auth.sub]
    );
    const [leaves] = await pool.execute(
      `SELECT p.id_izin AS id, m.nim, m.nama_lengkap AS nama, m.kelas, p.jenis,
              DATE_FORMAT(p.tgl_mulai,'%Y-%m-%d') AS tglMulai,
              DATE_FORMAT(p.tgl_selesai,'%Y-%m-%d') AS tglSelesai, p.alasan, p.lampiran,
              COALESCE(p.status_validasi,'Menunggu') AS status
       FROM pengajuan_izin p JOIN mahasiswa m ON m.id_mahasiswa = p.id_mahasiswa
       ${isAdmin ? '' : 'WHERE m.id_user = ?'} ORDER BY p.diajukan_pada DESC`,
      isAdmin ? [] : [req.auth.sub]
    );
    res.json({
      students: students.map((student) => ({
        ...student,
        faceRegistered: Boolean(student.biometricId && student.hasFacePhoto),
        biometricId: student.biometricId || null,
        hasFaceDescriptor: Boolean(student.hasFaceDescriptor),
        wajah: student.wajah || 'Menunggu'
      })),
      courses, schedules, locations, attendance, leaves
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/students', requireAdmin, async (req, res, next) => {
  let connection;
  try {
    const student = validateStudentInput(req.body);
    const passwordHash = await bcrypt.hash(student.password, 12);
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [userResult] = await connection.execute(
      `INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, 'mahasiswa')`,
      [student.nim, student.email, passwordHash]
    );
    const [studentResult] = await connection.execute(
      `INSERT INTO mahasiswa (id_user, nim, nama_lengkap, jenis_kelamin, kelas, semester)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userResult.insertId, student.nim, student.nama, student.jk, student.kelas, student.semester]
    );
    await connection.commit();
    res.status(201).json({ student: {
      id: studentResult.insertId, nim: student.nim, nama: student.nama, email: student.email,
      jk: student.jk, prodi: 'Teknik Informatika', kelas: student.kelas, semester: student.semester,
      status: 'Aktif', faceRegistered: false, wajah: 'Menunggu'
    } });
  } catch (error) {
    if (connection) await connection.rollback();
    if (error.status === 400) return res.status(400).json({ error: error.message });
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'NIM atau email sudah digunakan.' });
    next(error);
  } finally {
    connection?.release();
  }
});

app.put('/api/admin/students/:id', requireAdmin, async (req, res, next) => {
  let connection;
  try {
    const nim = String(req.body.nim || '').trim();
    const nama = String(req.body.nama || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const jk = req.body.jk;
    const semester = Number(req.body.semester);
    const kelas = String(req.body.kelas || '');
    const status = req.body.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    if (!nim || nim.length > 20 || !nama || nama.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || email.length > 100 || !['Laki-laki','Perempuan'].includes(jk)
      || !Number.isInteger(semester) || semester < 1 || semester > 8
      || ![`TI-${semester}A`,`TI-${semester}B`,`TI-${semester}C`].includes(kelas)) {
      return res.status(400).json({ error: 'Data mahasiswa tidak valid. Periksa NIM, nama, email, jenis kelamin, semester, dan kelas.' });
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT id_user FROM mahasiswa WHERE id_mahasiswa = ? FOR UPDATE', [req.params.id]);
    if (!rows[0]) {
      await connection.rollback();
      return res.status(404).json({ error: 'Mahasiswa tidak ditemukan.' });
    }
    await connection.execute('UPDATE users SET username = ?, email = ? WHERE id_user = ?', [nim, email, rows[0].id_user]);
    const password = String(req.body.password || '');
    if (password) {
      if (password.length < 6 || Buffer.byteLength(password, 'utf8') > 72) {
        await connection.rollback();
        return res.status(400).json({ error: 'Password harus 6 sampai 72 byte.' });
      }
      await connection.execute('UPDATE users SET password_hash = ? WHERE id_user = ?', [await bcrypt.hash(password, 12), rows[0].id_user]);
    }
    await connection.execute(
      `UPDATE mahasiswa SET nim = ?, nama_lengkap = ?, jenis_kelamin = ?, kelas = ?, semester = ?, status_akademik = ?
       WHERE id_mahasiswa = ?`,
      [nim, nama, jk, kelas, semester, status, req.params.id]
    );
    await connection.commit();
    res.json({ status: 'updated' });
  } catch (error) {
    if (connection) await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'NIM atau email sudah digunakan.' });
    next(error);
  } finally {
    connection?.release();
  }
});

app.delete('/api/admin/students/:id', requireAdmin, async (req, res, next) => {
  let connection;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [students] = await connection.execute(
      `SELECT u.id_user, u.username, u.email
       FROM users u JOIN mahasiswa m ON m.id_user = u.id_user
       WHERE m.id_mahasiswa = ? FOR UPDATE`,
      [req.params.id]
    );
    const student = students[0];
    if (!student) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ error: 'Mahasiswa tidak ditemukan.' });
    }

    // Remove any legacy registration rows tied to this account before deleting
    // the user. This also clears stale requests left by older application versions.
    await connection.execute(
      `DELETE FROM permintaan_akun_mahasiswa
       WHERE id_user_terbuat = ? OR LOWER(nim) = LOWER(?) OR LOWER(email) = LOWER(?)`,
      [student.id_user, student.username, student.email]
    );
    await connection.execute('DELETE FROM users WHERE id_user = ?', [student.id_user]);
    await connection.commit();
    transactionStarted = false;
    res.json({ status: 'deleted' });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection?.release();
  }
});

app.post('/api/admin/courses', requireAdmin, async (req, res, next) => {
  try {
    const { kode, nama, dosen, sks, semester } = req.body;
    const course = {
      kode: String(kode || '').trim().toUpperCase(), nama: String(nama || '').trim(),
      dosen: String(dosen || '').trim(), sks: Number(sks), semester: Number(semester)
    };
    if (!course.kode || course.kode.length > 15 || !course.nama || course.nama.length > 100
      || !course.dosen || course.dosen.length > 100 || !Number.isInteger(course.sks) || course.sks < 1 || course.sks > 6
      || !Number.isInteger(course.semester) || course.semester < 1 || course.semester > 8) {
      return res.status(400).json({ error: 'Data mata kuliah tidak valid.' });
    }
    const [result] = await pool.execute(
      'INSERT INTO mata_kuliah (kode_mk,nama_mk,sks,semester,dosen_pengampu) VALUES (?,?,?,?,?)',
      [course.kode, course.nama, course.sks, course.semester, course.dosen]
    );
    res.status(201).json({ course: { id: result.insertId, ...course } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Kode mata kuliah sudah digunakan.' });
    next(error);
  }
});

app.put('/api/admin/courses/:id', requireAdmin, async (req, res, next) => {
  try {
    const { kode, nama, dosen } = req.body;
    const sks = Number(req.body.sks);
    const semester = Number(req.body.semester);
    if (!String(kode || '').trim() || !String(nama || '').trim() || !String(dosen || '').trim()
      || !Number.isInteger(sks) || sks < 1 || sks > 6 || !Number.isInteger(semester) || semester < 1 || semester > 8) {
      return res.status(400).json({ error: 'Data mata kuliah tidak valid.' });
    }
    const [result] = await pool.execute(
      'UPDATE mata_kuliah SET kode_mk=?, nama_mk=?, sks=?, semester=?, dosen_pengampu=? WHERE id_mk=?',
      [String(kode).trim().toUpperCase(), String(nama).trim(), sks, semester, String(dosen).trim(), req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    res.json({ status: 'updated' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Kode mata kuliah sudah digunakan.' });
    next(error);
  }
});

app.delete('/api/admin/courses/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await pool.execute('DELETE FROM mata_kuliah WHERE id_mk = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    res.json({ status: 'deleted' });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/schedules', requireAdmin, async (req, res, next) => {
  try {
    const idMk = Number(req.body.idMk);
    const kelas = String(req.body.kelas || '');
    const hari = String(req.body.hari || '');
    const jam = String(req.body.jam || '').split('-');
    const ruang = String(req.body.ruang || '').trim();
    if (!Number.isInteger(idMk) || !/^TI-[1-8][ABC]$/.test(kelas)
      || !['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].includes(hari)
      || jam.length !== 2 || !jam.every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      || jam[1] <= jam[0] || !ruang) {
      return res.status(400).json({ error: 'Data jadwal tidak valid.' });
    }
    const [courseRows] = await pool.execute('SELECT semester FROM mata_kuliah WHERE id_mk=? LIMIT 1', [idMk]);
    if (!courseRows.length) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    if (Number(courseRows[0].semester) !== Number(kelas.match(/^TI-(\d+)/)[1])) {
      return res.status(400).json({ error: 'Semester mata kuliah harus sama dengan semester kelas.' });
    }
    const [result] = await pool.execute(
      'INSERT INTO jadwal_kuliah (id_mk,kelas,hari,jam_mulai,jam_selesai,ruang) VALUES (?,?,?, ?,?,?)',
      [idMk, kelas, hari, `${jam[0]}:00`, `${jam[1]}:00`, ruang]
    );
    res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Jadwal kelas pada hari dan jam tersebut sudah ada.' });
    next(error);
  }
});

app.put('/api/admin/schedules/:id', requireAdmin, async (req, res, next) => {
  try {
    const idMk = Number(req.body.idMk);
    const kelas = String(req.body.kelas || '');
    const hari = String(req.body.hari || '');
    const jam = String(req.body.jam || '').split('-');
    const ruang = String(req.body.ruang || '').trim();
    if (!Number.isInteger(idMk) || !/^TI-[1-8][ABC]$/.test(kelas)
      || !['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].includes(hari)
      || jam.length !== 2 || !jam.every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      || jam[1] <= jam[0] || !ruang) {
      return res.status(400).json({ error: 'Data jadwal tidak valid.' });
    }
    const [courseRows] = await pool.execute('SELECT semester FROM mata_kuliah WHERE id_mk=? LIMIT 1', [idMk]);
    if (!courseRows.length) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    if (Number(courseRows[0].semester) !== Number(kelas.match(/^TI-(\d+)/)[1])) {
      return res.status(400).json({ error: 'Semester mata kuliah harus sama dengan semester kelas.' });
    }
    const [existingRows] = await pool.execute('SELECT id_jadwal FROM jadwal_kuliah WHERE id_jadwal=? LIMIT 1', [req.params.id]);
    if (!existingRows.length) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    await pool.execute(
      'UPDATE jadwal_kuliah SET id_mk=?,kelas=?,hari=?,jam_mulai=?,jam_selesai=?,ruang=? WHERE id_jadwal=?',
      [idMk, kelas, hari, `${jam[0]}:00`, `${jam[1]}:00`, ruang, req.params.id]
    );
    res.json({ status: 'updated' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Jadwal kelas pada hari dan jam tersebut sudah ada.' });
    next(error);
  }
});

app.delete('/api/admin/schedules/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await pool.execute('DELETE FROM jadwal_kuliah WHERE id_jadwal=?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    res.json({ status: 'deleted' });
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/locations/:id', requireAdmin, async (req, res, next) => {
  try {
    const nama = String(req.body.nama || '').trim();
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    const radius = Number(req.body.radius);
    if (!nama || nama.length > 100 || !Number.isFinite(lat) || lat < -90 || lat > 90
      || !Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isInteger(radius) || radius < 1 || radius > 50000) {
      return res.status(400).json({ error: 'Nama, koordinat, atau radius lokasi tidak valid.' });
    }
    const [result] = await pool.execute(
      'UPDATE lokasi_kampus SET nama_lokasi=?,latitude=?,longitude=?,radius_meter=? WHERE id_lokasi=?',
      [nama, lat, lng, radius, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Lokasi kampus tidak ditemukan.' });
    res.json({ status: 'updated' });
  } catch (error) {
    next(error);
  }
});

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRadians = (value) => value * Math.PI / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getWibNowParts(date = new Date()) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(date).filter((part) => part.type !== 'literal').map(({ type, value }) => [type, value]));
  const dayNames = { Monday: 'Senin', Tuesday: 'Selasa', Wednesday: 'Rabu', Thursday: 'Kamis', Friday: 'Jumat', Saturday: 'Sabtu', Sunday: 'Minggu' };
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    day: dayNames[values.weekday],
    time: `${values.hour}:${values.minute}:${values.second}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
    seconds: Number(values.hour) * 3600 + Number(values.minute) * 60 + Number(values.second)
  };
}

async function markMissedSessions() {
  const now = getWibNowParts();
  if (now.day === 'Minggu') return;
  const [schedules] = await pool.execute(
    `SELECT id_jadwal, kelas, TIME_FORMAT(jam_selesai, '%H:%i:%s') AS jam_selesai
     FROM jadwal_kuliah WHERE hari=?`, [now.day]
  );
  for (const schedule of schedules) {
    const [endHour, endMinute, endSecond] = schedule.jam_selesai.split(':').map(Number);
    if (now.seconds < endHour * 3600 + endMinute * 60 + endSecond) continue;
    await pool.execute(
      `INSERT IGNORE INTO absensi
         (id_mahasiswa,id_jadwal,tanggal,metode_absen,latitude,longitude,jarak_gps_meter,skor_wajah,status)
       SELECT m.id_mahasiswa, ?, ?, 'Admin', NULL, NULL, NULL, 0, COALESCE(
         (SELECT p.jenis FROM pengajuan_izin p
          WHERE p.id_mahasiswa=m.id_mahasiswa AND p.status_validasi='Disetujui'
            AND ? BETWEEN p.tgl_mulai AND p.tgl_selesai
          ORDER BY p.id_izin DESC LIMIT 1), 'Alpha')
       FROM mahasiswa m WHERE m.kelas=? AND COALESCE(m.status_akademik,'Aktif')='Aktif'`,
      [schedule.id_jadwal, now.date, now.date, schedule.kelas]
    );
  }
}

app.post('/api/student/attendance', requireStudent, async (req, res, next) => {
  try {
    const idJadwal = Number(req.body.idJadwal);
    const tanggal = String(req.body.tanggal || '');
    const nowWib = getWibNowParts();
    const metode = req.body.metode;
    const latitude = Number(req.body.latitude);
    const longitude = Number(req.body.longitude);
    let score = 0;
    if (!isValidIsoDate(tanggal) || tanggal !== nowWib.date || !['Wajah','Manual GPS'].includes(metode)) {
      return res.status(400).json({ error: 'Data absensi tidak valid.' });
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'Koordinat GPS tidak valid. Izinkan akses lokasi lalu coba lagi.' });
    }
    const [students] = await pool.execute('SELECT id_mahasiswa,kelas FROM mahasiswa WHERE id_user=? LIMIT 1', [req.auth.sub]);
    if (!students[0]) return res.status(404).json({ error: 'Data mahasiswa tidak ditemukan.' });
    if (!Number.isInteger(idJadwal)) return res.status(409).json({ error: 'Jadwal untuk kelas Anda belum tersedia. Hubungi admin untuk menambahkan jadwal.' });
    const [schedules] = await pool.execute(
      `SELECT id_jadwal, hari, TIME_FORMAT(jam_mulai, '%H:%i:%s') AS jam_mulai,
              TIME_FORMAT(jam_selesai, '%H:%i:%s') AS jam_selesai
       FROM jadwal_kuliah WHERE id_jadwal=? AND kelas=?`, [idJadwal, students[0].kelas]
    );
    if (!schedules.length) return res.status(403).json({ error: 'Jadwal ini bukan milik kelas Anda.' });
    const schedule = schedules[0];
    if (schedule.hari !== nowWib.day) return res.status(403).json({ error: 'Absensi hanya dapat dilakukan pada hari jadwal mata kuliah.' });
    const [startHour, startMinute, startSecond] = schedule.jam_mulai.split(':').map(Number);
    const [endHour, endMinute, endSecond] = schedule.jam_selesai.split(':').map(Number);
    const startsAt = startHour * 3600 + startMinute * 60 + startSecond;
    const endsAt = endHour * 3600 + endMinute * 60 + endSecond;
    if (nowWib.seconds >= endsAt) return res.status(409).json({ error: 'Waktu kuliah sudah selesai. Jika Anda hadir, hubungi admin untuk koreksi absensi.' });
    const [locations] = await pool.execute('SELECT latitude,longitude,radius_meter FROM lokasi_kampus WHERE aktif=TRUE ORDER BY id_lokasi LIMIT 1');
    if (!locations[0]) return res.status(409).json({ error: 'Lokasi kampus belum diatur admin.' });
    const distance = distanceMeters(latitude, longitude, Number(locations[0].latitude), Number(locations[0].longitude));
    if (distance > locations[0].radius_meter) return res.status(403).json({ error: `Absensi ditolak. Anda berada ${Math.round(distance)} m dari kampus, di luar radius ${locations[0].radius_meter} m.` });
    if (metode === 'Wajah') {
      const [biometrics] = await pool.execute(
        `SELECT id_biometric, face_descriptor FROM face_biometric
         WHERE id_mahasiswa=? AND status_verifikasi='Terverifikasi' AND face_photo IS NOT NULL LIMIT 1`,
        [students[0].id_mahasiswa]
      );
      if (!biometrics.length) return res.status(403).json({ error: 'Absensi wajah hanya dapat dilakukan setelah wajah disetujui admin.' });
      if (!biometrics[0].face_descriptor) return res.status(409).json({ error: 'Data wajah terverifikasi belum memiliki template pengenalan. Daftarkan ulang wajah dan minta persetujuan admin.' });
      const scannedDescriptor = req.body.faceDescriptor;
      if (!Array.isArray(scannedDescriptor) || scannedDescriptor.length !== 128 || !scannedDescriptor.every((value) => Number.isFinite(value))) {
        return res.status(400).json({ error: 'Descriptor scan wajah tidak valid. Silakan pindai ulang.' });
      }
      const registeredDescriptor = typeof biometrics[0].face_descriptor === 'string'
        ? JSON.parse(biometrics[0].face_descriptor) : biometrics[0].face_descriptor;
      if (!Array.isArray(registeredDescriptor) || registeredDescriptor.length !== 128 || !registeredDescriptor.every((value) => Number.isFinite(value))) {
        return res.status(409).json({ error: 'Template wajah terdaftar rusak. Daftarkan ulang wajah dan minta persetujuan admin.' });
      }
      const distance = Math.sqrt(registeredDescriptor.reduce((sum, value, index) => sum + (value - scannedDescriptor[index]) ** 2, 0));
      score = Math.max(0, Math.min(100, Math.floor(100 - (distance / 0.4) * 20)));
      if (distance > 0.4 || score < 80) {
        return res.status(403).json({ error: `Absensi wajah ditolak. Kemiripan ${score}%, minimal 80%.`, similarity: score });
      }
    }
    const jamMasuk = nowWib.time;
    const status = nowWib.seconds > startsAt + 15 * 60 ? 'Terlambat' : 'Hadir';
    const [result] = await pool.execute(
      `INSERT INTO absensi (id_mahasiswa,id_jadwal,tanggal,jam_masuk,metode_absen,latitude,longitude,jarak_gps_meter,skor_wajah,status)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [students[0].id_mahasiswa,idJadwal,tanggal,jamMasuk,metode,latitude,longitude,distance,metode === 'Wajah' ? score : 0,status]
    );
    res.status(201).json({
      id: result.insertId, distance: Math.round(distance), status, jamMasuk: jamMasuk.slice(0, 5),
      similarity: metode === 'Wajah' ? score : null
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Absensi untuk mata kuliah ini hari ini sudah tercatat.' });
    if (isFaceSchemaMissing(error)) return res.status(503).json({ error: 'Database biometrik belum dimigrasikan.' });
    next(error);
  }
});

app.patch('/api/student/attendance/:id/checkout', requireStudent, async (req, res, next) => {
  try {
    const nowWib = getWibNowParts();
    const [attendanceRows] = await pool.execute(
      `SELECT a.id_absensi, a.jam_pulang, DATE_FORMAT(a.tanggal,'%Y-%m-%d') AS tanggal,
              j.hari, TIME_FORMAT(j.jam_selesai,'%H:%i:%s') AS jam_selesai
       FROM absensi a JOIN mahasiswa m ON m.id_mahasiswa=a.id_mahasiswa
       JOIN jadwal_kuliah j ON j.id_jadwal=a.id_jadwal
       WHERE a.id_absensi=? AND m.id_user=? AND a.jam_masuk IS NOT NULL LIMIT 1`,
      [req.params.id, req.auth.sub]
    );
    if (!attendanceRows.length) return res.status(404).json({ error: 'Data absensi masuk tidak ditemukan.' });
    const attendance = attendanceRows[0];
    if (attendance.jam_pulang) return res.status(409).json({ error: 'Absen pulang untuk mata kuliah ini sudah tercatat.' });
    const [endHour, endMinute, endSecond] = attendance.jam_selesai.split(':').map(Number);
    const endSeconds = endHour * 3600 + endMinute * 60 + endSecond;
    if (attendance.tanggal !== nowWib.date || attendance.hari !== nowWib.day || nowWib.seconds < endSeconds) {
      return res.status(403).json({ error: `Absen pulang baru dapat dilakukan setelah mata kuliah selesai pada ${attendance.jam_selesai.slice(0, 5)} WIB.` });
    }
    const [result] = await pool.execute(
      `UPDATE absensi a JOIN mahasiswa m ON m.id_mahasiswa=a.id_mahasiswa
       SET a.jam_pulang=? WHERE a.id_absensi=? AND m.id_user=? AND a.jam_masuk IS NOT NULL AND a.jam_pulang IS NULL`,
      [nowWib.time,req.params.id,req.auth.sub]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Data absensi masuk tidak ditemukan.' });
    res.json({ status: 'updated', jamPulang: nowWib.time.slice(0, 5) });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/attendance', requireAdmin, async (req, res, next) => {
  try {
    const nim = String(req.body.nim || '').trim();
    const idJadwal = Number(req.body.idJadwal);
    const tanggal = String(req.body.tanggal || '');
    const status = req.body.status;
    const jamMasuk = String(req.body.jamMasuk || '');
    if (!nim || !Number.isInteger(idJadwal) || !isValidIsoDate(tanggal)
      || !['Hadir','Terlambat','Izin','Sakit','Alpha'].includes(status)) {
      return res.status(400).json({ error: 'Data absensi admin tidak valid.' });
    }
    const [students] = await pool.execute('SELECT id_mahasiswa,kelas FROM mahasiswa WHERE nim=? LIMIT 1', [nim]);
    if (!students[0]) return res.status(404).json({ error: 'Mahasiswa tidak ditemukan.' });
    const [schedules] = await pool.execute('SELECT id_jadwal FROM jadwal_kuliah WHERE id_jadwal=? AND kelas=?', [idJadwal,students[0].kelas]);
    if (!schedules.length) return res.status(400).json({ error: 'Jadwal tidak sesuai dengan kelas mahasiswa.' });
    const hasAttendanceTime = ['Hadir','Terlambat'].includes(status);
    if (hasAttendanceTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(jamMasuk)) return res.status(400).json({ error: 'Jam masuk absensi tidak valid.' });
    const [result] = await pool.execute(
      `INSERT INTO absensi (id_mahasiswa,id_jadwal,tanggal,jam_masuk,metode_absen,skor_wajah,status,diubah_oleh_user_id)
       VALUES (?,?,?,?, 'Admin',0,?,?)`,
      [students[0].id_mahasiswa,idJadwal,tanggal,hasAttendanceTime ? `${jamMasuk}:00` : null,status,req.auth.sub]
    );
    res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Absensi untuk mahasiswa dan jadwal ini pada tanggal tersebut sudah ada.' });
    next(error);
  }
});

app.patch('/api/admin/attendance/:id', requireAdmin, async (req, res, next) => {
  const status = req.body.status;
  if (!['Hadir','Terlambat','Izin','Sakit','Alpha'].includes(status)) return res.status(400).json({ error: 'Status absensi tidak valid.' });
  try {
    const nowWib = getWibNowParts();
    const [result] = await pool.execute(
      `UPDATE absensi SET status=?,
       jam_masuk=CASE WHEN ? IN ('Izin','Sakit','Alpha') THEN NULL
         WHEN jam_masuk IS NULL THEN ? ELSE jam_masuk END,
       diubah_oleh_user_id=? WHERE id_absensi=?`,
      [status,status,nowWib.time,req.auth.sub,req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Data absensi tidak ditemukan.' });
    const [rows] = await pool.execute('SELECT TIME_FORMAT(jam_masuk, "%H:%i") AS jamMasuk FROM absensi WHERE id_absensi=?', [req.params.id]);
    res.json({ status, jamMasuk: rows[0]?.jamMasuk || null });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/attendance/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await pool.execute('DELETE FROM absensi WHERE id_absensi=?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Data absensi tidak ditemukan.' });
    res.json({ status: 'deleted' });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Email dan password wajib diisi.' });

    const [users] = await pool.execute(
      `SELECT id_user, username, email, password_hash, role
       FROM users WHERE email = ? OR username = ? LIMIT 1`,
      [email, email]
    );
    const user = users[0];
    const isConfiguredAdmin = user?.role === 'admin'
      && (email === adminEmail || email === 'admin')
      && adminPasswordHash
      && await bcrypt.compare(password, adminPasswordHash);
    const passwordMatches = isConfiguredAdmin || (user && await bcrypt.compare(password, user.password_hash));
    if (!user || !passwordMatches) {
      return res.status(401).json({ error: 'Email atau password tidak sesuai.' });
    }
    const session = { sub: user.id_user, role: user.role, email: user.email };
    if (user.role === 'admin') {
      return res.json({
        token: createToken(session),
        user: { role: 'admin', name: 'Admin', username: user.username, email: user.email }
      });
    }
    const [students] = await pool.execute(
      `SELECT id_mahasiswa, nim, nama_lengkap, kelas, semester
       FROM mahasiswa WHERE id_user = ? LIMIT 1`,
      [user.id_user]
    );
    const student = students[0];
    if (!student) return res.status(403).json({ error: 'Data mahasiswa untuk akun ini belum tersedia. Hubungi admin.' });
    let biometric = null;
    try {
      const [biometricRows] = await pool.execute(
        `SELECT id_biometric, status_verifikasi, face_photo, face_descriptor
         FROM face_biometric WHERE id_mahasiswa = ? LIMIT 1`,
        [student.id_mahasiswa]
      );
      biometric = biometricRows[0] || null;
    } catch (error) {
      if (!isFaceSchemaMissing(error)) throw error;
      console.warn('Skema verifikasi wajah belum lengkap; login mahasiswa tetap dilanjutkan.');
    }
    res.json({
      token: createToken(session),
      user: {
        id: student.id_mahasiswa,
        role: 'mahasiswa',
        name: student.nama_lengkap,
        nim: student.nim,
        kelas: student.kelas,
        semester: student.semester,
        prodi: 'Teknik Informatika',
        email: user.email,
        faceRegistered: Boolean(biometric?.id_biometric && biometric.face_photo),
        hasFaceDescriptor: Boolean(biometric?.face_descriptor),
        biometricId: biometric?.id_biometric || null,
        wajah: biometric?.status_verifikasi || 'Menunggu',
        facePhoto: biometric?.face_photo ? `data:image/jpeg;base64,${biometric.face_photo.toString('base64')}` : ''
      }
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/registration-requests', async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Data registrasi harus dikirim dalam format formulir yang valid.' });
    }
    const student = validateStudentInput(req.body);
    // Older builds may have kept rejected decisions in this table. They must
    // not reserve an identity; keep only genuinely pending requests.
    await pool.execute(
      `DELETE FROM permintaan_akun_mahasiswa
       WHERE status <> 'Menunggu' AND (LOWER(nim) = LOWER(?) OR LOWER(email) = LOWER(?))`,
      [student.nim, student.email]
    );
    const [duplicates] = await pool.execute(
      `SELECT 1 FROM users WHERE username = ? OR email = ?
       UNION ALL
       SELECT 1 FROM permintaan_akun_mahasiswa
       WHERE status = 'Menunggu' AND (nim = ? OR email = ?) LIMIT 1`,
      [student.nim, student.email, student.nim, student.email]
    );
    if (duplicates.length) return res.status(409).json({ error: 'NIM atau email sudah digunakan atau masih menunggu persetujuan.' });

    const passwordHash = await bcrypt.hash(student.password, 12);
    const [result] = await pool.execute(
      `INSERT INTO permintaan_akun_mahasiswa
       (nim, nama_lengkap, email, password_hash, jenis_kelamin, kelas, semester)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [student.nim, student.nama, student.email, passwordHash, student.jk, student.kelas, student.semester]
    );
    res.status(201).json({
      id: String(result.insertId),
      nim: student.nim,
      nama: student.nama,
      email: student.email,
      kelas: student.kelas,
      semester: student.semester,
      status: 'Menunggu'
    });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: error.message });
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'NIM atau email sudah digunakan. Periksa kembali data registrasi.' });
    if (error.code === 'ER_DATA_TOO_LONG') return res.status(400).json({ error: 'Salah satu data melebihi batas karakter yang diizinkan.' });
    next(error);
  }
});

app.get('/api/admin/registration-requests', requireAdmin, async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT CAST(id_permohonan AS CHAR) AS id, nim, nama_lengkap AS nama, email,
              jenis_kelamin AS jk, kelas, semester, status, catatan_admin AS catatan,
              diajukan_pada AS submittedAt
       FROM permintaan_akun_mahasiswa WHERE status = 'Menunggu' ORDER BY diajukan_pada DESC`
    );
    res.json({ requests: rows });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/admin/registration-requests/:id', requireAdmin, async (req, res, next) => {
  const decision = req.body.status;
  if (!['Disetujui', 'Ditolak'].includes(decision)) {
    return res.status(400).json({ error: 'Keputusan harus Setujui atau Tolak.' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT * FROM permintaan_akun_mahasiswa WHERE id_permohonan = ? FOR UPDATE`,
      [req.params.id]
    );
    const request = rows[0];
    if (!request) {
      await connection.rollback();
      return res.status(404).json({ error: 'Permintaan akun tidak ditemukan.' });
    }
    if (request.status !== 'Menunggu') {
      await connection.rollback();
      return res.status(409).json({ error: 'Permintaan ini sudah diputuskan.' });
    }

    let student = null;
    let createdUserId = null;
    if (decision === 'Disetujui') {
      const [dupes] = await connection.execute(
        'SELECT id_user FROM users WHERE username = ? OR email = ? LIMIT 1',
        [request.nim, request.email]
      );
      if (dupes.length) {
        await connection.execute(
          `DELETE FROM permintaan_akun_mahasiswa
           WHERE id_permohonan = ? OR LOWER(nim) = LOWER(?) OR LOWER(email) = LOWER(?)`,
          [req.params.id, request.nim, request.email]
        );
        await connection.commit();
        return res.status(409).json({ error: 'Akun tidak dibuat karena NIM atau email sudah digunakan.' });
      }
      const [userResult] = await connection.execute(
        `INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, 'mahasiswa')`,
        [request.nim, request.email, request.password_hash]
      );
      createdUserId = userResult.insertId;
      const [studentResult] = await connection.execute(
        `INSERT INTO mahasiswa (id_user, nim, nama_lengkap, jenis_kelamin, kelas, semester)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [createdUserId, request.nim, request.nama_lengkap, request.jenis_kelamin, request.kelas, request.semester]
      );
      student = {
        id: studentResult.insertId,
        nim: request.nim,
        nama: request.nama_lengkap,
        email: request.email,
        jk: request.jenis_kelamin,
        kelas: request.kelas,
        semester: request.semester,
        prodi: 'Teknik Informatika',
        faceRegistered: false,
        wajah: 'Menunggu',
        status: 'Aktif'
      };
    }

    // Remove duplicate legacy rows for the same identity as well. Old builds
    // could leave more than one request behind after a decision.
    await connection.execute(
      `DELETE FROM permintaan_akun_mahasiswa
       WHERE id_permohonan = ? OR LOWER(nim) = LOWER(?) OR LOWER(email) = LOWER(?)`,
      [req.params.id, request.nim, request.email]
    );
    await connection.commit();
    res.json({ status: decision, student });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

function validateLeaveRequest(body = {}) {
  const jenis = String(body.jenis || '');
  const tglMulai = String(body.tglMulai || '');
  const tglSelesai = String(body.tglSelesai || '');
  const alasan = String(body.alasan || '').trim();
  const lampiran = String(body.lampiran || '').trim();
  const isIsoDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!['Izin', 'Sakit'].includes(jenis)) throw Object.assign(new Error('Jenis pengajuan harus Izin atau Sakit.'), { status: 400 });
  if (!isIsoDate(tglMulai) || !isIsoDate(tglSelesai) || tglSelesai < tglMulai) {
    throw Object.assign(new Error('Tanggal mulai dan selesai harus valid, dan tanggal selesai tidak boleh sebelum tanggal mulai.'), { status: 400 });
  }
  if (alasan.length < 5 || alasan.length > 2000) throw Object.assign(new Error('Alasan harus terdiri dari 5 sampai 2000 karakter.'), { status: 400 });
  if (lampiran.length > 255) throw Object.assign(new Error('Nama lampiran maksimal 255 karakter.'), { status: 400 });
  return { jenis, tglMulai, tglSelesai, alasan, lampiran: lampiran || null };
}

app.get('/api/student/leave-requests', requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.id_izin AS id, m.nim, m.nama_lengkap AS nama, m.kelas, p.jenis,
              DATE_FORMAT(p.tgl_mulai, '%Y-%m-%d') AS tglMulai,
              DATE_FORMAT(p.tgl_selesai, '%Y-%m-%d') AS tglSelesai,
              p.alasan, p.lampiran, COALESCE(p.status_validasi, 'Menunggu') AS status,
              DATE_FORMAT(p.diajukan_pada, '%Y-%m-%d %H:%i:%s') AS diajukanPada
       FROM pengajuan_izin p JOIN mahasiswa m ON m.id_mahasiswa = p.id_mahasiswa
       WHERE m.id_user = ? ORDER BY p.diajukan_pada DESC`,
      [req.auth.sub]
    );
    res.json({ requests: rows });
  } catch (error) {
    next(error);
  }
});

app.post('/api/student/leave-requests', requireStudent, async (req, res, next) => {
  try {
    const request = validateLeaveRequest(req.body);
    const [students] = await pool.execute('SELECT id_mahasiswa FROM mahasiswa WHERE id_user = ? LIMIT 1', [req.auth.sub]);
    if (!students[0]) return res.status(404).json({ error: 'Data mahasiswa tidak ditemukan.' });
    const [pending] = await pool.execute(
      "SELECT id_izin FROM pengajuan_izin WHERE id_mahasiswa = ? AND status_validasi = 'Menunggu' LIMIT 1",
      [students[0].id_mahasiswa]
    );
    if (pending.length) return res.status(409).json({ error: 'Masih ada pengajuan izin yang menunggu keputusan admin.' });
    const [result] = await pool.execute(
      `INSERT INTO pengajuan_izin (id_mahasiswa, jenis, tgl_mulai, tgl_selesai, alasan, lampiran)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [students[0].id_mahasiswa, request.jenis, request.tglMulai, request.tglSelesai, request.alasan, request.lampiran]
    );
    const [rows] = await pool.execute(
      `SELECT p.id_izin AS id, m.nim, m.nama_lengkap AS nama, m.kelas, p.jenis,
              DATE_FORMAT(p.tgl_mulai, '%Y-%m-%d') AS tglMulai,
              DATE_FORMAT(p.tgl_selesai, '%Y-%m-%d') AS tglSelesai,
              p.alasan, p.lampiran, COALESCE(p.status_validasi, 'Menunggu') AS status,
              DATE_FORMAT(p.diajukan_pada, '%Y-%m-%d %H:%i:%s') AS diajukanPada
       FROM pengajuan_izin p JOIN mahasiswa m ON m.id_mahasiswa = p.id_mahasiswa
       WHERE p.id_izin = ?`,
      [result.insertId]
    );
    res.status(201).json({ request: rows[0] });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: error.message });
    next(error);
  }
});

app.get('/api/admin/leave-requests', requireAdmin, async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.id_izin AS id, m.nim, m.nama_lengkap AS nama, m.kelas, p.jenis,
              DATE_FORMAT(p.tgl_mulai, '%Y-%m-%d') AS tglMulai,
              DATE_FORMAT(p.tgl_selesai, '%Y-%m-%d') AS tglSelesai,
              p.alasan, p.lampiran, p.status_validasi AS status,
              DATE_FORMAT(p.diajukan_pada, '%Y-%m-%d %H:%i:%s') AS diajukanPada,
              DATE_FORMAT(p.diputuskan_pada, '%Y-%m-%d %H:%i:%s') AS diputuskanPada,
              reviewer.username AS diputuskanOleh
       FROM pengajuan_izin p JOIN mahasiswa m ON m.id_mahasiswa = p.id_mahasiswa
       LEFT JOIN users reviewer ON reviewer.id_user = p.diputuskan_oleh_user_id
       ORDER BY p.diajukan_pada DESC`
    );
    res.json({ requests: rows });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/admin/leave-requests/:id', requireAdmin, async (req, res, next) => {
  const status = req.body.status;
  if (!['Disetujui', 'Ditolak'].includes(status)) {
    return res.status(400).json({ error: 'Keputusan harus Disetujui atau Ditolak.' });
  }
  try {
    const [result] = await pool.execute(
      `UPDATE pengajuan_izin SET status_validasi = ?, diputuskan_oleh_user_id = ?,
              diputuskan_pada = CURRENT_TIMESTAMP
       WHERE id_izin = ? AND COALESCE(status_validasi, 'Menunggu') = 'Menunggu'`,
      [status, req.auth.sub, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Pengajuan izin menunggu tidak ditemukan atau sudah diputuskan.' });
    res.json({ status });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/leave-request-history/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await pool.execute(
      `DELETE FROM pengajuan_izin
       WHERE id_izin = ? AND status_validasi IN ('Disetujui', 'Ditolak')`,
      [req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Riwayat izin tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

app.post('/api/student/face-registration', requireStudent, async (req, res, next) => {
  try {
    const photoDataUrl = String(req.body.photoDataUrl || '');
    const match = photoDataUrl.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(400).json({ error: 'Foto scan wajah tidak valid. Silakan pindai ulang.' });
    const photo = Buffer.from(match[2], 'base64');
    if (!photo.length || photo.length > 2 * 1024 * 1024) {
      return res.status(400).json({ error: 'Ukuran foto scan maksimal 2 MB.' });
    }
    const descriptor = req.body.faceDescriptor;
    if (!Array.isArray(descriptor) || descriptor.length !== 128 || !descriptor.every((value) => Number.isFinite(value))) {
      return res.status(400).json({ error: 'Template biometrik tidak valid. Silakan pindai wajah kembali dengan pencahayaan cukup.' });
    }
    if (descriptor.some((value) => Math.abs(value) > 10)) return res.status(400).json({ error: 'Template biometrik wajah berada di luar rentang yang valid.' });
    const [students] = await pool.execute('SELECT id_mahasiswa FROM mahasiswa WHERE id_user = ? LIMIT 1', [req.auth.sub]);
    if (!students[0]) return res.status(404).json({ error: 'Data mahasiswa tidak ditemukan.' });
    await pool.execute(
      `INSERT INTO face_biometric (id_mahasiswa, face_descriptor, face_photo, status_verifikasi, reviewed_by_user_id, reviewed_at)
       VALUES (?, ?, ?, 'Menunggu', NULL, NULL)
       ON DUPLICATE KEY UPDATE face_descriptor = VALUES(face_descriptor), face_photo = VALUES(face_photo),
         status_verifikasi = 'Menunggu', reviewed_by_user_id = NULL, reviewed_at = NULL`,
      [students[0].id_mahasiswa, JSON.stringify(descriptor), photo]
    );
    const [rows] = await pool.execute('SELECT id_biometric FROM face_biometric WHERE id_mahasiswa = ?', [students[0].id_mahasiswa]);
    await pool.execute(
      `INSERT INTO face_verification_history (id_mahasiswa, id_biometric, face_photo, status_verifikasi)
       VALUES (?, ?, ?, 'Menunggu')`,
      [students[0].id_mahasiswa, rows[0].id_biometric, photo]
    );
    res.status(201).json({ biometricId: rows[0].id_biometric, faceRegistered: true, hasFaceDescriptor: true, wajah: 'Menunggu', facePhoto: photoDataUrl });
  } catch (error) {
    if (isFaceSchemaMissing(error)) {
      return res.status(503).json({ error: 'Database verifikasi wajah belum dimigrasikan. Jalankan database/migration_absensiku_v3.sql di phpMyAdmin.' });
    }
    next(error);
  }
});

app.get('/api/student/face-registration', requireStudent, async (req, res, next) => {
  try {
    const [students] = await pool.execute('SELECT id_mahasiswa FROM mahasiswa WHERE id_user = ? LIMIT 1', [req.auth.sub]);
    if (!students[0]) return res.status(404).json({ error: 'Data mahasiswa tidak ditemukan.' });
    const [rows] = await pool.execute(
      `SELECT id_biometric AS biometricId, status_verifikasi AS wajah, face_photo AS facePhoto,
              (face_descriptor IS NOT NULL) AS hasFaceDescriptor
       FROM face_biometric WHERE id_mahasiswa = ? LIMIT 1`,
      [students[0].id_mahasiswa]
    );
    const registration = rows[0] || {};
    res.json({
      faceRegistered: Boolean(registration.biometricId && registration.facePhoto),
      hasFaceDescriptor: Boolean(registration.hasFaceDescriptor),
      biometricId: registration.biometricId || null,
      wajah: registration.wajah || 'Menunggu',
      facePhoto: registration.facePhoto ? `data:image/jpeg;base64,${registration.facePhoto.toString('base64')}` : ''
    });
  } catch (error) {
    if (isFaceSchemaMissing(error)) {
      return res.status(503).json({ error: 'Database verifikasi wajah belum dimigrasikan. Jalankan database/migration_absensiku_v3.sql di phpMyAdmin.' });
    }
    next(error);
  }
});

app.post('/api/student/face-template/upgrade', requireStudent, async (req, res, next) => {
  try {
    const photoDataUrl = String(req.body.photoDataUrl || '');
    const match = photoDataUrl.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
    const descriptor = req.body.faceDescriptor;
    if (!match || !Array.isArray(descriptor) || descriptor.length !== 128
      || !descriptor.every((value) => Number.isFinite(value) && Math.abs(value) <= 10)) {
      return res.status(400).json({ error: 'Data template wajah lama tidak valid.' });
    }
    const photo = Buffer.from(match[2], 'base64');
    const [rows] = await pool.execute(
      `SELECT f.id_biometric, f.status_verifikasi, f.face_photo, f.face_descriptor
       FROM face_biometric f JOIN mahasiswa m ON m.id_mahasiswa=f.id_mahasiswa
       WHERE m.id_user=? LIMIT 1`, [req.auth.sub]
    );
    if (!rows.length || rows[0].status_verifikasi !== 'Terverifikasi') {
      return res.status(403).json({ error: 'Template hanya dapat diperbarui untuk wajah yang sudah disetujui admin.' });
    }
    if (rows[0].face_descriptor) return res.json({ hasFaceDescriptor: true, wajah: 'Terverifikasi' });
    if (!rows[0].face_photo || !photo.equals(rows[0].face_photo)) {
      return res.status(403).json({ error: 'Foto harus sama dengan foto wajah yang telah disetujui admin.' });
    }
    await pool.execute(
      `UPDATE face_biometric SET face_descriptor=?
       WHERE id_biometric=? AND status_verifikasi='Terverifikasi' AND face_descriptor IS NULL`,
      [JSON.stringify(descriptor), rows[0].id_biometric]
    );
    res.json({ hasFaceDescriptor: true, wajah: 'Terverifikasi' });
  } catch (error) {
    if (isFaceSchemaMissing(error)) return res.status(503).json({ error: 'Database biometrik wajah belum dimigrasikan.' });
    next(error);
  }
});

app.get('/api/admin/face-registrations', requireAdmin, async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT f.id_biometric AS biometricId, m.id_mahasiswa AS id, m.nim, m.nama_lengkap AS nama,
              m.kelas, f.status_verifikasi AS wajah, f.face_photo AS facePhoto
       FROM face_biometric f JOIN mahasiswa m ON m.id_mahasiswa = f.id_mahasiswa
       WHERE f.face_photo IS NOT NULL AND f.status_verifikasi = 'Menunggu'
       ORDER BY f.updated_at DESC`
    );
    res.json({ registrations: rows.map((row) => ({ ...row, faceRegistered: true,
      facePhoto: row.facePhoto ? `data:image/jpeg;base64,${row.facePhoto.toString('base64')}` : '' })) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/face-registration-history', requireAdmin, async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT h.id_history AS id, h.id_biometric AS biometricId,
              m.nim, m.nama_lengkap AS nama, m.kelas, h.status_verifikasi AS wajah,
              h.face_photo AS facePhoto,
              DATE_FORMAT(h.submitted_at, '%Y-%m-%d %H:%i:%s') AS diajukanPada,
              DATE_FORMAT(h.reviewed_at, '%Y-%m-%d %H:%i:%s') AS diputuskanPada,
              reviewer.username AS diputuskanOleh
       FROM face_verification_history h
       JOIN mahasiswa m ON m.id_mahasiswa = h.id_mahasiswa
       LEFT JOIN users reviewer ON reviewer.id_user = h.reviewed_by_user_id
       WHERE h.status_verifikasi IN ('Terverifikasi', 'Ditolak')
       ORDER BY h.reviewed_at DESC, h.submitted_at DESC`
    );
    res.json({ history: rows.map((row) => ({ ...row,
      facePhoto: row.facePhoto ? `data:image/jpeg;base64,${row.facePhoto.toString('base64')}` : '' })) });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/face-registration-history/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await pool.execute(
      `DELETE FROM face_verification_history
       WHERE id_history = ? AND status_verifikasi IN ('Terverifikasi', 'Ditolak')`,
      [req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Riwayat verifikasi wajah tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/admin/face-registrations/:id', requireAdmin, async (req, res, next) => {
  const decision = req.body.status;
  if (!['Terverifikasi', 'Ditolak'].includes(decision)) {
    return res.status(400).json({ error: 'Keputusan harus Setujui atau Tolak.' });
  }
  try {
    const [result] = await pool.execute(
      `UPDATE face_biometric SET status_verifikasi = ?, reviewed_by_user_id = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id_biometric = ? AND status_verifikasi = 'Menunggu'`,
      [decision, req.auth.sub, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Pendaftaran wajah menunggu tidak ditemukan.' });
    await pool.execute(
      `UPDATE face_verification_history
       SET status_verifikasi = ?, reviewed_by_user_id = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id_biometric = ? AND status_verifikasi = 'Menunggu'
       ORDER BY submitted_at DESC LIMIT 1`,
      [decision, req.auth.sub, req.params.id]
    );
    res.json({ status: decision });
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  if (isFaceSchemaMissing(error)) {
    return res.status(503).json({ error: 'Struktur database belum diperbarui. Jalankan migrasi database yang sesuai.' });
  }
  res.status(500).json({ error: 'Terjadi kesalahan pada server database.' });
});

async function initDatabase() {
  if (!adminPassword || tokenSecret.length < 32 || tokenSecret.includes('replace-with')) {
    throw new Error('Atur ADMIN_PASSWORD dan API_TOKEN_SECRET (minimal 32 karakter) di file .env.');
  }
  const connection = await pool.getConnection();
  try {
    await connection.query('SELECT 1');
    adminPasswordHash = await bcrypt.hash(adminPassword, 12);
    await connection.execute(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES ('admin', ?, ?, 'admin')
       ON DUPLICATE KEY UPDATE email = VALUES(email), password_hash = VALUES(password_hash), role = 'admin'`,
      [adminEmail, adminPasswordHash]
    );
    await connection.execute("DELETE FROM permintaan_akun_mahasiswa WHERE status <> 'Menunggu'");

    const [courseCountRows] = await connection.execute('SELECT COUNT(*) AS total FROM mata_kuliah');
    if (courseCountRows[0].total === 0) {
      for (const course of INITIAL_MATA_KULIAH) {
        await connection.execute(
          'INSERT INTO mata_kuliah (kode_mk,nama_mk,sks,semester,dosen_pengampu) VALUES (?,?,?,?,?)',
          [course.kode, course.nama, course.sks, course.semester, course.dosen]
        );
      }
    }
    await connection.query(`CREATE TABLE IF NOT EXISTS app_seed_markers (
      marker VARCHAR(100) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    const [seedRows] = await connection.execute('SELECT marker FROM app_seed_markers WHERE marker=?', ['default_schedules_v2']);
    if (!seedRows.length) {
      const [courseRows] = await connection.execute('SELECT id_mk,kode_mk FROM mata_kuliah');
      const courseIds = new Map(courseRows.map((course) => [course.kode_mk, course.id_mk]));
      for (const schedule of INITIAL_JADWAL) {
        const idMk = courseIds.get(schedule.kode);
        if (!idMk) continue;
        const [jamMulai, jamSelesai] = schedule.jam.split('-');
        await connection.execute(
          `INSERT INTO jadwal_kuliah (id_mk,kelas,hari,jam_mulai,jam_selesai,ruang)
           SELECT ?,?,?,?,?,? WHERE NOT EXISTS (
             SELECT 1 FROM jadwal_kuliah WHERE id_mk=? AND kelas=? AND hari=? AND jam_mulai=? AND jam_selesai=?
           )`,
          [idMk, schedule.kelas, schedule.hari, `${jamMulai}:00`, `${jamSelesai}:00`, schedule.ruang,
            idMk, schedule.kelas, schedule.hari, `${jamMulai}:00`, `${jamSelesai}:00`]
        );
      }
      await connection.execute('INSERT INTO app_seed_markers (marker) VALUES (?)', ['default_schedules_v2']);
    }
  } finally {
    connection.release();
  }
}

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(port, () => console.log(`AbsensiKu API berjalan di http://localhost:${port}`));
      markMissedSessions().catch((error) => console.error(`Gagal membuat absensi otomatis: ${error.message}`));
      setInterval(() => {
        markMissedSessions().catch((error) => console.error(`Gagal membuat absensi otomatis: ${error.message}`));
      }, 15_000);
    })
    .catch((error) => {
      console.error(`Backend tidak dapat dijalankan: ${error.message}`);
      process.exit(1);
    });
}

export default app;
