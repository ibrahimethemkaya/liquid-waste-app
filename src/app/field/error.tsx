'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/provider';

/**
 * The field error screen.
 *
 * It never tells a driver to start over, because anything they typed is still
 * saved on the device and comes back when the job screen remounts. So the only
 * advice here is to retry, and the only fallback is the route list.
 */
export default function FieldError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();

  useEffect(() => {
    // Digest only. The message can carry site or customer detail.
    console.error('Field screen failed', error.digest ?? '(no digest)');
  }, [error]);

  return (
    <div data-surface="field" className="flex min-h-dvh flex-col items-center justify-center bg-base px-6">
      <div className="hazard mb-8 h-2 w-full max-w-[26rem]" aria-hidden />
      <h1 className="text-f-title font-extrabold tracking-tight">{t('errors.fieldTitle')}</h1>
      <p className="mt-3 max-w-[28rem] text-center text-f-body text-ink-muted">
        {t('errors.fieldBody')}
      </p>
      <div className="mt-8 flex w-full max-w-[26rem] flex-col gap-3">
        <Button variant="primary" size="act" full onClick={reset}>
          {t('common.tryAgain')}
        </Button>
        <a
          href="/field/today"
          className="flex min-h-[44px] items-center justify-center text-f-small font-semibold text-ink-muted underline-offset-4 hover:underline"
        >
          {t('errors.backToMyDay')}
        </a>
      </div>
    </div>
  );
}
