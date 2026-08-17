import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { regions } from '@/db/schema';
import { requirePageRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { formatServiceDateShort, serviceDateIn } from '@/lib/time';
import { getDayBoard, listDrivers, listServiceTypes } from '@/db/queries/routes';
import { listSitesForMap, listSitesWithAssets } from '@/db/queries/sites';
import { DayPicker } from '@/components/admin/day-picker';
import { AddJobForm } from '@/components/admin/add-job-form';
import { DayWorkspace } from '@/components/admin/day-workspace';

export const metadata = { title: 'Day board — Waste Ops' };

export default async function DayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; region?: string }>;
}) {
  const user = await requirePageRole('admin');
  const params = await searchParams;
  const { t, locale } = await getT();

  const regionList = await db
    .select({ id: regions.id, name: regions.name, stateCode: regions.stateCode, timezone: regions.timezone })
    .from(regions)
    .where(eq(regions.organizationId, user.organizationId));

  const region = regionList.find((r) => r.id === params.region) ?? regionList[0];
  if (!region) {
    return (
      <div className="p-8">
        <h1 className="text-display font-extrabold tracking-tight">{t('day.noRegionTitle')}</h1>
        <p className="mt-2 text-body text-ink-muted">
          {t('day.noRegionBody', { command: 'pnpm db:seed' })}
        </p>
      </div>
    );
  }

  // "Today" is the operational day in the region's timezone. A dispatcher
  // working late from another state still sees the crew's day, not their own.
  const today = serviceDateIn(region.timezone);
  const serviceDate = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : today;

  const [board, drivers, serviceTypes, catalogue, sites] = await Promise.all([
    getDayBoard({ organizationId: user.organizationId, regionId: region.id, serviceDate }),
    listDrivers(user.organizationId),
    listServiceTypes(user.organizationId),
    listSitesWithAssets(user.organizationId),
    listSitesForMap(user.organizationId, { role: 'admin' }),
  ]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-raised px-3 py-2.5 md:flex-nowrap md:gap-6 md:px-4">
        <DayPicker
          serviceDate={serviceDate}
          today={today}
          formatted={formatServiceDateShort(serviceDate, region.timezone, locale)}
          regions={regionList}
          regionId={region.id}
        />
        <AddJobForm
          catalogue={catalogue}
          serviceTypes={serviceTypes}
          drivers={drivers}
          serviceDate={serviceDate}
        />
      </div>

      <DayWorkspace routes={board} drivers={drivers} sites={sites} serviceDate={serviceDate} />
    </div>
  );
}
