'use client';

import { ASSET_TYPE_META, type AssetType } from '@/db/schema';
import { useT } from '@/lib/i18n/provider';

const TYPES = Object.keys(ASSET_TYPE_META) as AssetType[];

const DOT: Record<AssetType, string> = {
  grease_trap: 'border-grease bg-grease-soft text-grease',
  septic_tank: 'border-septic bg-septic-soft text-septic',
  lift_station: 'border-lift bg-lift-soft text-lift',
};

export function MapLegend({ mode, hasRoute }: { mode: 'admin' | 'field'; hasRoute: boolean }) {
  const t = useT();
  const isField = mode === 'field';

  return (
    <div
      className={
        isField
          ? 'rounded-md border border-line bg-raised/95 px-3 py-2.5 shadow-strip'
          : 'rounded-md border border-line bg-raised/95 px-2.5 py-2 shadow-strip'
      }
    >
      <p className="eyebrow mb-1.5">{t('asset.tankType')}</p>
      <ul className={isField ? 'space-y-1.5' : 'space-y-1'}>
        {TYPES.map((type) => (
          <li key={type} className="flex items-center gap-2">
            <span
              className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${DOT[type]}`}
              aria-hidden
            >
              <span className="data text-[0.5rem] font-bold leading-none">
                {ASSET_TYPE_META[type].code}
              </span>
            </span>
            <span className={isField ? 'text-f-small' : 'text-tiny'}>{t(`asset.${type}`)}</span>
          </li>
        ))}
        {hasRoute ? (
          <li className="flex items-center gap-2 border-t border-line pt-1.5">
            <span
              className="grid size-5 shrink-0 place-items-center rounded-[4px] border-2 border-hivis-deep bg-hivis"
              aria-hidden
            >
              <span className="data text-[0.5rem] font-bold leading-none text-on-hivis">1</span>
            </span>
            <span className={isField ? 'text-f-small' : 'text-tiny'}>{t('map.yourStopToday')}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
