/** Evita guardar fotos en Postgres como PNG/base64 de varios MB. Se comprimen en WebP/JPEG para R2. */

function preferredMime(): 'image/webp' | 'image/jpeg' {
  if (typeof document === 'undefined') return 'image/jpeg';
  try {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    if (c.toDataURL('image/webp').startsWith('data:image/webp')) return 'image/webp';
  } catch { /* fallback */ }
  return 'image/jpeg';
}

export function compressDataUrl(
  dataUrl: string,
  maxSize = 1920,
  quality = 0.86,
  mime = preferredMime()
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL(mime, quality));
    };
    img.onerror = () => reject(new Error('Imagen inválida'));
    img.src = dataUrl;
  });
}

export function compressImageFile(file: File, maxSize = 1920, quality = 0.86): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      compressDataUrl(String(reader.result || ''), maxSize, quality).then(resolve).catch(reject);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

const MAX_UPLOAD_BYTES = 1024 * 1024;

export async function compressFileToBlob(file: File, maxSize = 1920, quality = 0.86): Promise<Blob> {
  let size = maxSize;
  let q = quality;
  for (let i = 0; i < 6; i++) {
    const dataUrl = await compressImageFile(file, size, q);
    const blob = await dataUrlToBlob(dataUrl);
    if (blob.size <= MAX_UPLOAD_BYTES) return blob;
    if (q > 0.62) {
      q = Math.max(0.6, Number((q - 0.08).toFixed(2)));
    } else {
      size = Math.max(960, Math.round(size * 0.8));
      q = Math.max(0.45, Number((q - 0.06).toFixed(2)));
    }
  }
  throw new Error('La foto sigue pesando más de 1 MB. Usa otra más liviana.');
}
