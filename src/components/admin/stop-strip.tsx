'use client';

import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import type { BoardStop } from '@/db/queries/routes';
import { AssetBadge, StatusPill } from '@/components/ui/badge';
import { useLocale, useT } from '@/lib/i18n/provider';
import { formatDuration } from '@/lib/time';
import { cn, cityFromAddress, formatGallons } from '@/lib/utils';

/**
 * A job on the board, drawn as a progress strip: numbered tab on the left, then
 * the payload. The same shape the driver sees on their iPad, at dispatcher
 * density.
 *
 * The customer name gets the full width of the card. An earlier version put
 * status and the delete control in a third column and the names truncated to
 * "Patapsco Regional…" — which is the one thing a dispatcher scans the board
 * for. Status moved onto the meta row instead, and delete only appears on
 * hover, where it costs nothing until it is wanted.
 */

const EDGE: Record<BoardStop['assetType'], string> = {
  grease_trap: 'border-l-grease',
  septic_tank: 'border-l-septic',
  lift_station: 'border-l-lift',
};

export function StopStrip({
  stop,
  onNotesChange,
  onRemove,
  dragging,
}: {
  stop: BoardStop;
  onNotesChange: (value: string) => void;
  onRemove: () => void;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
  });
  const t = useT();
  const locale = useLocale();
  const [notes, setNotes] = useState(stop.adminNotes ?? '');
  const [editingNotes, setEditingNotes] = useState(false);

  const locked = stop.status === 'completed';

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'strip group grid-cols-[auto_1fr]',
        EDGE[stop.assetType],
        (isDragging || dragging) && 'opacity-40',
        locked && 'bg-base',
      )}
    >
      <div className={cn('strip-tab', locked && 'bg-base')}>
        <span className="text-body">{stop.sequence}</span>
      </div>

      <div className="min-w-0 px-2.5 py-1.5">
        <div className="flex items-baseline gap-1.5">
          <p className="min-w-0 flex-1 truncate text-small font-semibold leading-tight">
            {stop.customerName}
          </p>
          {!locked ? (
            <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={onRemove}
                aria-label={t('day.removeStop', { sequence: stop.sequence })}
                className="grid size-5 place-items-center rounded-sm text-ink-faint hover:bg-skipped-soft hover:text-skipped"
              >
                <Trash2 className="size-3" aria-hidden />
              </button>
              <button
                {...attributes}
                {...listeners}
                aria-label={t('day.reorderStop', { sequence: stop.sequence, customer: stop.customerName })}
                className="grid size-5 cursor-grab place-items-center rounded-sm text-ink-faint hover:bg-sunken hover:text-ink active:cursor-grabbing"
              >
                <GripVertical className="size-3" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>

        <p className="truncate text-tiny text-ink-muted">
          {stop.siteName} · {cityFromAddress(stop.siteAddress)}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <StatusPill status={stop.status} />
          <AssetBadge type={stop.assetType} showLabel={false} />
          <span className="data text-tiny text-ink-faint">{formatDuration(stop.durationMin, t)}</span>
          {stop.gallonsPumped ? (
            <span className="data text-tiny font-semibold text-completed">
              {t('common.gallonsShort', { value: formatGallons(stop.gallonsPumped, locale) })}
            </span>
          ) : null}
        </div>

        <p className="truncate text-tiny text-ink-faint">{stop.serviceTypeName}</p>

        {editingNotes ? (
          <textarea
            autoFocus
            value={notes}
            rows={2}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => {
              setEditingNotes(false);
              if (notes !== (stop.adminNotes ?? '')) onNotesChange(notes);
            }}
            placeholder={t('day.notePlaceholder')}
            className="mt-1 w-full rounded-sm border border-line-strong bg-raised px-1.5 py-1 text-tiny leading-snug focus:border-hivis focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingNotes(true)}
            className={cn(
              'mt-0.5 block w-full truncate rounded-sm text-left text-tiny leading-snug hover:bg-sunken',
              notes ? 'text-ink' : 'text-ink-faint italic opacity-0 group-hover:opacity-100',
            )}
          >
            {notes || t('day.addNote')}
          </button>
        )}
      </div>
    </li>
  );
}

/** What follows the cursor while a strip is being dragged. */
export function StopStripGhost({ stop }: { stop: BoardStop }) {
  return (
    <div className={cn('strip grid-cols-[auto_1fr] w-[19rem] shadow-lift', EDGE[stop.assetType])}>
      <div className="strip-tab">
        <span className="text-body">{stop.sequence}</span>
      </div>
      <div className="min-w-0 px-2.5 py-2">
        <p className="truncate text-small font-semibold leading-tight">{stop.customerName}</p>
        <p className="truncate text-tiny text-ink-muted">{stop.siteName}</p>
        <div className="mt-1.5 flex items-center gap-1.5">
          <StatusPill status={stop.status} />
          <AssetBadge type={stop.assetType} showLabel={false} />
        </div>
      </div>
    </div>
  );
}
