import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PHOTOS_PER_BIRD = 12;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

const PHOTO_STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'bird-photos');

const MIME_TO_EXT: Record<AllowedImageMime, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function detectImageMimeFromBuffer(buffer: Buffer): AllowedImageMime | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function resolveSafePhotoPath(storageKey: string): string {
  const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolved = path.resolve(PHOTO_STORAGE_ROOT, normalizedKey);
  if (!resolved.startsWith(PHOTO_STORAGE_ROOT + path.sep)) {
    throw new Error('Path penyimpanan foto tidak valid.');
  }
  return resolved;
}

export async function saveBirdPhotoFile(params: {
  birdId: number;
  buffer: Buffer;
  declaredMime: string;
}): Promise<{ storageKey: string; mimeType: AllowedImageMime; fileSizeBytes: number }> {
  if (!Number.isInteger(params.birdId) || params.birdId <= 0) {
    throw new Error('ID burung tidak valid.');
  }

  if (params.buffer.length === 0) {
    throw new Error('File foto kosong.');
  }

  if (params.buffer.length > MAX_PHOTO_SIZE_BYTES) {
    throw new Error('Ukuran file foto melebihi batas maksimum 5 MB.');
  }

  const detectedMime = detectImageMimeFromBuffer(params.buffer);
  if (
    !detectedMime ||
    !ALLOWED_IMAGE_MIME_TYPES.includes(params.declaredMime as AllowedImageMime) ||
    detectedMime !== params.declaredMime
  ) {
    throw new Error(
      'Format file tidak didukung. Gunakan gambar JPG, PNG, atau WebP yang valid.'
    );
  }

  const ext = MIME_TO_EXT[detectedMime];
  const fileName = `${crypto.randomUUID()}${ext}`;
  const storageKey = `${params.birdId}/${fileName}`;
  const targetPath = resolveSafePhotoPath(storageKey);

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, params.buffer, { mode: 0o600 });

  return {
    storageKey,
    mimeType: detectedMime,
    fileSizeBytes: params.buffer.length,
  };
}

export async function readBirdPhotoFile(storageKey: string): Promise<Buffer> {
  const targetPath = resolveSafePhotoPath(storageKey);
  return fs.readFile(targetPath);
}

export async function removeBirdPhotoFile(storageKey: string): Promise<void> {
  try {
    const targetPath = resolveSafePhotoPath(storageKey);
    await fs.unlink(targetPath);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('Failed to remove photo file:', err);
    }
  }
}
