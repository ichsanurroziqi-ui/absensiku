import { apiRequest } from './api';

const MODEL_PATH = '/models';
let modelLoadPromise;
let faceapi;

async function ensureFaceModels() {
  if (!modelLoadPromise) {
    modelLoadPromise = import('@vladmandic/face-api').then((module) => {
      faceapi = module;
      return Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_PATH),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_PATH),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_PATH)
      ]);
    }).catch((error) => {
      modelLoadPromise = null;
      throw error;
    });
  }
  await modelLoadPromise;
}

export async function createFaceDescriptor(input) {
  await ensureFaceModels();
  const detections = await faceapi
    .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors();

  if (!detections.length) throw new Error('Wajah tidak terdeteksi. Pastikan wajah terlihat jelas dan pencahayaan cukup.');
  if (detections.length !== 1) throw new Error('Pastikan hanya satu wajah yang terlihat di kamera.');
  return Array.from(detections[0].descriptor);
}

export async function activateApprovedFaceTemplate(photoDataUrl, token) {
  if (!photoDataUrl || !token) throw new Error('Foto wajah terverifikasi tidak tersedia. Silakan hubungi admin.');
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Foto wajah yang disetujui tidak dapat dibaca.'));
    image.src = photoDataUrl;
  });
  const faceDescriptor = await createFaceDescriptor(image);
  return apiRequest('/student/face-template/upgrade', {
    method: 'POST', token, body: { photoDataUrl, faceDescriptor }
  });
}

export function compareFaceDescriptors(reference, scanned) {
  if (!Array.isArray(reference) || !Array.isArray(scanned) || reference.length !== 128 || scanned.length !== 128
    || !reference.every(Number.isFinite) || !scanned.every(Number.isFinite)) {
    throw new Error('Data biometrik wajah tidak valid. Daftarkan ulang wajah Anda.');
  }
  const distance = Math.sqrt(reference.reduce((sum, value, index) => sum + (value - scanned[index]) ** 2, 0));
  // Ambang dibuat lebih ketat dari default model agar kemiripan wajah lain tidak mudah lolos.
  const similarity = Math.max(0, Math.min(100, Math.floor(100 - (distance / 0.4) * 20)));
  return { distance, similarity };
}
