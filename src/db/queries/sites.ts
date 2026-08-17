import 'server-only';

import { and, asc, eq, isNull, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { assets, customers, routes, sites, workOrders, type AssetType } from '@/db/schema';
import { writeAudit } from './audit';
import { UserFacingError } from '@/lib/errors';

/**
 * The location catalogue: customers, sites and their tanks.
 *
 * Gate codes are the sensitive column here. Postgres has no column-level RLS,
 * so withholding them is this module's job: `listSitesForMap` takes the
 * requesting user's role and only includes a gate code where the driver has a
 * stop at that site today. An admin sees all of them.
 */

export type MapSite = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  customerId: string;
  customerName: string;
  accountNo: string;
  accessNotes: string | null;
  gateCode: string | null;
  contactName: string | null;
  contactPhone: string | null;
  primaryAssetType: AssetType;
  assets: { id: string; assetType: AssetType; label: string | null; capacityGallons: number; notes: string | null }[];
};

type MapScope =
  | { role: 'admin' }
  | { role: 'field_user'; appUserId: string; serviceDate: string };

export async function listSitesForMap(organizationId: string, scope: MapScope): Promise<MapSite[]> {
  const rows = await db
    .select({
      id: sites.id,
      name: sites.name,
      address: sites.address,
      lat: sites.lat,
      lng: sites.lng,
      accessNotes: sites.accessNotes,
      gateCode: sites.gateCode,
      contactName: sites.contactName,
      contactPhone: sites.contactPhone,
      customerId: customers.id,
      customerName: customers.name,
      accountNo: customers.accountNo,
      assetId: assets.id,
      assetType: assets.assetType,
      assetLabel: assets.label,
      assetCapacity: assets.capacityGallons,
      assetNotes: assets.notes,
    })
    .from(sites)
    .innerJoin(customers, eq(customers.id, sites.customerId))
    .leftJoin(assets, and(eq(assets.siteId, sites.id), isNull(assets.deletedAt)))
    .where(and(eq(sites.organizationId, organizationId), isNull(sites.deletedAt), isNull(customers.deletedAt)))
    .orderBy(asc(customers.name), asc(sites.name), asc(assets.createdAt));

  // Which sites this driver is actually visiting today — the only ones whose
  // gate code they need.
  let ownSiteIds = new Set<string>();
  if (scope.role === 'field_user') {
    const own = await db
      .selectDistinct({ siteId: assets.siteId })
      .from(workOrders)
      .innerJoin(routes, eq(routes.id, workOrders.routeId))
      .innerJoin(assets, eq(assets.id, workOrders.assetId))
      .where(
        and(
          eq(routes.organizationId, organizationId),
          eq(routes.assignedUserId, scope.appUserId),
          eq(routes.serviceDate, scope.serviceDate),
        ),
      );
    ownSiteIds = new Set(own.map((r) => r.siteId));
  }

  const bySite = new Map<string, MapSite>();
  for (const row of rows) {
    let site = bySite.get(row.id);
    if (!site) {
      const showGateCode = scope.role === 'admin' || ownSiteIds.has(row.id);
      site = {
        id: row.id,
        name: row.name,
        address: row.address,
        lat: row.lat,
        lng: row.lng,
        customerId: row.customerId,
        customerName: row.customerName,
        accountNo: row.accountNo,
        accessNotes: row.accessNotes,
        gateCode: showGateCode ? row.gateCode : null,
        contactName: row.contactName,
        contactPhone: row.contactPhone,
        primaryAssetType: row.assetType ?? 'septic_tank',
        assets: [],
      };
      bySite.set(row.id, site);
    }
    if (row.assetId && row.assetType) {
      site.assets.push({
        id: row.assetId,
        assetType: row.assetType,
        label: row.assetLabel,
        capacityGallons: row.assetCapacity ?? 0,
        notes: row.assetNotes,
      });
      // A site's pin takes the type of its largest tank — the one that decides
      // which truck goes.
      const largest = site.assets.reduce((a, b) => (b.capacityGallons > a.capacityGallons ? b : a));
      site.primaryAssetType = largest.assetType;
    }
  }

  return [...bySite.values()];
}

export async function listCustomers(organizationId: string) {
  return db
    .select({
      id: customers.id,
      name: customers.name,
      accountNo: customers.accountNo,
      contactName: customers.contactName,
      contactPhone: customers.contactPhone,
      billingAddress: customers.billingAddress,
    })
    .from(customers)
    .where(and(eq(customers.organizationId, organizationId), isNull(customers.deletedAt)))
    .orderBy(asc(customers.name));
}

export async function listSitesWithAssets(organizationId: string) {
  const rows = await db
    .select({
      siteId: sites.id,
      siteName: sites.name,
      address: sites.address,
      customerId: customers.id,
      customerName: customers.name,
      assetId: assets.id,
      assetType: assets.assetType,
      assetLabel: assets.label,
      capacityGallons: assets.capacityGallons,
    })
    .from(sites)
    .innerJoin(customers, eq(customers.id, sites.customerId))
    .innerJoin(assets, and(eq(assets.siteId, sites.id), isNull(assets.deletedAt)))
    .where(and(eq(sites.organizationId, organizationId), isNull(sites.deletedAt), isNull(customers.deletedAt)))
    .orderBy(asc(customers.name), asc(sites.name), asc(assets.label));
  return rows;
}

// --- Mutations. Admin-only; the route handlers enforce that before calling. --

export type NewSiteInput = {
  organizationId: string;
  regionId: string;
  actorUserId: string;
  customer: { id: string } | { name: string; accountNo: string };
  site: {
    name: string;
    address: string;
    lat: number;
    lng: number;
    accessNotes: string | null;
    gateCode: string | null;
    contactName: string | null;
    contactPhone: string | null;
  };
  assets: { assetType: AssetType; label: string | null; capacityGallons: number; notes: string | null }[];
};

export async function createSiteWithAssets(input: NewSiteInput) {
  return db.transaction(async (tx) => {
    let customerId: string;

    if ('id' in input.customer) {
      customerId = input.customer.id;
    } else {
      const [created] = await tx
        .insert(customers)
        .values({
          organizationId: input.organizationId,
          name: input.customer.name,
          accountNo: input.customer.accountNo,
        })
        .returning();
      if (!created) throw new Error('Could not create the customer.');
      customerId = created.id;
      await writeAudit(
        {
          organizationId: input.organizationId,
          actorUserId: input.actorUserId,
          entity: 'customer',
          entityId: created.id,
          action: 'create',
          after: { name: created.name, accountNo: created.accountNo },
        },
        tx,
      );
    }

    const [site] = await tx
      .insert(sites)
      .values({
        organizationId: input.organizationId,
        customerId,
        regionId: input.regionId,
        ...input.site,
      })
      .returning();
    if (!site) throw new Error('Could not create the site.');

    const createdAssets = await tx
      .insert(assets)
      .values(
        input.assets.map((a) => ({
          organizationId: input.organizationId,
          siteId: site.id,
          assetType: a.assetType,
          label: a.label,
          capacityGallons: a.capacityGallons,
          notes: a.notes,
        })),
      )
      .returning();

    await writeAudit(
      {
        organizationId: input.organizationId,
        actorUserId: input.actorUserId,
        entity: 'site',
        entityId: site.id,
        action: 'create',
        after: {
          name: site.name,
          address: site.address,
          lat: site.lat,
          lng: site.lng,
          assetCount: createdAssets.length,
        },
      },
      tx,
    );

    return { siteId: site.id, customerId, assetCount: createdAssets.length };
  });
}

export async function moveSite(params: {
  organizationId: string;
  actorUserId: string;
  siteId: string;
  lat: number;
  lng: number;
}) {
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select({ lat: sites.lat, lng: sites.lng })
      .from(sites)
      .where(and(eq(sites.id, params.siteId), eq(sites.organizationId, params.organizationId)))
      .limit(1);
    if (!before) throw new UserFacingError('errors.siteNotFound');

    await tx
      .update(sites)
      .set({ lat: params.lat, lng: params.lng })
      .where(eq(sites.id, params.siteId));

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'site',
        entityId: params.siteId,
        action: 'move',
        before: { lat: before.lat, lng: before.lng },
        after: { lat: params.lat, lng: params.lng },
      },
      tx,
    );
  });
}

export type SiteUpdate = Partial<{
  name: string;
  address: string;
  accessNotes: string | null;
  gateCode: string | null;
  contactName: string | null;
  contactPhone: string | null;
}>;

export async function updateSite(params: {
  organizationId: string;
  actorUserId: string;
  siteId: string;
  patch: SiteUpdate;
}) {
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(sites)
      .where(and(eq(sites.id, params.siteId), eq(sites.organizationId, params.organizationId)))
      .limit(1);
    if (!before) throw new UserFacingError('errors.siteNotFound');

    await tx.update(sites).set(params.patch).where(eq(sites.id, params.siteId));

    const changed: Record<string, unknown> = {};
    const previous: Record<string, unknown> = {};
    for (const key of Object.keys(params.patch) as (keyof SiteUpdate)[]) {
      previous[key] = before[key as keyof typeof before];
      changed[key] = params.patch[key];
    }

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'site',
        entityId: params.siteId,
        action: 'update',
        before: previous,
        after: changed,
      },
      tx,
    );
  });
}

/** Soft delete. The row stays; every read filters it out. A site with a stop on
 *  an active route is refused — the driver is already holding that sheet. */
export async function softDeleteSite(params: {
  organizationId: string;
  actorUserId: string;
  siteId: string;
}) {
  return db.transaction(async (tx) => {
    const [{ count = 0 } = { count: 0 }] = await tx
      .select({ count: raw<number>`count(*)::int` })
      .from(workOrders)
      .innerJoin(assets, eq(assets.id, workOrders.assetId))
      .where(and(eq(assets.siteId, params.siteId), raw`${workOrders.status} in ('scheduled','en_route','on_site')`));

    if (count > 0) {
      // A key, not a sentence. The screen that catches this knows which
      // language it is rendering; a query does not.
      throw new UserFacingError('errors.siteHasOpenStops', { count });
    }

    const now = new Date();
    await tx
      .update(sites)
      .set({ deletedAt: now })
      .where(and(eq(sites.id, params.siteId), eq(sites.organizationId, params.organizationId)));
    await tx.update(assets).set({ deletedAt: now }).where(eq(assets.siteId, params.siteId));

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'site',
        entityId: params.siteId,
        action: 'soft_delete',
        after: { deletedAt: now.toISOString() },
      },
      tx,
    );
  });
}
