import { describe, expect, it } from 'vitest';
import {
  addCents,
  centsToInput,
  formatCents,
  isSaneAmount,
  MoneyError,
  multiplyCents,
  toCents,
  tryToCents,
} from './money';

describe('toCents', () => {
  it('parses whole dollars and cents', () => {
    expect(toCents('425')).toBe(42_500);
    expect(toCents('425.50')).toBe(42_550);
    expect(toCents('425.5')).toBe(42_550);
    expect(toCents('0.07')).toBe(7);
  });

  it('accepts what a person actually types', () => {
    expect(toCents(' $1,250.00 ')).toBe(125_000);
  });

  it('refuses anything a cash drawer cannot represent', () => {
    expect(() => toCents('')).toThrow(MoneyError);
    expect(() => toCents('abc')).toThrow(MoneyError);
    expect(() => toCents('12.345')).toThrow(MoneyError);
    expect(() => toCents('1e5')).toThrow(MoneyError);
    expect(() => toCents('NaN')).toThrow(MoneyError);
  });

  it('never drifts the way a float would', () => {
    // 0.1 + 0.2 in floats is 0.30000000000000004. In cents it is 30.
    expect(addCents(toCents('0.10'), toCents('0.20'))).toBe(30);
    expect(formatCents(addCents(toCents('0.10'), toCents('0.20')))).toBe('$0.30');
  });

  it('round-trips through the UI edge', () => {
    for (const input of ['0.01', '9.99', '1250.00', '87.60']) {
      expect(centsToInput(toCents(input))).toBe(Number(input).toFixed(2));
    }
  });
});

describe('formatCents', () => {
  it('groups thousands and always shows two decimals', () => {
    expect(formatCents(125_000)).toBe('$1,250.00');
    expect(formatCents(7)).toBe('$0.07');
    expect(formatCents(0)).toBe('$0.00');
    expect(formatCents(-42_550)).toBe('-$425.50');
    expect(formatCents(42_550, { symbol: false })).toBe('425.50');
  });

  it('refuses fractional cents', () => {
    expect(() => formatCents(10.5)).toThrow(MoneyError);
  });
});

describe('multiplyCents', () => {
  it('rounds half away from zero, the way an invoice line does', () => {
    expect(multiplyCents(333, 3)).toBe(999);
    expect(multiplyCents(101, 0.5)).toBe(51);
    expect(multiplyCents(-101, 0.5)).toBe(-51);
  });
});

describe('tryToCents', () => {
  it('returns null for half-typed input instead of throwing', () => {
    expect(tryToCents('12.')).toBeNull();
    expect(tryToCents('12.5')).toBe(1250);
  });
});

describe('isSaneAmount', () => {
  it('flags the slipped decimal point in both directions', () => {
    expect(isSaneAmount(toCents('425.00'))).toBe(true);
    expect(isSaneAmount(toCents('4.25'))).toBe(false);
    expect(isSaneAmount(toCents('42500.00'))).toBe(false);
  });
});
