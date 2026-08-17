'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { BoardStop } from '@/db/queries/routes';
import { AssetBadge, StatusPill } from '@/components/ui/badge';
import { useLocale, useT } from '@/lib/i18n/provider';
import { cityFromAddress, cn, formatGallons } from '@/lib/utils';

const EDGE: Record<BoardStop['assetType'], string> = {
  grease_trap: 'border-l-grease',
  septic_tank: 'border-l-septic',
  lift_station: 'border-l-lift',
};

/** A stop further down the day. Finished ones recede but stay tappable — the
 *  driver still needs to look up what they pumped an hour ago. */
export function StopRow({ stop }: { stop: BoardStop }) {
  const t = useT();
  const locale = useLocale();
  const done = stop.status === 'completed' || stop.status === 'skipped';

  return (
    <li>
      <Link
        href={`/field/job/${stop.id}`}
        className={cn(
          'strip min-h-[72px] items-center',
          EDGE[stop.assetType],
          done && 'bg-base opacity-70',
        )}
      >
        <div className={cn('strip-tab', done && 'bg-base')}>
          <span className="text-f-lead">{stop.sequence}</span>
        </div>

        <div className="min-w-0 px-2.5 py-2.5 sm:px-3">
          <p className="truncate text-f-body font-bold leading-tight">{stop.customerName}</p>
          <p className="truncate text-f-small text-ink-muted">
            {cityFromAddress(stop.siteAddress)} · {stop.siteName}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <AssetBadge type={stop.assetType} showLabel={false} />
            {stop.gallonsPumped ? (
              <span className="data text-f-small font-semibold text-completed">
                {t('common.gallonsShort', { value: formatGallons(stop.gallonsPumped, locale) })}
              </span>
            ) : (
              <span className="text-f-small text-ink-faint">{stop.serviceTypeName}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pr-2 sm:pr-3">
          <StatusPill status={stop.status} size="lg" className="hidden sm:inline-flex" />
          <StatusPill status={stop.status} className="sm:hidden" />
          <ChevronRight className="size-5 shrink-0 text-ink-faint" aria-hidden />
        </div>
      </Link>
    </li>
  );
}
