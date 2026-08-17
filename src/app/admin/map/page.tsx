import { requirePageRole } from '@/lib/auth';
import { listCustomers, listSitesForMap } from '@/db/queries/sites';
import { AdminMapClient } from '@/components/admin/admin-map-client';
import { getT } from '@/lib/i18n/server';

export const metadata = { title: 'Locations — Waste Ops' };

export default async function AdminMapPage() {
  const user = await requirePageRole('admin');
  const { t } = await getT();

  const [sites, customers] = await Promise.all([
    listSitesForMap(user.organizationId, { role: 'admin' }),
    listCustomers(user.organizationId),
  ]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line bg-raised px-3 py-2.5 md:px-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-title font-bold tracking-tight">{t('map.title')}</h1>
          <p className="data text-tiny text-ink-muted">
            {t('map.summary', {
              sites: t('map.siteCount', { count: sites.length }),
              tanks: sites.reduce((sum, site) => sum + site.assets.length, 0),
              customers: customers.length,
            })}
          </p>
        </div>
        <p className="hidden text-tiny text-ink-faint lg:block">{t('map.hint')}</p>
      </div>

      <AdminMapClient sites={sites} customers={customers} />
    </div>
  );
}
