/**
 * Client & server input hardening helpers.
 * Neutralizes control bytes, suspicious SQL-injection patterns, and script tags
 * while keeping normal French text, accents, and math terms intact.
 */

const SQL_INJECTION_PATTERNS: RegExp[] = [
  /(\bunion\b\s+(all\s+)?\bselect\b)/i,
  /(\bselect\b[\s\S]{1,40}\bfrom\b)/i,
  /(;\s*(drop|delete|truncate|alter|insert|update|create|exec|execute)\b)/i,
  /(--\s|\/\*|\*\/)/,
  /(['"]\s*(or|and)\s+['"]?[a-z0-9]+['"]?\s*=\s*['"]?[a-z0-9]+['"]?)/i,
  /(\b(sleep|benchmark|pg_sleep|waitfor\s+delay|xp_cmdshell|information_schema)\b)/i,
];

const SCRIPT_INJECTION_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /\bon(error|load|click|mouseover)\s*=/i,
];

export function stripControlCharacters(raw: string): string {
  return String(raw || '').replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ');
}

export function containsUnsafeSqlOrScriptPayload(raw: string): boolean {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  const cleaned = stripControlCharacters(raw);
  return (
    SQL_INJECTION_PATTERNS.some((re) => re.test(cleaned)) ||
    SCRIPT_INJECTION_PATTERNS.some((re) => re.test(cleaned))
  );
}

/**
 * Sanitizes a user search string.
 * Returns { query, blocked } so UI can safely filter local records and warn cleanly if needed.
 */
export function sanitizeSearchQuery(
  raw: string,
  maxLength = 80
): { query: string; blocked: boolean } {
  const cleaned = stripControlCharacters(raw).slice(0, maxLength);
  if (containsUnsafeSqlOrScriptPayload(cleaned)) {
    return { query: '', blocked: true };
  }
  return { query: cleaned, blocked: false };
}

/**
 * Recursively inspects incoming JSON body strings for obvious SQL/script injection payloads.
 */
export function findUnsafeInputInObject(
  value: unknown,
  depth = 0,
  skipKeys: ReadonlySet<string> = new Set(['password', 'encodedHash', 'imageBase64', 'audioBase64'])
): boolean {
  if (depth > 6 || value === null || value === undefined) return false;
  if (typeof value === 'string') {
    return containsUnsafeSqlOrScriptPayload(value);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 100).some((item) => findUnsafeInputInObject(item, depth + 1, skipKeys));
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (skipKeys.has(k)) continue;
      if (findUnsafeInputInObject(v, depth + 1, skipKeys)) return true;
    }
  }
  return false;
}
