'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './button';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * Confirmation for anything that is hard to take back. Built on the native
 * <dialog> so focus trapping, Escape and the top layer come from the platform
 * instead of from a hook that forgets one of them.
 *
 * The hazard stripe on destructive confirmations is the only decorative
 * flourish in the app, and it appears exactly here — the boundary of an action
 * that changes a record someone else depends on.
 */
export function Confirm({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className={cn(
        'w-[min(30rem,calc(100vw-2rem))] rounded-lg border border-line-strong bg-raised p-0',
        'text-ink shadow-panel backdrop:bg-ink/45',
      )}
    >
      {destructive ? <div className="hazard h-1.5" aria-hidden /> : null}
      <div className="p-5">
        <h2 className="text-title font-bold tracking-tight">{title}</h2>
        <div className="mt-2 text-body text-ink-muted">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel ?? t('common.cancel')}
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={busy}
            autoFocus
          >
            {busy ? t('common.working') : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
