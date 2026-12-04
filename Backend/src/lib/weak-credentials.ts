/**
 * Credentials that have been published in this repository, its docs or its history, plus
 * trivially guessable values. Production refuses all of them (rules §8/§23, audit #4).
 */
const KNOWN_DEFAULT_PASSWORDS = new Set(
  ["Musafir@0343", "ChangeMeAdmin123!", "ChangeMe123!", "password", "admin", "admin123", "Password123!"].map((value) =>
    value.toLowerCase(),
  ),
);

const KNOWN_DEFAULT_PASSCODES = new Set(["0343", "1234", "0000", "1111", "4321", "1212", "9999"]);

const MIN_PRODUCTION_PASSWORD_LENGTH = 12;

export function isWeakAdminPasscode(passcode: string): boolean {
  const value = passcode.trim();
  if (KNOWN_DEFAULT_PASSCODES.has(value)) {
    return true;
  }
  // Every digit identical (e.g. 7777) or a straight ascending/descending run (e.g. 3456).
  const digits = [...value].map(Number);
  const steps = digits.slice(1).map((digit, index) => digit - (digits[index] ?? 0));
  return steps.every((step) => step === 0) || steps.every((step) => step === 1) || steps.every((step) => step === -1);
}

export function isWeakAdminPassword(password: string): boolean {
  if (password.length < MIN_PRODUCTION_PASSWORD_LENGTH) {
    return true;
  }
  if (KNOWN_DEFAULT_PASSWORDS.has(password.toLowerCase())) {
    return true;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length;
  return classes < 3;
}

/** Placeholder secrets copied from `.env.example`. */
export function isWeakSecretValue(secret: string): boolean {
  return /replace-with|not-a-real-secret|changeme|change_me/i.test(secret);
}
