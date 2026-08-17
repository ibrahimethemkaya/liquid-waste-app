'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Admin screen failed', error.digest ?? '(no digest)');
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-24">
      <h1 className="text-display font-extrabold tracking-tight">This screen stopped loading</h1>
      <p className="mt-2 max-w-[36rem] text-center text-body text-ink-muted">
        The day’s plan is intact — nothing was saved half-way. Reload the screen, and if it keeps
        failing check that the database is reachable.
      </p>
      <p className="data mt-4 text-tiny text-ink-faint">
        {error.digest ? `Reference ${error.digest}` : 'No reference id'}
      </p>
      <Button variant="primary" className="mt-6" onClick={reset}>
        Reload this screen
      </Button>
    </div>
  );
}
