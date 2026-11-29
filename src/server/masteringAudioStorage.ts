import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const MAX_AUDIO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_CUSTOM_TRACKS_PER_USER = 30;

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/webm',
] as const;

export type AllowedAudioMime = (typeof ALLOWED_AUDIO_MIME_TYPES)[number];

const AUDIO_STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'mastering-audio');

export function detectAudioMimeFromBuffer(
  buffer: Buffer,
  declaredMime: string
): { mimeType: string; ext: string } | null {
  if (buffer.length < 12) return null;

  // WAV: "RIFF" .... "WAVE"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return { mimeType: 'audio/wav', ext: '.wav' };
  }

  // OGG: "OggS"
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') {
    return { mimeType: 'audio/ogg', ext: '.ogg' };
  }

  // WebM: EBML header 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return { mimeType: 'audio/webm', ext: '.webm' };
  }

  // MP4 / M4A: .... "ftyp"
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { mimeType: 'audio/mp4', ext: '.m4a' };
  }

  // MP3: "ID3" tag OR MPEG audio frame sync (FF E0..FF)
  if (
    buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    // Distinguish AAC ADTS when declared as aac
    if (declaredMime === 'audio/aac' && buffer[0] === 0xff && (buffer[1] & 0xf6) === 0xf0) {
      return { mimeType: 'audio/aac', ext: '.aac' };
    }
    return { mimeType: 'audio/mpeg', ext: '.mp3' };
  }

  return null;
}

export function resolveSafeAudioPath(storageKey: string): string {
  const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolved = path.resolve(AUDIO_STORAGE_ROOT, normalizedKey);
  if (!resolved.startsWith(AUDIO_STORAGE_ROOT + path.sep)) {
    throw new Error('Path penyimpanan audio tidak valid.');
  }
  return resolved;
}

export async function saveCustomAudioFile(params: {
  userUid: string;
  buffer: Buffer;
  declaredMime: string;
}): Promise<{ storageKey: string; mimeType: string; fileSizeBytes: number }> {
  const safeUserFolder = params.userUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeUserFolder) {
    throw new Error('Identitas pengguna tidak valid.');
  }

  if (params.buffer.length === 0) {
    throw new Error('File audio kosong.');
  }

  if (params.buffer.length > MAX_AUDIO_SIZE_BYTES) {
    throw new Error('Ukuran file audio melebihi batas maksimum 15 MB.');
  }

  if (!ALLOWED_AUDIO_MIME_TYPES.includes(params.declaredMime as AllowedAudioMime)) {
    throw new Error(
      'Format audio tidak didukung. Gunakan file MP3, WAV, OGG, M4A, atau WebM.'
    );
  }

  const detected = detectAudioMimeFromBuffer(params.buffer, params.declaredMime);
  if (!detected) {
    throw new Error(
      'Header file audio tidak valid. Pastikan file merupakan rekaman MP3, WAV, OGG, M4A, atau WebM.'
    );
  }

  const fileName = `${crypto.randomUUID()}${detected.ext}`;
  const storageKey = `${safeUserFolder}/${fileName}`;
  const targetPath = resolveSafeAudioPath(storageKey);

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, params.buffer, { mode: 0o600 });

  return {
    storageKey,
    mimeType: detected.mimeType,
    fileSizeBytes: params.buffer.length,
  };
}

export async function readCustomAudioFile(storageKey: string): Promise<Buffer> {
  const targetPath = resolveSafeAudioPath(storageKey);
  return fs.readFile(targetPath);
}

export async function removeCustomAudioFile(storageKey: string): Promise<void> {
  try {
    const targetPath = resolveSafeAudioPath(storageKey);
    await fs.unlink(targetPath);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('Failed to remove mastering audio file:', err);
    }
  }
}
