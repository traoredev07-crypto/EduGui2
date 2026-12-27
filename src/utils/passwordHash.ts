import crypto from 'crypto';

export const SCRYPT_N = 16384;
export const SCRYPT_R = 8;
export const SCRYPT_P = 1;
export const SCRYPT_KEYLEN = 64;
export const SCRYPT_SALT_BYTES = 16;
export const MAX_PASSWORD_LENGTH = 128;

const SCRYPT_FORMAT_REGEX = /^scrypt\$N=(\d+),r=(\d+),p=(\d+)\$([0-9a-f]{32})\$([0-9a-f]{128})$/;

export interface PasswordHashResult {
  encoded: string;
  algorithm: 'scrypt';
  saltHex: string;
  digestHex: string;
  params: { N: number; r: number; p: number; keylen: number };
  durationMs: number;
}

function deriveScryptKey(
  password: string,
  salt: Buffer,
  N: number,
  r: number,
  p: number,
  keylen: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, { N, r, p }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export function validatePasswordInput(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Le mot de passe doit être une chaîne de caractères.' };
  }
  if (raw.length === 0) {
    return { ok: false, error: 'Veuillez saisir un mot de passe.' };
  }
  if (raw.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: `Le mot de passe ne doit pas dépasser ${MAX_PASSWORD_LENGTH} caractères.` };
  }
  return { ok: true, value: raw };
}

/**
 * Generates a unique salted scrypt hash using Node.js native crypto.
 * Output format: scrypt$N=16384,r=8,p=1$<32-hex-salt>$<128-hex-key>
 */
export async function hashPassword(password: string): Promise<PasswordHashResult> {
  const check = validatePasswordInput(password);
  if (!check.ok) {
    throw new Error(check.error);
  }
  const salt = crypto.randomBytes(SCRYPT_SALT_BYTES);
  const start = Date.now();
  const derived = await deriveScryptKey(
    check.value,
    salt,
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    SCRYPT_KEYLEN
  );
  const durationMs = Math.max(0, Date.now() - start);
  const saltHex = salt.toString('hex');
  const digestHex = derived.toString('hex');
  return {
    encoded: `scrypt$N=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$${saltHex}$${digestHex}`,
    algorithm: 'scrypt',
    saltHex,
    digestHex,
    params: { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, keylen: SCRYPT_KEYLEN },
    durationMs,
  };
}

/**
 * Verifies a candidate password against an encoded scrypt hash using constant-time comparison.
 */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const check = validatePasswordInput(password);
  if (!check.ok || typeof encodedHash !== 'string') return false;

  const match = SCRYPT_FORMAT_REGEX.exec(encodedHash.trim());
  if (!match) return false;

  const N = Number(match[1]);
  const r = Number(match[2]);
  const p = Number(match[3]);
  // Enforce safe bounds to prevent malicious DoS parameters
  if (N !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P) return false;

  const salt = Buffer.from(match[4], 'hex');
  const expected = Buffer.from(match[5], 'hex');
  const derived = await deriveScryptKey(check.value, salt, N, r, p, expected.length);

  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
