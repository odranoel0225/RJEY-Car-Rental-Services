const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isValidEntityId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && SAFE_ID_REGEX.test(id);
}

export function sanitizeString(value: string, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

const SAFE_IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  if (SAFE_IMAGE_DATA_URL_REGEX.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 180;
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.trim();
  return cleaned.length >= 7 && cleaned.length <= 40 && /^[+\d\s\-()]+$/.test(cleaned);
}

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export function validateImageFile(
  file: File,
  maxSizeMb: number
): { valid: true } | { valid: false; reason: string } {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
    return { valid: false, reason: 'Only JPG, PNG, or WebP images are permitted.' };
  }
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, reason: `Image must be under ${maxSizeMb} MB.` };
  }
  return { valid: true };
}

export async function compressImageToDataUrl(
  file: File,
  maxDataUrlLength = 260000
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to decode image file.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser image processing is unavailable.');
    }

    const maxDimensions = [1200, 960, 720, 540, 400];
    const qualities = [0.82, 0.7, 0.56, 0.42];

    for (const maxDim of maxDimensions) {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const quality of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= maxDataUrlLength && SAFE_IMAGE_DATA_URL_REGEX.test(dataUrl)) {
          return dataUrl;
        }
      }
    }

    throw new Error('Image is too complex to compress cleanly. Please upload a smaller screenshot.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
