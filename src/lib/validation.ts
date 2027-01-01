/**
 * Reusable server-side input validation, upload inspection, and safe error utilities.
 */

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ALLOWED_USER_STATUSES = ['active', 'suspended', 'inactive'] as const;
export type AllowedUserStatus = (typeof ALLOWED_USER_STATUSES)[number];

export const MIN_PRICE_PAISE = 100; // ₹1.00
export const MAX_PRICE_PAISE = 5000000; // ₹50,000.00

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isValidUserStatus(value: unknown): value is AllowedUserStatus {
  return (
    typeof value === 'string' &&
    (ALLOWED_USER_STATUSES as readonly string[]).includes(value)
  );
}

export function clampInt(
  raw: string | number | null | undefined,
  min: number,
  max: number,
  fallback: number
): number {
  const parsed = typeof raw === 'number' ? raw : parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLength);
}

export function isValidSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidEmail(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.toLowerCase().trim();
  if (trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidPhone(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && /^[+\d\s\-().]+$/.test(trimmed);
}

export function validatePaisePrice(
  value: unknown,
  options: { allowZero?: boolean; min?: number; max?: number } = {}
): { valid: boolean; paise: number; error?: string } {
  const min = options.min ?? MIN_PRICE_PAISE;
  const max = options.max ?? MAX_PRICE_PAISE;
  const num = Number(value);

  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { valid: false, paise: 0, error: 'Price must be a valid integer amount in paise.' };
  }
  if (num === 0 && options.allowZero) {
    return { valid: true, paise: 0 };
  }
  if (num < min || num > max) {
    return {
      valid: false,
      paise: 0,
      error: `Price must be between ₹${min / 100} and ₹${max / 100}.`,
    };
  }
  return { valid: true, paise: num };
}

export interface DetectedImageType {
  mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  ext: 'png' | 'jpg' | 'webp' | 'gif';
}

/**
 * Inspect binary magic bytes to determine real image format.
 * Rejects spoofed HTML, SVG, SQL, scripts, or executables disguised with image MIME types.
 */
export function detectImageType(
  buffer: Buffer,
  options: { allowGif?: boolean } = {}
): DetectedImageType | null {
  if (!buffer || buffer.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  // GIF: GIF87a or GIF89a
  if (options.allowGif && buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') {
      return { mime: 'image/gif', ext: 'gif' };
    }
  }

  return null;
}

/**
 * Extract the best-effort client IP from reverse proxy headers for rate limiting.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'unknown';
}

/**
 * Never expose raw stack traces, SQL errors, or provider secrets to clients.
 */
export function safeClientError(fallback: string): string {
  return fallback;
}
