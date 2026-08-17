'use client';

import { useDroppable } from '@dnd-kit/core';
import { Crosshair } from 'lucide-react';
import { useT } from '@/lib/i18n/provider';
import { formatDuration } from '@/lib/time';
import { cn } from '@/lib/utils';

/** One driver's slot on the board. The unassigned column reads as a holding
 *  area rather than a person: sunken, no vehicle, no route line on the map. */
export function RouteColumn({
  id,
  name,
  vehicleLabel,
  unassigned,
  minutes,
  onFocusMap,
  children,
}: {
  id: string;
  name: string;
  vehicleLabel: string | null;
  unassigned: boolean;
  minutes: number;
  onFocusMap: () => void;
  children: React.ReactNode;
}) {
  const t = useT();
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <section
      ref={setNodeRef}
      className={cn(
        'flex w-[20.5rem] shrink-0 flex-col rounded-lg border',
        unassigned ? 'border-line-strong bg-sunken' : 'border-line bg-raised',
        isOver && 'border-hivis ring-1 ring-hivis',
      )}
    >
      <header className="flex items-baseline gap-2 border-b border-line px-3 py-2">
        <h2 className={cn('text-body font-bold tracking-tight', unassigned && 'text-ink-muted')}>
          {name}
        </h2>
        {vehicleLabel ? (
          <span className="data rounded-sm border border-line bg-base px-1.5 py-0.5 text-micro font-semibold text-ink-muted">
            {vehicleLabel}
          </span>
        ) : null}
        <span className="data ml-auto text-tiny text-ink-faint">{formatDuration(minutes, t)}</span>
        {!unassigned ? (
          <button
            type="button"
            onClick={onFocusMap}
            aria-label={t('day.focusRoute', { name })}
            className="grid size-6 place-items-center rounded-sm text-ink-faint hover:bg-sunken hover:text-ink"
          >
            <Crosshair className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">{children}</div>
    </section>
  );
}
