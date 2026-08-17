'use client';

import { ASSET_TYPE_META, type AssetType, type WorkOrderStatus } from '@/db/schema';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * Colour never carries meaning alone here. An asset badge always shows its
 * two-letter code, a status pill always shows its word. That holds up at pin
 * size, in greyscale, and for a driver who cannot separate red from green.
 *
 * The code stays untranslated on purpose — GT is what is stencilled on the lid.
 * The word beside it is what changes language.
 */

const ASSET_CLASS: Record<AssetType, string> = {
  grease_trap: 'bg-grease-soft text-grease border-grease/30',
  septic_tank: 'bg-septic-soft text-septic border-septic/30',
  lift_station: 'bg-lift-soft text-lift border-lift/30',
};

const STATUS_CLASS: Record<WorkOrderStatus, string> = {
  scheduled: 'bg-scheduled-soft text-scheduled border-scheduled/25',
  en_route: 'bg-enroute-soft text-enroute border-enroute/30',
  on_site: 'bg-onsite-soft text-onsite border-onsite/40',
  completed: 'bg-completed-soft text-completed border-completed/30',
  skipped: 'bg-skipped-soft text-skipped border-skipped/30',
};

export function AssetBadge({
  type,
  size = 'sm',
  showLabel = true,
  className,
}: {
  type: AssetType;
  size?: 'sm' | 'lg';
  showLabel?: boolean;
  className?: string;
}) {
  const t = useT();

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border font-semibold',
        ASSET_CLASS[type],
        size === 'lg' ? 'px-2.5 py-1 text-f-small' : 'px-1.5 py-0.5 text-micro',
        className,
      )}
      title={showLabel ? undefined : t(`asset.${type}`)}
    >
      <span className={cn('data font-bold', size === 'lg' ? 'text-f-small' : 'text-micro')}>
        {ASSET_TYPE_META[type].code}
      </span>
      {showLabel ? <span className="font-medium">{t(`asset.${type}`)}</span> : null}
    </span>
  );
}

export function StatusPill({
  status,
  size = 'sm',
  className,
}: {
  status: WorkOrderStatus;
  size?: 'sm' | 'lg';
  className?: string;
}) {
  const t = useT();

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-semibold uppercase tracking-wider',
        STATUS_CLASS[status],
        size === 'lg' ? 'px-3 py-1 text-tiny' : 'px-2 py-0.5 text-micro',
        className,
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
}
