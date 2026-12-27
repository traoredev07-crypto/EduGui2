import crypto from 'crypto';
import type { GradeLevel } from '../types';

export const SESSION_COOKIE_NAME = 'edugui_sid';
export const VALID_GRADE_LEVELS: readonly GradeLevel[] = ['7e', '8e', '9e', '10e'];
export const REFERRAL_BONUS_XP = 50;

const RESERVED_PSEUDOS = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'edugui',
  'moderator',
  'moderateur',
  'staff',
]);

export interface StudentSessionPayload {
  uid: string;
  displayName: string;
  gradeLevel: GradeLevel;
  pseudo?: string;
  referralCode?: string;
  iat: number;
  exp: number;
}

export function normalizeStudentAccountKey(displayName: string): string {
  return String(displayName || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateStudentName(
  raw: unknown
): { ok: true; value: string; key: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Veuillez saisir votre nom complet.' };
  }
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 50);
  if (cleaned.length < 2) {
    return { ok: false, error: 'Le nom complet doit contenir au moins 2 caractères.' };
  }
  const key = normalizeStudentAccountKey(cleaned);
  if (key.length < 2) {
    return { ok: false, error: 'Veuillez saisir un nom complet valide.' };
  }
  return { ok: true, value: cleaned, key };
}

export function validateStudentPseudo(
  raw: unknown
): { ok: true; value: string; key: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Choisis un pseudo (3 à 24 caractères).' };
  }
  const trimmed = raw.trim().replace(/^@+/, '');
  if (trimmed.length < 3 || trimmed.length > 24) {
    return { ok: false, error: 'Le pseudo doit contenir entre 3 et 24 caractères.' };
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,23}$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Le pseudo utilise uniquement lettres, chiffres, _, . ou -.',
    };
  }
  const key = trimmed.toLowerCase();
  if (RESERVED_PSEUDOS.has(key)) {
    return { ok: false, error: 'Ce pseudo est réservé. Choisis-en un autre.' };
  }
  return { ok: true, value: trimmed, key };
}

export function normalizeReferralCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^@+/, '')
    .toUpperCase()
    .replace(/[^A-Z0-9_.-]/g, '')
    .slice(0, 24);
}

export function buildStudentReferralCode(uid: string): string {
  const digest = crypto.createHash('sha256').update(String(uid)).digest('hex').slice(0, 6).toUpperCase();
  return `EDU-${digest}`;
}

export function validateStudentGrade(
  raw: unknown
): { ok: true; value: GradeLevel } | { ok: false; error: string } {
  if (typeof raw === 'string' && (VALID_GRADE_LEVELS as readonly string[]).includes(raw)) {
    return { ok: true, value: raw as GradeLevel };
  }
  return { ok: false, error: 'Veuillez choisir une classe valide (7e à 10e).' };
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Buffer {
  const padLen = (4 - (input.length % 4)) % 4;
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(normalized, 'base64');
}

export function signStudentSessionToken(
  input: {
    uid: string;
    displayName: string;
    gradeLevel: GradeLevel;
    pseudo?: string;
    referralCode?: string;
  },
  secret: string,
  ttlSeconds = 60 * 60 * 24 * 7,
  nowMs = Date.now()
): string {
  const iat = Math.floor(nowMs / 1000);
  const payload: StudentSessionPayload = {
    uid: input.uid,
    displayName: input.displayName,
    gradeLevel: input.gradeLevel,
    ...(input.pseudo ? { pseudo: input.pseudo } : {}),
    ...(input.referralCode ? { referralCode: input.referralCode } : {}),
    iat,
    exp: iat + Math.max(60, Math.floor(ttlSeconds)),
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(encodedPayload).digest();
  return `${encodedPayload}.${toBase64Url(sig)}`;
}

export function verifyStudentSessionToken(
  token: string,
  secret: string,
  nowMs = Date.now()
): StudentSessionPayload | null {
  if (typeof token !== 'string' || !token.includes('.') || token.length > 2048) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encodedPayload).digest();
  let providedSig: Buffer;
  try {
    providedSig = fromBase64Url(encodedSig);
  } catch {
    return null;
  }
  if (providedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(encodedPayload).toString('utf8')) as Partial<StudentSessionPayload>;
    if (
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.displayName !== 'string' ||
      !parsed.displayName ||
      typeof parsed.gradeLevel !== 'string' ||
      !(VALID_GRADE_LEVELS as readonly string[]).includes(parsed.gradeLevel) ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    const nowSec = Math.floor(nowMs / 1000);
    if (parsed.exp <= nowSec) return null;
    return {
      uid: parsed.uid,
      displayName: parsed.displayName,
      gradeLevel: parsed.gradeLevel as GradeLevel,
      ...(typeof parsed.pseudo === 'string' && parsed.pseudo ? { pseudo: parsed.pseudo } : {}),
      ...(typeof parsed.referralCode === 'string' && parsed.referralCode
        ? { referralCode: parsed.referralCode }
        : {}),
      iat: typeof parsed.iat === 'number' ? parsed.iat : 0,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(rawCookie?: string): Record<string, string> {
  if (typeof rawCookie !== 'string' || !rawCookie.trim()) return {};
  const result: Record<string, string> = {};
  const segments = rawCookie.split(';');
  for (const segment of segments) {
    const idx = segment.indexOf('=');
    if (idx <= 0) continue;
    const key = segment.slice(0, idx).trim();
    const val = segment.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function extractStudentAuthToken(headers: {
  authorization?: string;
  cookie?: string;
}): { token: string; source: 'bearer' | 'cookie' } | null {
  const authHeader = typeof headers.authorization === 'string' ? headers.authorization.trim() : '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookies = parseCookieHeader(headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return null;
}
