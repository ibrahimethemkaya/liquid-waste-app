import { requirePageRole } from '@/lib/auth';
import { listCustomers, listSitesForMap } from '@/db/queries/sites';
import { AdminMapClient } from '@/components/admin/admin-map-client';

export const metadata = { title: 'Locations — Waste Ops' };

export default async function AdminMapPage() {
  const user = await requirePageRole('admin');

  const [sites, customers] = await Promise.all([
    listSitesForMap(user.organizationId, { role: 'admin' }),
    listCustomers(user.organizationId),
  ]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex items-baseline justify-between border-b border-line bg-raised px-4 py-2.5">
        <div className="flex items-baseline gap-3">
          <h1 className="text-title font-bold tracking-tight">Locations</h1>
          <p className="data text-tiny text-ink-muted">
            {sites.length} site{sites.length === 1 ? '' : 's'} ·{' '}
            {sites.reduce((sum, site) => sum + site.assets.length, 0)} tanks ·{' '}
            {customers.length} customers
          </p>
        </div>
        <p className="text-tiny text-ink-faint">
          Drag a pin to correct its position. Archiving keeps the record.
        </p>
      </div>

      <AdminMapClient sites={sites} customers={customers} />
    </div>
  );
}
