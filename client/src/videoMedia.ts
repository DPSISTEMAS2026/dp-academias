import type { Student, Video } from './types';

export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export function normalizePlanKey(plan?: string | null): string {
  return String(plan || '')
    .replace(/\s*\(Desc\.\s*\d+%\s*-\s*[^)]+\)\s*$/i, '')
    .trim()
    .toLowerCase();
}

export function formatVideoAccessLabel(
  entry: string,
  promotions?: Array<{ code: string; title: string }>
): string {
  if (entry.toLowerCase().startsWith('promo:')) {
    const code = entry.slice(6).trim().toUpperCase();
    const hit = promotions?.find((p) => String(p.code || '').toUpperCase() === code);
    return hit ? `${hit.title} (${hit.code})` : `Promo ${code}`;
  }
  return entry;
}

function studentMatchesAllowedEntry(rawEntry: string, student: Student): boolean {
  const entry = String(rawEntry || '').trim();
  if (!entry) return false;
  const ficha = student.ficha || {};
  const activeCode = String(ficha.activePromo?.code || '').trim().toUpperCase();
  const appliedCode = String(ficha.appliedPromo?.code || '').trim().toUpperCase();
  const pendingCode = String(ficha.pendingPromo?.code || '').trim().toUpperCase();
  const crossheroLow = String(ficha.crossheroPlan || '').trim().toLowerCase();

  if (entry.toLowerCase().startsWith('promo:')) {
    const targetCode = entry.slice(6).trim().toUpperCase();
    if (!targetCode) return false;
    if (activeCode === targetCode || appliedCode === targetCode || pendingCode === targetCode) return true;
    if (targetCode.includes('3X2') && crossheroLow.includes('3x2')) return true;
    return false;
  }

  const key = normalizePlanKey(entry);
  if (normalizePlanKey(student.plan) === key) return true;
  if (ficha.activePromo?.title && normalizePlanKey(ficha.activePromo.title) === key) return true;
  if (ficha.appliedPromo?.title && normalizePlanKey(ficha.appliedPromo.title) === key) return true;
  if (ficha.appliedPromo?.categoryLabel && normalizePlanKey(ficha.appliedPromo.categoryLabel) === key) return true;
  if (crossheroLow && crossheroLow === key) return true;
  return false;
}

export function isStudentEligibleForVideo(video: Video, student: Student): boolean {
  const allowedEntries = (video.allowedPlans || []).map((x) => String(x || '').trim()).filter(Boolean);
  const allowedStudents = (video.allowedStudents || []).map((id) => String(id));
  const belts = (video.belts || []).filter((b) => String(b).toUpperCase() !== 'ALL');

  const isExplicitStudent = allowedStudents.includes(String(student.id));
  if (allowedEntries.length > 0 || allowedStudents.length > 0) {
    const planOrPromoMatch = allowedEntries.some((entry) => studentMatchesAllowedEntry(entry, student));
    if (!isExplicitStudent && !planOrPromoMatch) return false;
    if (video.authorizedOnly !== false && !isExplicitStudent && !student.isPaid) return false;
    return true;
  }

  if (belts.length > 0 && !belts.includes(student.belt)) return false;
  if (video.authorizedOnly !== false && !student.isPaid) return false;
  return true;
}

export function sortVideosBySequence(videos: Video[]): Video[] {
  const byId = new Map(videos.map((v) => [v.id, v]));
  const depthCache = new Map<string, number>();

  const getDepth = (id: string, visiting = new Set<string>()): number => {
    if (depthCache.has(id)) return depthCache.get(id)!;
    const v = byId.get(id);
    if (!v || !v.unlockAfterVideoId || !byId.has(v.unlockAfterVideoId) || visiting.has(id)) {
      depthCache.set(id, 0);
      return 0;
    }
    visiting.add(id);
    const d = 1 + getDepth(v.unlockAfterVideoId, visiting);
    depthCache.set(id, d);
    return d;
  };

  return [...videos].sort((a, b) => {
    const da = getDepth(a.id);
    const db = getDepth(b.id);
    if (da !== db) return da - db;
    const oa = Number(a.sortOrder) || 0;
    const ob = Number(b.sortOrder) || 0;
    if (oa !== ob) return oa - ob;
    return String(a.id).localeCompare(String(b.id));
  });
}

/**
 * Extrae el ID de 11 caracteres desde cualquier formato de URL de YouTube
 * (PC, móvil m.youtube.com, youtu.be, Shorts, Live, Embed, con parámetros extra).
 */
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const str = String(url).trim();
  const match = str.match(
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i
  );
  if (match && match[1]) return match[1];
  const looseMatch = str.match(/(?:\/|v=)([a-zA-Z0-9_-]{11})(?:[?&#]|$)/);
  if (looseMatch && /youtu\.?be/i.test(str)) return looseMatch[1];
  return null;
}

export function isDirectVideoUrl(url: string): boolean {
  if (!url) return false;
  const s = String(url).trim();
  if (!/^https?:\/\//i.test(s) && !s.startsWith('/')) return false;
  if (extractYouTubeId(s)) return false;
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(s) || /\/videos\/[^/?#]+$/i.test(s);
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Obtiene duración y captura una miniatura JPEG ligera del primer segundo del video en el navegador.
 */
export function inspectLocalVideo(file: File): Promise<{ duration: string; thumbnailBlob: Blob | null }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let done = false;
    const finish = (duration: string, thumbnailBlob: Blob | null) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(objectUrl);
      video.src = '';
      resolve({ duration, thumbnailBlob });
    };

    const timer = window.setTimeout(() => finish('', null), 5000);

    video.onloadedmetadata = () => {
      const duration = formatDurationSeconds(video.duration);
      const targetTime = Number.isFinite(video.duration) && video.duration > 1 ? 0.6 : 0;
      const capture = () => {
        try {
          const w = video.videoWidth || 640;
          const h = video.videoHeight || 360;
          const scale = Math.min(1, 640 / Math.max(w, h));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            window.clearTimeout(timer);
            finish(duration, null);
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              window.clearTimeout(timer);
              finish(duration, blob);
            },
            'image/jpeg',
            0.8
          );
        } catch {
          window.clearTimeout(timer);
          finish(duration, null);
        }
      };

      video.onseeked = capture;
      try {
        video.currentTime = targetTime;
      } catch {
        capture();
      }
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish('', null);
    };

    video.src = objectUrl;
  });
}

/**
 * Sube un video MP4/MOV/WebM a Cloudflare R2 vía backend con barra de progreso real.
 */
export function uploadAcademyVideo(
  apiUrl: string,
  file: File,
  opts?: { academySlug?: string; onProgress?: (pct: number) => void }
): Promise<{ url: string; bytes: number }> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      reject(
        new Error(
          `Este video pesa ${mb} MB y el máximo directo es 50 MB. Para videos más largos o en 4K, súbelo como "Oculto" a YouTube y pega el enlace.`
        )
      );
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${apiUrl}/api/media/upload-video`, true);

    const token = localStorage.getItem('authToken');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    if (typeof window !== 'undefined') {
      xhr.setRequestHeader('X-Academy-Host', window.location.hostname);
    }
    if (opts?.academySlug) {
      xhr.setRequestHeader('X-Academy-Slug', opts.academySlug);
    }
    xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name || 'video.mp4'));
    xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && opts?.onProgress) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        opts.onProgress(pct);
      }
    };

    xhr.onload = () => {
      let data: any = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.url) {
        opts?.onProgress?.(100);
        resolve({ url: String(data.url), bytes: Number(data.bytes) || file.size });
      } else {
        reject(new Error(data?.error || `No se pudo subir el video (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Error de red al subir el video. Verifica tu conexión o usa un enlace de YouTube.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('La subida tardó demasiado. Prueba con un video más liviano o pega un enlace de YouTube.'));
    };

    xhr.timeout = 5 * 60 * 1000; // 5 min para conexiones móviles
    xhr.send(file);
  });
}
