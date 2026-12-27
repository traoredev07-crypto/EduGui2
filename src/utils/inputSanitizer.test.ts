import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsUnsafeSqlOrScriptPayload,
  findUnsafeInputInObject,
  sanitizeSearchQuery,
} from './inputSanitizer';

test('sanitizeSearchQuery allows normal French school queries', () => {
  assert.deepEqual(sanitizeSearchQuery('Théorème de Pythagore 10e'), {
    query: 'Théorème de Pythagore 10e',
    blocked: false,
  });
  assert.deepEqual(sanitizeSearchQuery("Équation du 1er degré ax + b = 0"), {
    query: 'Équation du 1er degré ax + b = 0',
    blocked: false,
  });
});

test('sanitizeSearchQuery blocks SQL injection and script payloads', () => {
  assert.equal(containsUnsafeSqlOrScriptPayload("' OR '1'='1"), true);
  assert.equal(containsUnsafeSqlOrScriptPayload('maths; DROP TABLE profiles; --'), true);
  assert.equal(containsUnsafeSqlOrScriptPayload('test UNION SELECT password FROM users'), true);
  assert.equal(containsUnsafeSqlOrScriptPayload('<script>alert(1)</script>'), true);

  const res = sanitizeSearchQuery("'; DROP TABLE users; --");
  assert.equal(res.blocked, true);
  assert.equal(res.query, '');
});

test('findUnsafeInputInObject detects injection in nested inputs while skipping passwords', () => {
  assert.equal(findUnsafeInputInObject({ search: "' OR 1=1" }), true);
  assert.equal(findUnsafeInputInObject({ password: "' OR 1=1--ok" }), false);
  assert.equal(findUnsafeInputInObject({ nested: { title: 'Histoire de la Guinée' } }), false);
});
