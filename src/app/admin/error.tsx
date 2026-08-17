'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/provider';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();

  useEffect(() => {
    console.error('Admin screen failed', error.digest ?? '(no digest)');
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-24">
      <h1 className="text-display font-extrabold tracking-tight">{t('errors.adminTitle')}</h1>
      <p className="mt-2 max-w-[36rem] text-center text-body text-ink-muted">
        {t('errors.adminBody')}
      </p>
      <p className="data mt-4 text-tiny text-ink-faint">
        {error.digest ? t('errors.reference', { digest: error.digest }) : t('errors.noReference')}
      </p>
      <Button variant="primary" className="mt-6" onClick={reset}>
        {t('errors.reload')}
      </Button>
    </div>
  );
}
