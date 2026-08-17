'use client';

import { useTransition } from 'react';
import { LOCALES, LOCALE_LABELS, type Locale } from '@/lib/i18n/config';
import { setLocale } from '@/lib/i18n/actions';
import { useLocale, useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * Two languages, so this is a segmented pair rather than a dropdown: the
 * alternative is visible without opening anything, and it is one tap on an
 * iPad wearing gloves.
 *
 * The codes are not translated — EN reads as EN in Turkish, and TR reads as TR
 * in English. That is the point of them.
 */
export function LanguageToggle({ surface }: { surface: 'admin' | 'field' }) {
  const current = useLocale();
  const t = useT();
  const [pending, startTransition] = useTransition();

  const isField = surface === 'field';

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={cn(
        'flex items-center gap-0.5 rounded-md border border-steel-soft/25 p-0.5',
        pending && 'opacity-60',
      )}
    >
      {LOCALES.map((locale: Locale) => {
        const active = locale === current;
        return (
          <button
            key={locale}
            type="button"
            aria-pressed={active}
            aria-label={t('common.switchTo', { language: LOCALE_LABELS[locale].full })}
            disabled={pending}
            onClick={() => {
              if (active) return;
              startTransition(() => setLocale(locale));
            }}
            className={cn(
              'data rounded-sm font-bold tracking-wide transition-colors',
              // The field floor applies to this control too — it is the one a
              // driver reaches for with gloves on when the iPad comes back from
              // a shift in the wrong language.
              isField ? 'min-h-[44px] min-w-[44px] px-3 text-f-small' : 'h-5 px-1.5 text-micro',
              active
                ? 'bg-hivis text-on-hivis'
                : 'text-steel-soft/70 hover:bg-steel-soft/10 hover:text-raised',
            )}
          >
            {LOCALE_LABELS[locale].short}
          </button>
        );
      })}
    </div>
  );
}
