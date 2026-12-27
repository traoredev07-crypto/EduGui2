import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentReferralCode,
  extractStudentAuthToken,
  normalizeReferralCode,
  normalizeStudentAccountKey,
  parseCookieHeader,
  signStudentSessionToken,
  validateStudentPseudo,
  verifyStudentSessionToken,
} from './studentAuth';

test('normalizeStudentAccountKey normalizes accents, spacing, and casing', () => {
  assert.equal(normalizeStudentAccountKey('  Aïssatou   Diallo '), 'aissatou diallo');
  assert.equal(normalizeStudentAccountKey('MAMADOU BARRY'), 'mamadou barry');
});

test('validateStudentPseudo and referral codes enforce safe handles', () => {
  const ok = validateStudentPseudo(' @Aminata_10e ');
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value, 'Aminata_10e');
    assert.equal(ok.key, 'aminata_10e');
  }
  assert.equal(validateStudentPseudo('a').ok, false);
  assert.equal(validateStudentPseudo('admin').ok, false);
  assert.equal(validateStudentPseudo("user'; DROP TABLE").ok, false);
  assert.equal(normalizeReferralCode(' @edu-7f2a1b '), 'EDU-7F2A1B');
  assert.match(buildStudentReferralCode('user-123'), /^EDU-[A-F0-9]{6}$/);
});

test('signStudentSessionToken and verifyStudentSessionToken roundtrip & reject tampering', () => {
  const secret = 'test-secret-key-32-bytes-minimum-value';
  const now = 1_700_000_000_000;
  const token = signStudentSessionToken(
    { uid: 'user-123', displayName: 'Aminata Diallo', gradeLevel: '10e', pseudo: 'aminata_10e' },
    secret,
    3600,
    now
  );

  const verified = verifyStudentSessionToken(token, secret, now + 10_000);
  assert.ok(verified);
  assert.equal(verified?.uid, 'user-123');
  assert.equal(verified?.gradeLevel, '10e');
  assert.equal(verified?.pseudo, 'aminata_10e');

  const tampered = token.slice(0, -2) + 'xx';
  assert.equal(verifyStudentSessionToken(tampered, secret, now + 10_000), null);
  assert.equal(verifyStudentSessionToken(token, secret, now + 3_700_000), null);
});

test('extractStudentAuthToken prefers Bearer over cookie', () => {
  const cookies = parseCookieHeader('other=1; edugui_sid=cookie-tok');
  assert.equal(cookies.edugui_sid, 'cookie-tok');

  const fromBearer = extractStudentAuthToken({
    authorization: 'Bearer mem-tok',
    cookie: 'edugui_sid=cookie-tok',
  });
  assert.deepEqual(fromBearer, { token: 'mem-tok', source: 'bearer' });

  const fromCookie = extractStudentAuthToken({
    cookie: 'edugui_sid=cookie-tok',
  });
  assert.deepEqual(fromCookie, { token: 'cookie-tok', source: 'cookie' });
});

import {
  findSponsorAccount,
  isPseudoTaken,
  normalizeAccountRegistryByUid,
  resolveAccountForLogin,
  type StoredStudentAccount,
} from './studentAccountStore';
import { buildPseudoAuthEmail } from './supabaseAdmin';

test('duplicate display names are allowed when pseudos are distinct, duplicate pseudos are rejected', () => {
  const first: StoredStudentAccount = {
    uid: 'uid-1',
    key: 'mamadou diallo',
    displayName: 'Mamadou Diallo',
    pseudo: 'mamadou_01',
    pseudoKey: 'mamadou_01',
    referralCode: 'EDU-111111',
    gradeLevel: '10e',
    passwordHash: 'hash1',
    createdAt: 1,
  };
  const second: StoredStudentAccount = {
    uid: 'uid-2',
    key: 'mamadou diallo',
    displayName: 'Mamadou Diallo',
    pseudo: 'mamadou_02',
    pseudoKey: 'mamadou_02',
    referralCode: 'EDU-222222',
    gradeLevel: '9e',
    passwordHash: 'hash2',
    createdAt: 2,
  };

  const registry = normalizeAccountRegistryByUid({
    'mamadou diallo': first,
    'uid-2': second,
  });

  assert.equal(Object.keys(registry).length, 2);
  assert.equal(isPseudoTaken(registry, 'mamadou_01'), true);
  assert.equal(isPseudoTaken(registry, 'mamadou_01', 'uid-1'), false);
  assert.equal(isPseudoTaken(registry, 'mamadou_03'), false);

  assert.equal(resolveAccountForLogin(registry, 'mamadou_02').status, 'found');
  assert.equal(resolveAccountForLogin(registry, '@MAMADOU_01').status, 'found');
  assert.equal(resolveAccountForLogin(registry, 'Mamadou Diallo').status, 'ambiguous_name');

  const sponsor = findSponsorAccount(registry, '@mamadou_01');
  assert.equal(sponsor?.uid, 'uid-1');
  assert.match(buildPseudoAuthEmail('Aminata_24'), /^[a-z0-9._-]+@students\.edugui\.app$/);
});

