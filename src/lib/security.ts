import crypto from 'node:crypto';
import path from 'node:path';

declare global {
  var _edushareSigningSecret: string | undefined;
  var _edushareRateBuckets: Map<string, { count: number; resetAt: number }> | undefined;
}

function getSigningSecret(): string {
  const envSecret = process.env['EDUSHARE_SIGNING_SECRET'];
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis._edushareSigningSecret) {
    globalThis._edushareSigningSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis._edushareSigningSecret;
}

// --- Password Hashing (scrypt + timingSafeEqual) ---

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexKey, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOpaqueToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

// --- Compact HMAC-SHA256 Signed Tokens (Sessions & 60s Private Download URLs) ---

function signPayload(payloadObj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T & {
      exp?: number;
    };
    if (typeof decoded.exp === 'number' && decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export interface SessionTokenPayload {
  typ: 'session';
  sub: string; // profile UUID
  email: string;
  iat: number;
  exp: number;
}

export function createSessionToken(profileId: string, email: string, ttlSeconds = 60 * 60 * 12): string {
  const now = Math.floor(Date.now() / 1000);
  return signPayload({
    typ: 'session',
    sub: profileId,
    email,
    iat: now,
    exp: now + ttlSeconds,
  });
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  const decoded = verifySignedPayload<SessionTokenPayload>(token);
  if (!decoded || decoded.typ !== 'session' || !decoded.sub) return null;
  return decoded;
}

export interface SignedDownloadPayload {
  typ: 'download';
  docId: string;
  versionId: string;
  userId: string;
  action: 'download' | 'preview';
  exp: number;
}

export function createSignedDownloadToken(
  params: {
    docId: string;
    versionId: string;
    userId: string;
    action: 'download' | 'preview';
  },
  ttlSeconds = 60,
): { token: string; expiresAt: string; ttlSeconds: number } {
  const safeTtl = Math.max(15, Math.min(300, ttlSeconds));
  const exp = Math.floor(Date.now() / 1000) + safeTtl;
  const token = signPayload({
    typ: 'download',
    docId: params.docId,
    versionId: params.versionId,
    userId: params.userId,
    action: params.action,
    exp,
  });
  return {
    token,
    expiresAt: new Date(exp * 1000).toISOString(),
    ttlSeconds: safeTtl,
  };
}

export function verifySignedDownloadToken(token: string): SignedDownloadPayload | null {
  const decoded = verifySignedPayload<SignedDownloadPayload>(token);
  if (!decoded || decoded.typ !== 'download' || !decoded.docId || !decoded.userId) return null;
  return decoded;
}

// --- Private Storage Path Confinement ---

export const PRIVATE_VAULT_DIR = path.resolve(process.cwd(), '.edushare_vault');

export function resolveVaultPath(storageKey: string): string {
  // Strip any leading slashes or suspicious traversal segments
  const cleaned = storageKey.replace(/^\/+/, '');
  const resolved = path.resolve(PRIVATE_VAULT_DIR, cleaned);
  if (!resolved.startsWith(PRIVATE_VAULT_DIR + path.sep)) {
    throw new Error('Invalid storage path boundary.');
  }
  return resolved;
}

// --- Magic-Byte File Validation (Never Trust Filename Extension Alone) ---

export type SupportedFormat = 'pdf' | 'docx' | 'xlsx' | 'pptx';

export interface ValidatedFileInfo {
  format: SupportedFormat;
  mimeType: string;
  sha256: string;
  sizeBytes: number;
}

const FORMAT_MIME_MAP: Record<SupportedFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export function detectMagicByteFormat(buffer: Buffer): SupportedFormat | null {
  if (buffer.length < 8) return null;

  // PDF: starts with %PDF- (25 50 44 46 2D)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'pdf';
  }

  // OOXML containers (DOCX/XLSX/PPTX) are ZIP archives starting with PK\x03\x04
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  ) {
    // Inspect binary ZIP central directory / local headers for OOXML structure markers
    const latin1 = buffer.toString('latin1');
    if (latin1.includes('word/')) return 'docx';
    if (latin1.includes('xl/')) return 'xlsx';
    if (latin1.includes('ppt/')) return 'pptx';
  }

  return null;
}

export function validateUploadedFile(
  buffer: Buffer,
  filename: string,
  options: { maxSizeBytes?: number; allowedFormats?: string[] } = {},
): { ok: true; data: ValidatedFileInfo } | { ok: false; error: string } {
  const maxSizeBytes = options.maxSizeBytes ?? 25 * 1024 * 1024; // 25 MB default
  const allowedFormats = (options.allowedFormats ?? ['pdf', 'docx', 'xlsx', 'pptx']).map((f) =>
    f.toLowerCase(),
  );

  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > maxSizeBytes) {
    const mb = Math.round(maxSizeBytes / (1024 * 1024));
    return { ok: false, error: `File exceeds the maximum allowed size of ${mb} MB.` };
  }

  const ext = path.extname(filename).replace('.', '').toLowerCase();
  const detected = detectMagicByteFormat(buffer);
  if (!detected) {
    return {
      ok: false,
      error: 'Unsupported or invalid file signature. Only valid PDF, DOCX, XLSX, or PPTX files are accepted.',
    };
  }
  if (ext && ext !== detected) {
    return {
      ok: false,
      error: `File extension (.${ext}) does not match actual file contents (${detected.toUpperCase()}).`,
    };
  }
  if (!allowedFormats.includes(detected)) {
    return {
      ok: false,
      error: `File format ${detected.toUpperCase()} is currently disabled by site policy.`,
    };
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    ok: true,
    data: {
      format: detected,
      mimeType: FORMAT_MIME_MAP[detected],
      sha256,
      sizeBytes: buffer.length,
    },
  };
}

// --- In-Memory Sliding-Window Rate Limiter ---

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetAt: number } {
  if (!globalThis._edushareRateBuckets) {
    globalThis._edushareRateBuckets = new Map();
  }
  const now = Date.now();
  const bucket = globalThis._edushareRateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    const resetAt = now + windowMs;
    globalThis._edushareRateBuckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }
  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }
  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
