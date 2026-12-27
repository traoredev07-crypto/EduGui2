import type { GradeLevel } from '../types';
import {
  buildStudentReferralCode,
  normalizeReferralCode,
  normalizeStudentAccountKey,
} from './studentAuth';

export interface StoredStudentAccount {
  uid: string;
  key: string;
  displayName: string;
  pseudo?: string;
  pseudoKey?: string;
  referralCode?: string;
  referredByUid?: string;
  gradeLevel: GradeLevel;
  passwordHash: string;
  createdAt: number;
}

export function isPseudoTaken(
  accounts: Record<string, StoredStudentAccount>,
  pseudoKey: string,
  excludeUid?: string
): boolean {
  const target = String(pseudoKey || '').trim().toLowerCase();
  if (!target) return false;
  return Object.values(accounts).some(
    (a) => a && a.uid !== excludeUid && String(a.pseudoKey || '').toLowerCase() === target
  );
}

export function findSponsorAccount(
  accounts: Record<string, StoredStudentAccount>,
  rawReferralCode?: string
): StoredStudentAccount | undefined {
  const normalized = normalizeReferralCode(rawReferralCode);
  if (!normalized) return undefined;
  const refLower = normalized.toLowerCase();
  return Object.values(accounts).find((a) => {
    if (!a || !a.uid) return false;
    const code = (a.referralCode || buildStudentReferralCode(a.uid)).toUpperCase();
    return code === normalized || (Boolean(a.pseudoKey) && String(a.pseudoKey).toLowerCase() === refLower);
  });
}

export function normalizeAccountRegistryByUid(
  accounts: Record<string, StoredStudentAccount>
): Record<string, StoredStudentAccount> {
  const next: Record<string, StoredStudentAccount> = {};
  for (const acct of Object.values(accounts || {})) {
    if (acct && acct.uid) {
      next[acct.uid] = acct;
    }
  }
  return next;
}

export type LoginAccountResolution =
  | { status: 'found'; account: StoredStudentAccount }
  | { status: 'ambiguous_name' }
  | { status: 'not_found' };

export function resolveAccountForLogin(
  accounts: Record<string, StoredStudentAccount>,
  rawIdentifier: string
): LoginAccountResolution {
  const cleaned = String(rawIdentifier || '').trim();
  if (!cleaned) return { status: 'not_found' };

  const pseudoKey = cleaned.replace(/^@+/, '').toLowerCase();
  const byPseudo = Object.values(accounts).find(
    (a) => a && a.pseudoKey && a.pseudoKey.toLowerCase() === pseudoKey
  );
  if (byPseudo) {
    return { status: 'found', account: byPseudo };
  }

  const nameKey = normalizeStudentAccountKey(cleaned);
  if (!nameKey) return { status: 'not_found' };

  const byName = Object.values(accounts).filter((a) => {
    if (!a) return false;
    const accountNameKey = a.key || normalizeStudentAccountKey(a.displayName);
    return accountNameKey === nameKey;
  });

  if (byName.length === 1) {
    return { status: 'found', account: byName[0] };
  }
  if (byName.length > 1) {
    return { status: 'ambiguous_name' };
  }
  return { status: 'not_found' };
}
