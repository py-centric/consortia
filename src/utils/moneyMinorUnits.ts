/**
 * [INV-ZAR-CENTS] Integer minor-unit monetary utilities (64-bit bigint cents).
 * Zero floating-point money storage, transport, or arithmetic.
 */
import type { CurrencyCode } from '../types/corporate.ts';
export type { CurrencyCode };

export const CENTS_PER_UNIT = 100n;
export const CENTS_PER_THOUSAND = 100_000n;
export const CENTS_PER_MILLION = 100_000_000n;
export const CENTS_PER_BILLION = 100_000_000_000n;
export const CENTS_PER_TRILLION = 100_000_000_000_000n;

/**
 * Deterministic FX rates to USD expressed in basis points (10_000n = 1.0000 USD).
 * Stored as integer scaling factors so all currency conversion remains in bigint space.
 */
export const FX_TO_USD_BPS: Record<string, bigint> = {
  $: 10_000n,
  USD: 10_000n,
  US$: 10_000n,
  '€': 10_800n,
  EUR: 10_800n,
  '£': 12_700n,
  GBP: 12_700n,
  R: 550n,
  ZAR: 550n,
  '¥': 67n,
  JPY: 67n,
  '₩': 7n,
  KRW: 7n,
  C$: 7_300n,
  CAD: 7_300n,
};

/**
 * Rounded half-up bigint division: round(numerator / denominator).
 */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) {
    throw new RangeError('Division by zero in bigint monetary calculation');
  }
  const neg = (numerator < 0n) !== (denominator < 0n);
  const absNum = numerator < 0n ? -numerator : numerator;
  const absDen = denominator < 0n ? -denominator : denominator;
  const q = (absNum + absDen / 2n) / absDen;
  return neg ? -q : q;
}

/**
 * Parses a decimal string or finite number scaled by an integer unit multiplier
 * (e.g. multiplier = 100n for dollars->cents, 100_000_000n for $M->cents, 100_000_000_000n for $B->cents)
 * without floating-point accumulation errors.
 */
export function parseScaledDecimalToCents(
  raw: string | number | bigint,
  unitMultiplier: bigint = CENTS_PER_UNIT
): bigint {
  if (typeof raw === 'bigint') {
    return (raw * unitMultiplier) / CENTS_PER_UNIT;
  }
  const str =
    typeof raw === 'number'
      ? Number.isFinite(raw)
        ? raw.toFixed(6)
        : '0'
      : raw.replace(/,/g, '').trim();

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(str);
  if (!match) return 0n;

  const sign = match[1] === '-' ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fracRaw = match[3] ?? '';
  const scaleDigits = fracRaw.length;
  const scalePow = 10n ** BigInt(scaleDigits);
  const fracInt = scaleDigits > 0 ? BigInt(fracRaw) : 0n;

  const wholeCents = whole * unitMultiplier;
  const fracCents =
    scaleDigits > 0 ? divRoundHalfUp(fracInt * unitMultiplier, scalePow) : 0n;

  return sign * (wholeCents + fracCents);
}

/**
 * Computes `cents * bps / 10_000n` in exact bigint space.
 */
export function applyBpsToCents(cents: bigint, bps: bigint): bigint {
  return divRoundHalfUp(cents * bps, 10_000n);
}

/**
 * Computes `cents * pct / 100` where pct may have up to 2 decimal places (converted to integer bps).
 */
export function applyPctToCents(cents: bigint, pct: number): bigint {
  if (!Number.isFinite(pct) || pct === 0) return 0n;
  const bps = BigInt(Math.round(pct * 100));
  return divRoundHalfUp(cents * bps, 10_000n);
}

/**
 * Computes `cents * ratio` where ratio is a bounded dimensionless scalar (e.g. 0.036 or 1.12),
 * scaled to 1_000_000 parts per million in bigint space.
 */
export function scaleCentsByRatio(cents: bigint, ratio: number): bigint {
  if (!Number.isFinite(ratio) || ratio === 0) return 0n;
  const ppm = BigInt(Math.round(ratio * 1_000_000));
  return divRoundHalfUp(cents * ppm, 1_000_000n);
}

/**
 * Computes `(numeratorCents / denominatorCents) * 100` as a display percentage rounded to `decimals`.
 */
export function centsRatioPct(
  numeratorCents: bigint,
  denominatorCents: bigint,
  decimals = 1
): number {
  if (denominatorCents === 0n) return 0;
  const factor = 10n ** BigInt(decimals);
  const scaled = divRoundHalfUp(numeratorCents * 100n * factor, denominatorCents);
  return Number(scaled) / Number(factor);
}

/**
 * Computes integer-cent ratio `(numeratorCents / denominatorCents)` rounded to 2 decimals.
 */
export function centsRatio(
  numeratorCents: bigint,
  denominatorCents: bigint,
  decimals = 2
): number {
  if (denominatorCents === 0n) return 0;
  const factor = 10n ** BigInt(decimals);
  const scaled = divRoundHalfUp(numeratorCents * factor, denominatorCents);
  return Number(scaled) / Number(factor);
}

/**
 * Parses formatted valuation/revenue strings like "$2.14T", "€334.2B", "¥36.8T ($242B)",
 * "R418.0B", "$850M" into normalized USD cents (`bigint`).
 */
export function parseMoneyStringToUsdCents(raw?: string): bigint {
  if (!raw || typeof raw !== 'string') return 0n;
  const trimmed = raw.trim();
  if (!trimmed) return 0n;

  // Prefer explicit parenthetical USD conversion if present, e.g. "¥36.8T ($242B)"
  const usdParenMatch = trimmed.match(/\(\$([0-9.,]+)\s*([TBMK]?)\)/i);
  if (usdParenMatch) {
    const unit = usdParenMatch[2].toUpperCase();
    const mult =
      unit === 'T'
        ? CENTS_PER_TRILLION
        : unit === 'M'
          ? CENTS_PER_MILLION
          : unit === 'K'
            ? CENTS_PER_THOUSAND
            : CENTS_PER_BILLION;
    return parseScaledDecimalToCents(usdParenMatch[1], mult);
  }

  const cleaned = trimmed.replace(/,/g, '');
  const match = cleaned.match(
    /(US\$|C\$|ZAR|[€£¥₩$R])?\s*([0-9]+(?:\.[0-9]+)?)\s*([TBMK])?\b/i
  );
  if (!match) return 0n;

  const rawSymbol = match[1] ?? '$';
  const symbolKey =
    FX_TO_USD_BPS[rawSymbol] !== undefined
      ? rawSymbol
      : rawSymbol.toUpperCase();
  const fxBps = FX_TO_USD_BPS[symbolKey] ?? 10_000n;

  const unit = (match[3] ?? 'B').toUpperCase();
  const mult =
    unit === 'T'
      ? CENTS_PER_TRILLION
      : unit === 'M'
        ? CENTS_PER_MILLION
        : unit === 'K'
          ? CENTS_PER_THOUSAND
          : CENTS_PER_BILLION;

  const localCents = parseScaledDecimalToCents(match[2], mult);
  if (localCents <= 0n) return 0n;
  return applyBpsToCents(localCents, fxBps);
}

/**
 * Parses a local-currency formatted debt/balance string (e.g. "R418.0B", "€38.4B", "$28.5B")
 * into native currency cents (`bigint`) without FX conversion.
 */
export function parseLocalCurrencyToCents(formatted: string): {
  currencyPrefix: string;
  amountCents: bigint;
  unitSuffix: 'B' | 'T';
} {
  const trimmed = formatted.trim();
  const match = trimmed.match(/^([^\d.-]*)([\d,.]+)\s*([BT])/i);
  if (!match) {
    return {
      currencyPrefix: '$',
      amountCents: 25n * CENTS_PER_BILLION,
      unitSuffix: 'B',
    };
  }
  const currencyPrefix = match[1] || '$';
  const unitSuffix = match[3].toUpperCase() === 'T' ? 'T' : 'B';
  const mult = unitSuffix === 'T' ? CENTS_PER_TRILLION : CENTS_PER_BILLION;
  const parsed = parseScaledDecimalToCents(match[2], mult);
  return {
    currencyPrefix,
    amountCents: parsed > 0n ? parsed : 25n * CENTS_PER_BILLION,
    unitSuffix,
  };
}

/**
 * Formats integer cents in billions/millions compact form (e.g. "$12.34B", "$450M").
 */
export function formatUsdCentsCompact(cents: bigint): string {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const sign = neg ? '-' : '';

  if (abs >= 100n * CENTS_PER_BILLION) {
    // 1 decimal place in billions
    const tenths = divRoundHalfUp(abs * 10n, CENTS_PER_BILLION);
    const whole = tenths / 10n;
    const rem = tenths % 10n;
    return `${sign}$${whole.toString()}.${rem.toString()}B`;
  }
  if (abs >= CENTS_PER_BILLION) {
    // 2 decimal places in billions
    const hundredths = divRoundHalfUp(abs * 100n, CENTS_PER_BILLION);
    const whole = hundredths / 100n;
    const rem = hundredths % 100n;
    return `${sign}$${whole.toString()}.${rem.toString().padStart(2, '0')}B`;
  }
  const millions = divRoundHalfUp(abs, CENTS_PER_MILLION);
  return `${sign}$${millions.toString()}M`;
}

/**
 * Formats integer cents in billions/trillions form (e.g. "$2.14T", "$418.0B").
 */
export function formatUsdCentsTrillionOrBillion(cents: bigint): string {
  if (cents <= 0n) return '$0.0B';
  if (cents >= CENTS_PER_TRILLION) {
    const hundredths = divRoundHalfUp(cents * 100n, CENTS_PER_TRILLION);
    const whole = hundredths / 100n;
    const rem = hundredths % 100n;
    return `$${whole.toString()}.${rem.toString().padStart(2, '0')}T`;
  }
  const tenths = divRoundHalfUp(cents * 10n, CENTS_PER_BILLION);
  const whole = tenths / 10n;
  const rem = tenths % 10n;
  return `$${whole.toString()}.${rem.toString()}B`;
}

/**
 * Formats native-currency cents in debt maturity schedules (e.g. "$12.3B", "R418B").
 */
export function formatDebtCentsValue(
  amountCents: bigint,
  currencyPrefix: string,
  unitSuffix: 'B' | 'T'
): string {
  const unitDiv = unitSuffix === 'T' ? CENTS_PER_TRILLION : CENTS_PER_BILLION;
  const abs = amountCents < 0n ? -amountCents : amountCents;
  const sign = amountCents < 0n ? '-' : '';

  if (abs >= 100n * unitDiv) {
    const whole = divRoundHalfUp(abs, unitDiv);
    return `${sign}${currencyPrefix}${whole.toString()}${unitSuffix}`;
  }
  if (abs >= 10n * unitDiv) {
    const tenths = divRoundHalfUp(abs * 10n, unitDiv);
    const whole = tenths / 10n;
    const rem = tenths % 10n;
    return `${sign}${currencyPrefix}${whole.toString()}.${rem.toString()}${unitSuffix}`;
  }
  const hundredths = divRoundHalfUp(abs * 100n, unitDiv);
  const whole = hundredths / 100n;
  const rem = hundredths % 100n;
  return `${sign}${currencyPrefix}${whole.toString()}.${rem.toString().padStart(2, '0')}${unitSuffix}`;
}
