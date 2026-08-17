'use client';

import { useRouter } from 'next/navigation';
import type { MapSite } from '@/db/queries/sites';
import { SiteMap, type RouteStop } from '@/components/map/site-map';
import { useT } from '@/lib/i18n/provider';

/**
 * The driver's map. Read-only by construction: no creation handler, no drag
 * handler, no edit or archive callbacks are passed in, so those controls are
 * never rendered — not rendered-then-disabled. The site mutation endpoints also
 * reject a field user, so the two protections are independent.
 */
export function FieldMapClient({
  sites,
  routeStops,
  stopCount,
  doneCount,
}: {
  sites: MapSite[];
  routeStops: RouteStop[];
  stopCount: number;
  doneCount: number;
}) {
  const router = useRouter();
  const t = useT();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-baseline justify-between border-b border-line bg-raised px-4 py-2.5">
        <div>
          <p className="eyebrow">{t('map.yourRouteToday')}</p>
          <p className="text-f-body font-semibold">
            {stopCount === 0
              ? t('map.noStopsAssigned')
              : t('map.doneOf', { done: doneCount, total: stopCount })}
          </p>
        </div>
        <p className="data text-f-small text-ink-muted">
          {t('map.sitesOnFile', { count: sites.length })}
        </p>
      </div>

      <SiteMap
        mode="field"
        sites={sites}
        routeStops={routeStops}
        onStopOpen={(workOrderId) => router.push(`/field/job/${workOrderId}`)}
      />
    </div>
  );
}
