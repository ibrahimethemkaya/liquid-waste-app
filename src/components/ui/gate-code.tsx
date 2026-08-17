'use client';

import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * A gate code is the one thing on the screen that must not be readable over a
 * driver's shoulder in a parking lot, and the one thing they need most while
 * standing at a locked gate. So: hidden, one tap away, and hidden again after
 * thirty seconds.
 *
 * The code is never logged and never put in a URL.
 */
export function GateCode({
  code,
  size = 'field',
  className,
}: {
  code: string | null;
  size?: 'field' | 'admin';
  className?: string;
}) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setRevealed(false), 30_000);
    return () => clearTimeout(timer);
  }, [revealed]);

  if (!code) {
    return (
      <span className={cn('text-ink-faint', size === 'field' ? 'text-f-small' : 'text-small', className)}>
        {t('gateCode.none')}
      </span>
    );
  }

  const isField = size === 'field';

  return (
    <button
      type="button"
      onClick={() => setRevealed((v) => !v)}
      aria-label={revealed ? t('gateCode.hide') : t('gateCode.reveal')}
      className={cn(
        'inline-flex items-center gap-2 rounded-md border border-line-strong bg-sunken font-semibold',
        'hover:border-hivis',
        isField ? 'min-h-[44px] px-4 text-f-lead' : 'h-8 px-2.5 text-small',
        className,
      )}
    >
      <KeyRound className={isField ? 'size-5' : 'size-3.5'} aria-hidden />
      <span className={cn('data tracking-[0.2em]', revealed ? 'text-ink' : 'text-ink-faint')}>
        {revealed ? code : '••••'}
      </span>
      {!revealed ? (
        <span className={cn('font-medium text-ink-faint', isField ? 'text-f-small' : 'text-micro')}>
          {t('gateCode.tapToShow')}
        </span>
      ) : null}
    </button>
  );
}
