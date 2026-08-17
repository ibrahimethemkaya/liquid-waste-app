import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatServiceDateLong,
  formatTimeWithZone,
  serviceDateIn,
  shiftServiceDate,
  yearIn,
} from './time';
import { createTranslator } from '@/lib/i18n/translate';

// These strings appear here and in the seed only. Every other file reads the
// timezone from regions.timezone.
const EAST = 'America/New_York';
const WEST = 'America/Los_Angeles';

describe('serviceDateIn', () => {
  it('gives the operational day in the region, not in UTC', () => {
    // 02:00 UTC on Jan 1 is still 21:00 on Dec 31 in Maryland.
    const instant = new Date('2026-01-01T02:00:00Z');
    expect(serviceDateIn(EAST, instant)).toBe('2025-12-31');
    expect(serviceDateIn(WEST, instant)).toBe('2025-12-31');
    expect(instant.toISOString().slice(0, 10)).toBe('2026-01-01');
  });

  it('handles the other end of the day too', () => {
    const instant = new Date('2026-07-15T03:59:00Z'); // 23:59 EDT on the 14th
    expect(serviceDateIn(EAST, instant)).toBe('2026-07-14');
  });
});

describe('yearIn', () => {
  it('is the year a ticket number must carry', () => {
    // A ticket signed at 8pm on Dec 31 in Maryland belongs to that year, even
    // though UTC has already rolled over.
    expect(yearIn(EAST, new Date('2026-01-01T01:00:00Z'))).toBe(2025);
    expect(yearIn(EAST, new Date('2026-01-01T06:00:00Z'))).toBe(2026);
  });
});

describe('shiftServiceDate', () => {
  it('steps a day at a time', () => {
    expect(shiftServiceDate('2026-08-17', 1)).toBe('2026-08-18');
    expect(shiftServiceDate('2026-08-17', -1)).toBe('2026-08-16');
  });

  it('crosses month and year boundaries', () => {
    expect(shiftServiceDate('2026-08-31', 1)).toBe('2026-09-01');
    expect(shiftServiceDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftServiceDate('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftServiceDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('does not lose a day to a DST transition', () => {
    // US DST begins March 8, 2026.
    expect(shiftServiceDate('2026-03-07', 1)).toBe('2026-03-08');
    expect(shiftServiceDate('2026-03-08', 1)).toBe('2026-03-09');
    expect(shiftServiceDate('2026-11-01', 1)).toBe('2026-11-02');
  });
});

describe('rendering', () => {
  it('names the zone so a printed time is unambiguous', () => {
    const instant = new Date('2026-08-17T18:30:00Z');
    expect(formatTimeWithZone(instant, EAST)).toBe('2:30 PM EDT');
    expect(formatTimeWithZone(instant, WEST)).toBe('11:30 AM PDT');
  });

  it('writes the field header the way a driver reads it', () => {
    expect(formatServiceDateLong('2026-08-17', EAST)).toBe('Monday, August 17');
  });
});

describe('formatDuration', () => {
  const en = createTranslator('en');
  const turkish = createTranslator('tr');

  it('reads like a dispatcher says it', () => {
    expect(formatDuration(25, en)).toBe('25 min');
    expect(formatDuration(60, en)).toBe('1 hr');
    expect(formatDuration(105, en)).toBe('1 hr 45 min');
    expect(formatDuration(0, en)).toBe('0 min');
  });

  it('reads like a Turkish dispatcher says it', () => {
    expect(formatDuration(25, turkish)).toBe('25 dk');
    expect(formatDuration(60, turkish)).toBe('1 sa');
    expect(formatDuration(105, turkish)).toBe('1 sa 45 dk');
  });
});

describe('language changes the words, never the moment', () => {
  const instant = new Date('2026-08-17T18:30:00Z');

  it('renders the same instant in both languages', () => {
    expect(formatTimeWithZone(instant, EAST, 'en')).toBe('2:30 PM EDT');
    // 24-hour clock, but the same 14:30 EDT.
    expect(formatTimeWithZone(instant, EAST, 'tr')).toMatch(/^14:30/);
  });

  it('spells the date differently and dates it identically', () => {
    expect(formatServiceDateLong('2026-08-17', EAST, 'en')).toBe('Monday, August 17');
    expect(formatServiceDateLong('2026-08-17', EAST, 'tr')).toBe('17 Ağustos Pazartesi');
  });

  it('does not let the language shift the operational day', () => {
    // The timezone decides which day it is. Nothing about the locale can move
    // it — a driver switching to Turkish must not switch shifts.
    expect(serviceDateIn(EAST, new Date('2026-01-01T02:00:00Z'))).toBe('2025-12-31');
  });
});
