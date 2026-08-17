'use client';

import { useMemo, useState } from 'react';
import type { BoardRoute } from '@/db/queries/routes';
import type { MapSite } from '@/db/queries/sites';
import { SiteMap, type RouteStop } from '@/components/map/site-map';
import { DayBoard } from './day-board';
import { useT } from '@/lib/i18n/provider';

/**
 * Board and map together. The map is collapsed by default — it answers "does
 * this route make geographic sense", which is a question the dispatcher asks
 * after arranging the strips, not while.
 */
export function DayWorkspace({
  routes,
  drivers,
  sites,
  serviceDate,
}: {
  routes: BoardRoute[];
  drivers: { id: string; fullName: string }[];
  sites: MapSite[];
  serviceDate: string;
}) {
  const t = useT();
  const [focusedRouteKey, setFocusedRouteKey] = useState<string | null>(null);

  const routeStops = useMemo<RouteStop[]>(() => {
    if (!focusedRouteKey) return [];
    const route = routes.find((r) =>
      focusedRouteKey === 'unassigned' ? r.assignedUserId === null : r.assignedUserId === focusedRouteKey,
    );
    if (!route) return [];

    return route.stops
      .map((stop) => {
        const site = sites.find((s) => s.assets.some((a) => a.id === stop.assetId));
        if (!site) return null;
        return {
          workOrderId: stop.id,
          siteId: site.id,
          sequence: stop.sequence,
          state:
            stop.status === 'completed' || stop.status === 'skipped'
              ? ('done' as const)
              : stop.status === 'on_site' || stop.status === 'en_route'
                ? ('current' as const)
                : ('ahead' as const),
        };
      })
      .filter((s): s is RouteStop => s !== null);
  }, [focusedRouteKey, routes, sites]);

  const focusedName =
    focusedRouteKey === 'unassigned'
      ? t('day.unassigned')
      : drivers.find((d) => d.id === focusedRouteKey)?.fullName ?? null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DayBoard
        routes={routes}
        drivers={drivers}
        serviceDate={serviceDate}
        mapOpen={focusedRouteKey !== null}
        onOpenMap={setFocusedRouteKey}
      />

      {focusedRouteKey !== null ? (
        <div className="flex h-[16rem] shrink-0 flex-col border-t border-line-strong md:h-[22rem]">
          <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line bg-raised px-3 py-1.5 md:px-4">
            <p className="eyebrow">{t('day.onTheMap')}</p>
            <p className="text-small font-semibold">{focusedName ?? t('day.noRouteSelected')}</p>
            <p className="data ml-auto text-tiny text-ink-muted">
              {t('day.stopsShown', { count: routeStops.length })}
            </p>
          </div>
          <SiteMap mode="field" sites={sites} routeStops={routeStops} />
        </div>
      ) : null}
    </div>
  );
}
