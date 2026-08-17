/**
 * Every timestamp in the database is timestamptz in UTC. Every timestamp a
 * human reads is rendered in the region's IANA timezone, which arrives as a
 * parameter — never from the browser. A truck can cross a timezone line and a
 * dispatcher can travel; neither may change what "today" means for a route.
 *
 * Language is a second, separate parameter. The timezone decides *which*
 * moment is shown; the locale decides how that moment is spelled. Mixing the
 * two would mean switching to Turkish moved the operational day.
 */

import { formatInTimeZone, toZonedTime, fromZonedTime } from 'date-fns-tz';
import { enUS, tr as trDate } from 'date-fns/locale';
import type { Locale as AppLocale } from '@/lib/i18n/config';
import type { T } from '@/lib/i18n/translate';

/** A plain calendar date, `YYYY-MM-DD`, matching Postgres `date`. */
export type ServiceDate = string;

const DATE_LOCALES = { en: enUS, tr: trDate };

function dateLocale(locale: AppLocale = 'en') {
  return DATE_LOCALES[locale] ?? enUS;
}

/** The operational day for an instant, in the region's timezone. */
export function serviceDateIn(timeZone: string, instant: Date = new Date()): ServiceDate {
  return formatInTimeZone(instant, timeZone, 'yyyy-MM-dd');
}

/** Calendar year in the region's timezone. A ticket signed at 8pm on
 *  December 31 in an eastern US region must not carry next year's number. */
export function yearIn(timeZone: string, instant: Date = new Date()): number {
  return Number(formatInTimeZone(instant, timeZone, 'yyyy'));
}

export function shiftServiceDate(date: ServiceDate, days: number): ServiceDate {
  const [y, m, d] = date.split('-').map(Number);
  // Noon UTC keeps the arithmetic away from DST edges in every US zone.
  const base = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12));
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** Start of a service date as a UTC instant, for range queries. */
export function serviceDateStart(date: ServiceDate, timeZone: string): Date {
  return fromZonedTime(`${date}T00:00:00`, timeZone);
}

export function formatTime(instant: Date | string, timeZone: string, locale?: AppLocale): string {
  return formatInTimeZone(new Date(instant), timeZone, locale === 'tr' ? 'HH:mm' : 'h:mm a', {
    locale: dateLocale(locale),
  });
}

export function formatTimeWithZone(
  instant: Date | string,
  timeZone: string,
  locale?: AppLocale,
): string {
  return formatInTimeZone(
    new Date(instant),
    timeZone,
    locale === 'tr' ? 'HH:mm zzz' : 'h:mm a zzz',
    { locale: dateLocale(locale) },
  );
}

export function formatDateTime(
  instant: Date | string,
  timeZone: string,
  locale?: AppLocale,
): string {
  return formatInTimeZone(
    new Date(instant),
    timeZone,
    locale === 'tr' ? "d MMMM yyyy · HH:mm zzz" : 'MMM d, yyyy · h:mm a zzz',
    { locale: dateLocale(locale) },
  );
}

/** "Wednesday, August 19" / "19 Ağustos Çarşamba" — the field header, where the
 *  year is noise. */
export function formatServiceDateLong(
  date: ServiceDate,
  timeZone: string,
  locale?: AppLocale,
): string {
  return formatInTimeZone(
    serviceDateStart(date, timeZone),
    timeZone,
    locale === 'tr' ? 'd MMMM EEEE' : 'EEEE, MMMM d',
    { locale: dateLocale(locale) },
  );
}

/** "Wed Aug 19, 2026" / "19 Ağu 2026 Çar" — the dispatcher's date picker, where
 *  it is not. */
export function formatServiceDateShort(
  date: ServiceDate,
  timeZone: string,
  locale?: AppLocale,
): string {
  return formatInTimeZone(
    serviceDateStart(date, timeZone),
    timeZone,
    locale === 'tr' ? 'd MMM yyyy EEE' : 'EEE MMM d, yyyy',
    { locale: dateLocale(locale) },
  );
}

export function isToday(date: ServiceDate, timeZone: string): boolean {
  return date === serviceDateIn(timeZone);
}

/** Minutes between two instants, for elapsed-time readouts. */
export function minutesBetween(from: Date | string, to: Date | string = new Date()): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60_000);
}

/** Durations are words, not dates, so they come from the dictionary. */
export function formatDuration(minutes: number, t: T): string {
  if (minutes < 60) return t('common.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0
    ? t('common.hours', { count: hours })
    : t('common.hoursMinutes', { hours, minutes: rest });
}

/** Local wall-clock time in a zone, for "is this driver still on shift" style
 *  display only — never for storage. */
export function wallClockIn(timeZone: string, instant: Date = new Date()): Date {
  return toZonedTime(instant, timeZone);
}
