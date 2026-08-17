'use client';

import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import type { BoardStop } from '@/db/queries/routes';
import { AssetBadge, StatusPill } from '@/components/ui/badge';
import { formatDuration } from '@/lib/time';
import { cn, cityFromAddress, formatGallons } from '@/lib/utils';

/**
 * A job on the board, drawn as a progress strip: numbered tab on the left,
 * payload in the middle, state on the right. The same shape the driver sees on
 * their iPad, at dispatcher density.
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
  const [notes, setNotes] = useState(stop.adminNotes ?? '');
  const [editingNotes, setEditingNotes] = useState(false);

  const locked = stop.status === 'completed';

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'strip',
        EDGE[stop.assetType],
        (isDragging || dragging) && 'opacity-40',
        locked && 'bg-base',
      )}
    >
      <div className="strip-tab">
        <span className="text-body">{stop.sequence}</span>
      </div>

      <div className="min-w-0 px-2.5 py-2">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-small font-semibold leading-tight">{stop.customerName}</p>
            <p className="truncate text-tiny text-ink-muted">
              {stop.siteName} · {cityFromAddress(stop.siteAddress)}
            </p>
          </div>
          {!locked ? (
            <button
              {...attributes}
              {...listeners}
              aria-label={`Reorder stop ${stop.sequence}, ${stop.customerName}`}
              className="grid size-6 shrink-0 cursor-grab place-items-center rounded-sm text-ink-faint hover:bg-sunken hover:text-ink active:cursor-grabbing"
            >
              <GripVertical className="size-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <AssetBadge type={stop.assetType} showLabel={false} />
          <span className="text-tiny text-ink-muted">{stop.serviceTypeName}</span>
          <span className="data text-tiny text-ink-faint">{formatDuration(stop.durationMin)}</span>
          {stop.gallonsPumped ? (
            <span className="data text-tiny font-semibold text-completed">
              {formatGallons(stop.gallonsPumped)} gal
            </span>
          ) : null}
        </div>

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
            placeholder="Note for the driver"
            className="mt-2 w-full rounded-sm border border-line-strong bg-raised px-2 py-1 text-tiny leading-snug focus:border-hivis focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingNotes(true)}
            className={cn(
              'mt-1.5 block w-full rounded-sm px-2 py-1 text-left text-tiny leading-snug hover:bg-sunken',
              notes ? 'text-ink' : 'text-ink-faint italic',
            )}
          >
            {notes || 'Add a note for the driver'}
          </button>
        )}
      </div>

      <div className="flex flex-col items-end justify-between gap-1 border-l border-line px-2 py-2">
        <StatusPill status={stop.status} />
        {!locked ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove stop ${stop.sequence}`}
            className="grid size-6 place-items-center rounded-sm text-ink-faint hover:bg-skipped-soft hover:text-skipped"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** What follows the cursor while a strip is being dragged. */
export function StopStripGhost({ stop }: { stop: BoardStop }) {
  return (
    <div className={cn('strip w-[19rem] shadow-lift', EDGE[stop.assetType])}>
      <div className="strip-tab">
        <span className="text-body">{stop.sequence}</span>
      </div>
      <div className="min-w-0 px-2.5 py-2">
        <p className="truncate text-small font-semibold leading-tight">{stop.customerName}</p>
        <p className="truncate text-tiny text-ink-muted">{stop.siteName}</p>
        <div className="mt-1.5">
          <AssetBadge type={stop.assetType} showLabel={false} />
        </div>
      </div>
      <div className="px-2 py-2">
        <StatusPill status={stop.status} />
      </div>
    </div>
  );
}
