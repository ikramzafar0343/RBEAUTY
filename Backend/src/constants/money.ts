/**
 * Exact money arithmetic. Every amount is an integer count of hundredths ("minor units") because
 * PostgreSQL stores money as numeric(12,2). Currency precision (PKR shows whole rupees, USD cents)
 * is applied with explicit half-up rounding to the currency's display step — never with floats.
 */

export const MINOR_SCALE = 2;
const MINOR_PER_MAJOR = 100;
/** numeric(12,2) upper bound, in minor units. */
export const MAX_MINOR = 999_999_999_999;

const DECIMAL_PATTERN = /^(\d{1,10})(?:\.(\d{1,2}))?$/;

function assertMinor(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_MINOR) {
    throw new RangeError(`Money amount out of range: ${value}`);
  }
  return value;
}

/** Parses a numeric(12,2) string such as "1499.50" without floating point. */
export function decimalToMinor(value: string): number {
  const match = DECIMAL_PATTERN.exec(value.trim());
  if (!match) {
    throw new RangeError(`Invalid money value: ${value}`);
  }
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(MINOR_SCALE, "0"));
  return assertMinor(whole * MINOR_PER_MAJOR + fraction);
}

/** Converts a validated major-unit number (≤ 2 decimals) from an API/UI boundary into minor units. */
export function majorToMinor(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Invalid money value: ${value}`);
  }
  return assertMinor(Math.round(value * MINOR_PER_MAJOR));
}

/** numeric(12,2) literal for SQL parameters. */
export function minorToDecimal(minor: number): string {
  assertMinor(minor);
  const whole = Math.trunc(minor / MINOR_PER_MAJOR);
  const fraction = String(minor % MINOR_PER_MAJOR).padStart(MINOR_SCALE, "0");
  return `${whole}.${fraction}`;
}

/** Major-unit number for JSON DTOs (exact for every value with ≤ 2 decimals in the safe range). */
export function minorToMajor(minor: number): number {
  return Number(minorToDecimal(minor));
}

function stepFor(fractionDigits: number): bigint {
  const digits = Math.min(MINOR_SCALE, Math.max(0, Math.trunc(fractionDigits)));
  return 10n ** BigInt(MINOR_SCALE - digits);
}

/** Half-up division of non-negative bigints. */
function divideHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** Rounds minor units to the currency's display precision (e.g. PKR → whole rupees). */
export function roundMinor(minor: number, fractionDigits: number): number {
  assertMinor(minor);
  const step = stepFor(fractionDigits);
  return Number(divideHalfUp(BigInt(minor), step) * step);
}

/**
 * `percent` is a numeric(6,2)-style rate such as 17.5 (%). Result is rounded half-up to the
 * currency step. Uses bigint so amount × rate cannot lose precision.
 */
export function percentOfMinor(minor: number, percent: number, fractionDigits: number): number {
  assertMinor(minor);
  const basisPoints = BigInt(majorToMinor(percent));
  const step = stepFor(fractionDigits);
  const steps = divideHalfUp(BigInt(minor) * basisPoints, 10_000n * step);
  return Number(steps * step);
}
