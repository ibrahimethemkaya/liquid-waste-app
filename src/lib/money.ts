/**
 * The only place money is computed.
 *
 * Money is integer cents everywhere else in this codebase. Dollars exist only
 * as strings a human typed or a string we render — never as a float, because
 * 0.1 + 0.2 is not 0.3 and a service ticket is a legal document.
 */

export type Cents = number;

const DOLLARS_PATTERN = /^-?\d{1,9}(\.\d{1,2})?$/;

export class MoneyError extends Error {}

/** Parse a user-typed dollar amount into integer cents. Rejects anything a
 *  cash drawer could not represent. */
export function toCents(input: string): Cents {
  const cleaned = input.trim().replace(/[$,\s]/g, '');
  if (cleaned === '') throw new MoneyError('Enter an amount.');
  if (!DOLLARS_PATTERN.test(cleaned)) {
    throw new MoneyError('Enter dollars and cents, like 425 or 425.50.');
  }

  const negative = cleaned.startsWith('-');
  const [whole = '0', fraction = ''] = cleaned.replace('-', '').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) throw new MoneyError('Amount is out of range.');
  return negative ? -cents : cents;
}

/** Same as toCents but returns null instead of throwing — for live form
 *  validation where a half-typed value is normal. */
export function tryToCents(input: string): Cents | null {
  try {
    return toCents(input);
  } catch {
    return null;
  }
}

export function formatCents(cents: Cents, opts: { symbol?: boolean } = {}): string {
  if (!Number.isInteger(cents)) throw new MoneyError('Cents must be an integer.');
  const symbol = opts.symbol ?? true;
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const body = `${Math.trunc(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
  return `${negative ? '-' : ''}${symbol ? '$' : ''}${body}`;
}

/** Cents back to a plain editable dollar string, no symbol, no grouping. */
export function centsToInput(cents: Cents): string {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export function addCents(...values: Cents[]): Cents {
  return values.reduce((sum, v) => {
    if (!Number.isInteger(v)) throw new MoneyError('Cents must be an integer.');
    return sum + v;
  }, 0);
}

/** Multiply cents by a quantity, rounding half away from zero — the rule a
 *  US invoice line uses. */
export function multiplyCents(cents: Cents, quantity: number): Cents {
  if (!Number.isInteger(cents)) throw new MoneyError('Cents must be an integer.');
  if (!Number.isFinite(quantity)) throw new MoneyError('Quantity must be finite.');
  const product = cents * quantity;
  return product < 0 ? -Math.round(-product) : Math.round(product);
}

/** Amounts outside this range need an explicit confirmation from the driver —
 *  a slipped decimal point is the most common ticket error. */
export const SANE_AMOUNT_RANGE = { minCents: 2_500, maxCents: 500_000 } as const;

export function isSaneAmount(cents: Cents): boolean {
  return cents >= SANE_AMOUNT_RANGE.minCents && cents <= SANE_AMOUNT_RANGE.maxCents;
}
