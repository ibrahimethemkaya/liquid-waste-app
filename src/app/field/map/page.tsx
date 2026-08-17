import { getDefaultRegion, requirePageRole } from '@/lib/auth';
import { listSitesForMap } from '@/db/queries/sites';
import { getDriverDay } from '@/db/queries/routes';
import { serviceDateIn } from '@/lib/time';
import { FieldMapClient } from '@/components/field/field-map-client';
import type { RouteStop } from '@/components/map/site-map';

export const metadata = { title: 'Map — Waste Ops' };

export default async function FieldMapPage() {
  const user = await requirePageRole('any');
  const region = await getDefaultRegion(user.organizationId);
  const serviceDate = serviceDateIn(region.timezone);

  const [sites, day] = await Promise.all([
    // Scoped as a field user: gate codes come back only for the sites on this
    // driver's own route today.
    listSitesForMap(user.organizationId, {
      role: user.role === 'admin' ? 'admin' : 'field_user',
      appUserId: user.id,
      serviceDate,
    }),
    getDriverDay({ organizationId: user.organizationId, appUserId: user.id, serviceDate }),
  ]);

  const routeStops: RouteStop[] = (day?.stops ?? []).flatMap((stop) => {
    const site = sites.find((s) => s.assets.some((a) => a.id === stop.assetId));
    if (!site) return [];
    return [
      {
        workOrderId: stop.id,
        siteId: site.id,
        sequence: stop.sequence,
        state:
          stop.status === 'completed' || stop.status === 'skipped'
            ? 'done'
            : stop.status === 'on_site' || stop.status === 'en_route'
              ? 'current'
              : 'ahead',
      },
    ];
  });

  return (
    <FieldMapClient
      sites={sites}
      routeStops={routeStops}
      stopCount={routeStops.length}
      doneCount={routeStops.filter((s) => s.state === 'done').length}
    />
  );
}
