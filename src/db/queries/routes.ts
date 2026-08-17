import 'server-only';

import { and, asc, eq, inArray, isNull, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  assets,
  customers,
  routes,
  serviceReports,
  serviceTypes,
  sites,
  users,
  vehicles,
  workOrders,
  type AssetType,
  type WorkOrderStatus,
} from '@/db/schema';
import { writeAudit } from './audit';
import { UserFacingError } from '@/lib/errors';

/**
 * The day's plan: routes and the stops on them.
 *
 * Sequence numbers are dense integers from 1, rewritten wholesale on every
 * reorder inside one transaction. Fractional ordering keys would avoid the
 * rewrite, but a driver reads "stop 4 of 9" off this number — it has to be the
 * number a human would write.
 */

export type BoardStop = {
  id: string;
  sequence: number;
  status: WorkOrderStatus;
  adminNotes: string | null;
  customerName: string;
  siteName: string;
  siteAddress: string;
  siteLat: number;
  siteLng: number;
  assetId: string;
  assetType: AssetType;
  assetLabel: string | null;
  capacityGallons: number;
  serviceTypeId: string;
  serviceTypeName: string;
  durationMin: number;
  gallonsPumped: string | null;
};

export type BoardRoute = {
  id: string;
  status: 'planned' | 'in_progress' | 'completed';
  assignedUserId: string | null;
  assignedUserName: string | null;
  vehicleId: string | null;
  vehicleLabel: string | null;
  stops: BoardStop[];
};

const stopColumns = {
  id: workOrders.id,
  routeId: workOrders.routeId,
  sequence: workOrders.sequence,
  status: workOrders.status,
  adminNotes: workOrders.adminNotes,
  customerName: customers.name,
  siteName: sites.name,
  siteAddress: sites.address,
  siteLat: sites.lat,
  siteLng: sites.lng,
  assetId: assets.id,
  assetType: assets.assetType,
  assetLabel: assets.label,
  capacityGallons: assets.capacityGallons,
  serviceTypeId: serviceTypes.id,
  serviceTypeName: serviceTypes.name,
  durationMin: serviceTypes.defaultDurationMin,
  gallonsPumped: serviceReports.gallonsPumped,
} as const;

function stopQuery() {
  return db
    .select(stopColumns)
    .from(workOrders)
    .innerJoin(assets, eq(assets.id, workOrders.assetId))
    .innerJoin(sites, eq(sites.id, assets.siteId))
    .innerJoin(customers, eq(customers.id, sites.customerId))
    .innerJoin(serviceTypes, eq(serviceTypes.id, workOrders.serviceTypeId))
    .leftJoin(serviceReports, eq(serviceReports.workOrderId, workOrders.id));
}

/** The whole board for one day: one route per driver plus the unassigned one. */
export async function getDayBoard(params: {
  organizationId: string;
  regionId: string;
  serviceDate: string;
}): Promise<BoardRoute[]> {
  const routeRows = await db
    .select({
      id: routes.id,
      status: routes.status,
      assignedUserId: routes.assignedUserId,
      assignedUserName: users.fullName,
      vehicleId: routes.vehicleId,
      vehicleLabel: vehicles.label,
    })
    .from(routes)
    .leftJoin(users, eq(users.id, routes.assignedUserId))
    .leftJoin(vehicles, eq(vehicles.id, routes.vehicleId))
    .where(
      and(
        eq(routes.organizationId, params.organizationId),
        eq(routes.regionId, params.regionId),
        eq(routes.serviceDate, params.serviceDate),
      ),
    )
    .orderBy(asc(users.fullName));

  if (routeRows.length === 0) return [];

  const stops = await stopQuery()
    .where(inArray(workOrders.routeId, routeRows.map((r) => r.id)))
    .orderBy(asc(workOrders.sequence));

  const byRoute = new Map<string, BoardStop[]>();
  for (const s of stops) {
    const { routeId, ...stop } = s;
    const list = byRoute.get(routeId) ?? [];
    list.push(stop);
    byRoute.set(routeId, list);
  }

  return routeRows.map((r) => ({ ...r, stops: byRoute.get(r.id) ?? [] }));
}

/** One driver's day, for the field screens. */
export async function getDriverDay(params: {
  organizationId: string;
  appUserId: string;
  serviceDate: string;
}) {
  const [route] = await db
    .select({
      id: routes.id,
      status: routes.status,
      vehicleLabel: vehicles.label,
      vehicleCapacity: vehicles.tankCapacityGallons,
    })
    .from(routes)
    .leftJoin(vehicles, eq(vehicles.id, routes.vehicleId))
    .where(
      and(
        eq(routes.organizationId, params.organizationId),
        eq(routes.assignedUserId, params.appUserId),
        eq(routes.serviceDate, params.serviceDate),
      ),
    )
    .limit(1);

  if (!route) return null;

  const stops = await stopQuery()
    .where(eq(workOrders.routeId, route.id))
    .orderBy(asc(workOrders.sequence));

  return {
    route,
    stops: stops.map(({ routeId: _routeId, ...stop }) => stop),
  };
}

export async function listDriverStopSiteIds(params: {
  organizationId: string;
  appUserId: string;
  serviceDate: string;
}) {
  const rows = await db
    .select({ siteId: assets.siteId, sequence: workOrders.sequence, workOrderId: workOrders.id })
    .from(workOrders)
    .innerJoin(routes, eq(routes.id, workOrders.routeId))
    .innerJoin(assets, eq(assets.id, workOrders.assetId))
    .where(
      and(
        eq(routes.organizationId, params.organizationId),
        eq(routes.assignedUserId, params.appUserId),
        eq(routes.serviceDate, params.serviceDate),
      ),
    )
    .orderBy(asc(workOrders.sequence));
  return rows;
}

export async function listDrivers(organizationId: string) {
  return db
    .select({ id: users.id, fullName: users.fullName, email: users.email })
    .from(users)
    .where(
      and(
        eq(users.organizationId, organizationId),
        eq(users.role, 'field_user'),
        eq(users.active, true),
      ),
    )
    .orderBy(asc(users.fullName));
}

export async function listServiceTypes(organizationId: string) {
  return db
    .select({
      id: serviceTypes.id,
      name: serviceTypes.name,
      defaultDurationMin: serviceTypes.defaultDurationMin,
    })
    .from(serviceTypes)
    .where(and(eq(serviceTypes.organizationId, organizationId), eq(serviceTypes.active, true)))
    .orderBy(asc(serviceTypes.defaultDurationMin));
}

export async function listVehicles(organizationId: string) {
  return db
    .select({
      id: vehicles.id,
      label: vehicles.label,
      tankCapacityGallons: vehicles.tankCapacityGallons,
    })
    .from(vehicles)
    .where(and(eq(vehicles.organizationId, organizationId), eq(vehicles.active, true)))
    .orderBy(asc(vehicles.label));
}

// --- Mutations ---------------------------------------------------------------

/** Finds or creates the route for a driver and date. A null driver is the
 *  unassigned column, which is a real route row so stops can live there before
 *  anyone owns them. */
async function ensureRoute(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  params: {
    organizationId: string;
    regionId: string;
    serviceDate: string;
    assignedUserId: string | null;
  },
) {
  const existing = await tx
    .select({ id: routes.id })
    .from(routes)
    .where(
      and(
        eq(routes.organizationId, params.organizationId),
        eq(routes.regionId, params.regionId),
        eq(routes.serviceDate, params.serviceDate),
        params.assignedUserId === null
          ? isNull(routes.assignedUserId)
          : eq(routes.assignedUserId, params.assignedUserId),
      ),
    )
    .limit(1);

  if (existing[0]) return existing[0].id;

  const [created] = await tx
    .insert(routes)
    .values({
      organizationId: params.organizationId,
      regionId: params.regionId,
      serviceDate: params.serviceDate,
      assignedUserId: params.assignedUserId,
    })
    .returning({ id: routes.id });
  if (!created) throw new Error('Could not create the route.');
  return created.id;
}

export async function addStop(params: {
  organizationId: string;
  regionId: string;
  actorUserId: string;
  serviceDate: string;
  assignedUserId: string | null;
  assetId: string;
  serviceTypeId: string;
  adminNotes: string | null;
}) {
  return db.transaction(async (tx) => {
    const routeId = await ensureRoute(tx, params);

    const [{ next = 1 } = { next: 1 }] = await tx
      .select({ next: raw<number>`coalesce(max(${workOrders.sequence}), 0) + 1` })
      .from(workOrders)
      .where(eq(workOrders.routeId, routeId));

    const [stop] = await tx
      .insert(workOrders)
      .values({
        organizationId: params.organizationId,
        routeId,
        assetId: params.assetId,
        serviceTypeId: params.serviceTypeId,
        sequence: next,
        adminNotes: params.adminNotes,
      })
      .returning();
    if (!stop) throw new Error('Could not add the stop.');

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'work_order',
        entityId: stop.id,
        action: 'create',
        after: {
          routeId,
          assetId: params.assetId,
          serviceDate: params.serviceDate,
          assignedUserId: params.assignedUserId,
          sequence: next,
        },
      },
      tx,
    );

    return { workOrderId: stop.id, routeId, sequence: next };
  });
}

/**
 * Applies a whole board layout at once: for each route, the stop ids in their
 * new order. One transaction, so a half-applied drag cannot exist.
 *
 * Sequences are written negative first, then positive, because the unique index
 * on (route_id, sequence) would otherwise trip over an intermediate collision.
 */
export async function applyBoardOrder(params: {
  organizationId: string;
  regionId: string;
  actorUserId: string;
  serviceDate: string;
  columns: { assignedUserId: string | null; workOrderIds: string[] }[];
}) {
  return db.transaction(async (tx) => {
    const allIds = params.columns.flatMap((c) => c.workOrderIds);
    if (allIds.length === 0) return;

    const owned = await tx
      .select({ id: workOrders.id, routeId: workOrders.routeId, sequence: workOrders.sequence })
      .from(workOrders)
      .where(and(eq(workOrders.organizationId, params.organizationId), inArray(workOrders.id, allIds)));

    if (owned.length !== allIds.length) {
      throw new UserFacingError('errors.layoutUnknownStops');
    }

    // Park every affected row out of the way of the unique index.
    await tx
      .update(workOrders)
      .set({ sequence: raw`-${workOrders.sequence} - 1000` })
      .where(inArray(workOrders.id, allIds));

    for (const column of params.columns) {
      const routeId = await ensureRoute(tx, {
        organizationId: params.organizationId,
        regionId: params.regionId,
        serviceDate: params.serviceDate,
        assignedUserId: column.assignedUserId,
      });

      for (const [index, workOrderId] of column.workOrderIds.entries()) {
        await tx
          .update(workOrders)
          .set({ routeId, sequence: index + 1 })
          .where(eq(workOrders.id, workOrderId));
      }
    }

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'route',
        entityId: null,
        action: 'reorder',
        after: {
          serviceDate: params.serviceDate,
          columns: params.columns.map((c) => ({
            assignedUserId: c.assignedUserId,
            count: c.workOrderIds.length,
          })),
        },
      },
      tx,
    );
  });
}

export async function updateStopNotes(params: {
  organizationId: string;
  actorUserId: string;
  workOrderId: string;
  adminNotes: string | null;
}) {
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select({ adminNotes: workOrders.adminNotes })
      .from(workOrders)
      .where(
        and(eq(workOrders.id, params.workOrderId), eq(workOrders.organizationId, params.organizationId)),
      )
      .limit(1);
    if (!before) throw new UserFacingError('errors.stopNotFound');

    await tx
      .update(workOrders)
      .set({ adminNotes: params.adminNotes })
      .where(eq(workOrders.id, params.workOrderId));

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'work_order',
        entityId: params.workOrderId,
        action: 'update',
        before: { adminNotes: before.adminNotes },
        after: { adminNotes: params.adminNotes },
      },
      tx,
    );
  });
}

export async function removeStop(params: {
  organizationId: string;
  actorUserId: string;
  workOrderId: string;
}) {
  return db.transaction(async (tx) => {
    const [stop] = await tx
      .select({ status: workOrders.status, routeId: workOrders.routeId, sequence: workOrders.sequence })
      .from(workOrders)
      .where(
        and(eq(workOrders.id, params.workOrderId), eq(workOrders.organizationId, params.organizationId)),
      )
      .limit(1);
    if (!stop) throw new UserFacingError('errors.stopNotFound');
    if (stop.status === 'completed') {
      throw new UserFacingError('errors.stopCompletedStays');
    }

    await tx.delete(workOrders).where(eq(workOrders.id, params.workOrderId));

    // Close the gap so the driver's numbering stays 1..n.
    const remaining = await tx
      .select({ id: workOrders.id })
      .from(workOrders)
      .where(eq(workOrders.routeId, stop.routeId))
      .orderBy(asc(workOrders.sequence));

    await tx
      .update(workOrders)
      .set({ sequence: raw`-${workOrders.sequence} - 1000` })
      .where(eq(workOrders.routeId, stop.routeId));

    for (const [index, row] of remaining.entries()) {
      await tx.update(workOrders).set({ sequence: index + 1 }).where(eq(workOrders.id, row.id));
    }

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'work_order',
        entityId: params.workOrderId,
        action: 'update',
        before: { status: stop.status, sequence: stop.sequence },
        after: { removed: true },
      },
      tx,
    );
  });
}

export async function assignVehicle(params: {
  organizationId: string;
  actorUserId: string;
  routeId: string;
  vehicleId: string | null;
}) {
  return db.transaction(async (tx) => {
    await tx
      .update(routes)
      .set({ vehicleId: params.vehicleId })
      .where(and(eq(routes.id, params.routeId), eq(routes.organizationId, params.organizationId)));

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'route',
        entityId: params.routeId,
        action: 'assign',
        after: { vehicleId: params.vehicleId },
      },
      tx,
    );
  });
}
