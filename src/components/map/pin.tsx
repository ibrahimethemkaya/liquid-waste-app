import { ASSET_TYPE_META, type AssetType } from '@/db/schema';
import { cn } from '@/lib/utils';

/**
 * A pin is drawn as a tank lid, not a teardrop.
 *
 * The thing the driver is looking for on the ground is a round steel cover in a
 * parking lot, so the marker is a disc with the asset code stamped across it.
 * The code is what identifies it — colour only speeds up the scan, and at this
 * size on a satellite basemap colour alone would not survive anyway.
 */

const RING: Record<AssetType, string> = {
  grease_trap: 'border-grease bg-grease-soft text-grease',
  septic_tank: 'border-septic bg-septic-soft text-septic',
  lift_station: 'border-lift bg-lift-soft text-lift',
};

export function SitePin({
  assetType,
  count,
  selected,
  dimmed,
  draggable,
}: {
  assetType: AssetType;
  count: number;
  selected?: boolean;
  dimmed?: boolean;
  draggable?: boolean;
}) {
  return (
    <span
      className={cn(
        'relative grid size-8 place-items-center rounded-full border-2 shadow-[0_1px_4px_rgba(16,22,26,0.35)]',
        'transition-transform duration-100',
        RING[assetType],
        selected && 'scale-125 border-[3px] ring-2 ring-hivis ring-offset-1 ring-offset-raised',
        dimmed && 'opacity-45',
        draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
      )}
    >
      <span className="data text-[0.625rem] font-bold leading-none">
        {ASSET_TYPE_META[assetType].code}
      </span>
      {count > 1 ? (
        <span className="data absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full border border-raised bg-steel text-[0.5625rem] font-bold leading-none text-raised">
          {count}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A stop on today's route. Deliberately a different shape from a site pin —
 * squared like the numbered tab on a dispatch strip — so a driver never has to
 * work out which of two circles is the one they are being sent to.
 */
export function StopPin({
  sequence,
  state,
  selected,
}: {
  sequence: number;
  state: 'done' | 'current' | 'ahead';
  selected?: boolean;
}) {
  return (
    <span
      className={cn(
        'grid size-9 place-items-center rounded-[6px] border-2 shadow-[0_2px_6px_rgba(16,22,26,0.4)]',
        state === 'current' && 'border-hivis-deep bg-hivis text-on-hivis',
        state === 'ahead' && 'border-steel bg-raised text-steel',
        state === 'done' && 'border-completed bg-completed-soft text-completed',
        selected && 'ring-2 ring-hivis ring-offset-1 ring-offset-raised',
      )}
    >
      <span className="data text-body font-bold leading-none">{sequence}</span>
    </span>
  );
}
