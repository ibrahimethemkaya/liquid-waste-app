/**
 * Language is a display preference, not a route.
 *
 * The app runs in one country with one set of addresses, one currency and one
 * set of regulations — only the interface language changes. So the locale lives
 * in a cookie rather than a URL segment: no /en and /tr trees, no duplicated
 * routes, and a bookmarked day board opens on the same day in either language.
 */

export const LOCALES = ['en', 'tr'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'waste-ops-locale';

export const LOCALE_LABELS: Record<Locale, { short: string; full: string }> = {
  en: { short: 'EN', full: 'English' },
  tr: { short: 'TR', full: 'Türkçe' },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}
