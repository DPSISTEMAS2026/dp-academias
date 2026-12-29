import { randomUUID } from 'crypto';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/** Tope duro bajo los 10 GB gratis de R2. Cloudflare NO corta el cobro; lo cortamos nosotros. */
export const DEFAULT_GLOBAL_MAX_BYTES = 8_000_000_000;
export const DEFAULT_MAX_FILE_BYTES = 1024 * 1024;
export const DEFAULT_MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const DEFAULT_ACADEMY_VIDEO_MAX_BYTES = 500 * 1024 * 1024;

export function r2Configured() {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID
    && process.env.R2_ACCESS_KEY_ID
    && process.env.R2_SECRET_ACCESS_KEY
    && process.env.R2_BUCKET
    && process.env.R2_PUBLIC_BASE,
  );
}

export function globalMaxBytes() {
  const n = Number(process.env.R2_MAX_BYTES);
  return Number.isFinite(n) && n > 0 ? Math.min(n, DEFAULT_GLOBAL_MAX_BYTES) : DEFAULT_GLOBAL_MAX_BYTES;
}

export function maxFileBytes() {
  const n = Number(process.env.R2_MAX_FILE_BYTES);
  return Number.isFinite(n) && n > 0 ? Math.min(n, DEFAULT_MAX_FILE_BYTES) : DEFAULT_MAX_FILE_BYTES;
}

export function maxVideoBytes() {
  const n = Number(process.env.R2_MAX_VIDEO_BYTES);
  return Number.isFinite(n) && n > 0 ? Math.min(n, DEFAULT_MAX_VIDEO_BYTES) : DEFAULT_MAX_VIDEO_BYTES;
}

export function academyVideoMaxBytes() {
  const n = Number(process.env.R2_ACADEMY_VIDEO_MAX_BYTES);
  return Number.isFinite(n) && n > 0 ? Math.min(n, DEFAULT_ACADEMY_VIDEO_MAX_BYTES) : DEFAULT_ACADEMY_VIDEO_MAX_BYTES;
}

function s3() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  });
}

export async function putAcademyFile({ academiaId, filename, body, contentType }) {
  if (!r2Configured()) {
    const err = new Error('R2 no está configurado.');
    err.code = 'R2_NOT_CONFIGURED';
    throw err;
  }
  const key = `academias/${academiaId}/${filename}`;
  await s3().send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));
  const base = String(process.env.R2_PUBLIC_BASE).replace(/\/$/, '');
  return { key, url: `${base}/${key}`, bytes: Buffer.byteLength(body) };
}

export async function putAcademyStream({ academiaId, filename, stream, contentLength, contentType, folder = 'videos' }) {
  if (!r2Configured()) {
    const err = new Error('R2 no está configurado.');
    err.code = 'R2_NOT_CONFIGURED';
    throw err;
  }
  const key = `academias/${academiaId}/${folder}/${filename}`;
  await s3().send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    Body: stream,
    ContentLength: contentLength,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));
  const base = String(process.env.R2_PUBLIC_BASE).replace(/\/$/, '');
  return { key, url: `${base}/${key}`, bytes: contentLength };
}

export async function deleteAcademyObject(key) {
  if (!r2Configured() || !key) return false;
  await s3().send(new DeleteObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
  }));
  return true;
}

export async function createPresignedPut({ academiaId, bytes, contentType }) {
  if (!r2Configured()) {
    const err = new Error('R2 no está configurado.');
    err.code = 'R2_NOT_CONFIGURED';
    throw err;
  }
  const id = randomUUID();
  const type = contentType || 'image/jpeg';
  const ext = type === 'image/webp' ? 'webp' : (type === 'image/png' ? 'png' : 'jpg');
  const key = `academias/${academiaId}/${id}.${ext}`;
  const cmd = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    ContentType: type,
    ContentLength: bytes,
    CacheControl: 'public, max-age=31536000, immutable',
  });
  const uploadURL = await getSignedUrl(s3(), cmd, { expiresIn: 60 });
  const base = String(process.env.R2_PUBLIC_BASE).replace(/\/$/, '');
  return {
    id,
    key,
    uploadURL,
    method: 'PUT',
    headers: { 'Content-Type': type },
    url: `${base}/${key}`,
  };
}
