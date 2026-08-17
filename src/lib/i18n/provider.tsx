'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { DEFAULT_LOCALE, type Locale } from './config';
import { createTranslator, type T } from './translate';

/**
 * Client-side language.
 *
 * The provider carries only the locale, not the dictionary — both dictionaries
 * are already in the bundle and shipping one again as serialised props would
 * add weight for nothing. At this size (a few hundred short strings) keeping
 * both is cheaper than a network round trip on a language switch.
 */

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useT(): T {
  const locale = useLocale();
  return useMemo(() => createTranslator(locale), [locale]);
}
