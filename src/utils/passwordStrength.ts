export interface PasswordStrengthInfo {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Très faible' | 'Faible' | 'Moyen' | 'Fort' | 'Très fort';
  entropyBits: number;
  barColor: string;
}

/** Pure client-safe password robustness estimator (never stores or transmits the password). */
export function evaluatePasswordStrength(password: string): PasswordStrengthInfo {
  if (!password) {
    return { score: 0, label: 'Très faible', entropyBits: 0, barColor: 'bg-[#E2E6ED]' };
  }
  const charsetSize =
    (/[a-z]/.test(password) ? 26 : 0) +
    (/[A-Z]/.test(password) ? 26 : 0) +
    (/[0-9]/.test(password) ? 10 : 0) +
    (/[^a-zA-Z0-9]/.test(password) ? 32 : 0);

  const entropyBits =
    charsetSize > 0 ? Math.round(password.length * Math.log2(charsetSize)) : 0;

  if (entropyBits >= 72 && password.length >= 10) {
    return { score: 4, label: 'Très fort', entropyBits, barColor: 'bg-emerald-600' };
  }
  if (entropyBits >= 52 && password.length >= 8) {
    return { score: 3, label: 'Fort', entropyBits, barColor: 'bg-[#1D4ED8]' };
  }
  if (entropyBits >= 36 && password.length >= 6) {
    return { score: 2, label: 'Moyen', entropyBits, barColor: 'bg-amber-500' };
  }
  return { score: 1, label: 'Faible', entropyBits, barColor: 'bg-rose-600' };
}
