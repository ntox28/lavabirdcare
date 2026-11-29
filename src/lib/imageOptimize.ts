export const ALLOWED_CLIENT_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_CLIENT_UPLOAD_BYTES = 5 * 1024 * 1024;
const TARGET_MAX_DIMENSION = 1280;

export function validateImageFileClient(file: File): string | null {
  if (!ALLOWED_CLIENT_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_CLIENT_IMAGE_TYPES)[number])) {
    return `Format "${file.name}" tidak didukung. Gunakan JPG, PNG, atau WebP.`;
  }
  if (file.size > MAX_CLIENT_UPLOAD_BYTES * 3) {
    return `Ukuran "${file.name}" terlalu besar untuk diproses.`;
  }
  return null;
}

export async function optimizeImageForUpload(file: File): Promise<File> {
  if (
    !ALLOWED_CLIENT_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_CLIENT_IMAGE_TYPES)[number]
    )
  ) {
    throw new Error('Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP.');
  }

  return new Promise<File>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const { width, height } = img;
        const maxSide = Math.max(width, height);

        if (maxSide <= TARGET_MAX_DIMENSION && file.size <= 1.2 * 1024 * 1024) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        const scale = maxSide > TARGET_MAX_DIMENSION ? TARGET_MAX_DIMENSION / maxSide : 1;
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);

        const outputMime =
          file.type === 'image/png' ? 'image/png' : 'image/jpeg';

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            if (blob.size > MAX_CLIENT_UPLOAD_BYTES) {
              reject(new Error('Ukuran gambar setelah optimasi masih melebihi 5 MB.'));
              return;
            }
            const ext = outputMime === 'image/png' ? '.png' : '.jpg';
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'bird-photo';
            resolve(
              new File([blob], `${baseName}${ext}`, {
                type: outputMime,
                lastModified: Date.now(),
              })
            );
          },
          outputMime,
          outputMime === 'image/jpeg' ? 0.85 : undefined
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Berkas "${file.name}" tidak dapat dibaca sebagai gambar.`));
    };

    img.src = objectUrl;
  });
}
