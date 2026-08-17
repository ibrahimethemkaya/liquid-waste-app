import 'server-only';

import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from './config';
import { createTranslator, DICTIONARIES, type T } from './translate';

/**
 * Server-side language. Read from the cookie the toggle sets; falls back to
 * English when there is none.
 *
 * Deliberately not read from Accept-Language: the crew shares iPads and a
 * borrowed device that silently changes language mid-shift is worse than one
 * that stays in the language the last person chose.
 */

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** For server components: `const { t, locale } = await getT()`. */
export async function getT(): Promise<{ t: T; locale: Locale }> {
  const locale = await getLocale();
  return { t: createTranslator(locale), locale };
}

/** The whole dictionary, handed to the client provider once per layout. */
export async function getDictionaryForClient() {
  const locale = await getLocale();
  return { locale, dictionary: DICTIONARIES[locale] };
}
