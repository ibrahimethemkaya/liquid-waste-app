import 'server-only';

import { and, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  assets,
  customers,
  routes,
  serviceReports,
  serviceTypes,
  sites,
  vehicles,
  workOrders,
  type WorkOrderStatus,
} from '@/db/schema';
import { writeAudit } from './audit';
import { UserFacingError } from '@/lib/errors';

/**
 * One stop, as the driver standing next to the tank needs it.
 *
 * `loadJob` takes the requesting user and returns null when the stop is not
 * theirs — a driver cannot read another driver's job by guessing a URL, and the
 * check happens here rather than in the page so no page can forget it.
 */

export type JobDetail = {
  workOrderId: string;
  sequence: number;
  status: WorkOrderStatus;
  adminNotes: string | null;
  routeId: string;
  serviceDate: string;
  totalStops: number;

  customerId: string;
  customerName: string;
  accountNo: string;

  siteId: string;
  siteName: string;
  address: string;
  lat: number;
  lng: number;
  accessNotes: string | null;
  gateCode: string | null;
  contactName: string | null;
  contactPhone: string | null;

  assetId: string;
  assetType: 'grease_trap' | 'septic_tank' | 'lift_station';
  assetLabel: string | null;
  capacityGallons: number;
  assetNotes: string | null;

  serviceTypeName: string;
  durationMin: number;

  vehicleLabel: string | null;
  vehicleCapacity: number | null;

  report: {
    id: string;
    arrivedAt: Date | null;
    departedAt: Date | null;
    arrivalLat: number | null;
    arrivalLng: number | null;
    gallonsPumped: string | null;
    fieldNotes: string | null;
  } | null;
};

export async function loadJob(params: {
  organizationId: string;
  workOrderId: string;
  /** Admins may open any stop. A driver only their own. */
  restrictToUserId: string | null;
}): Promise<JobDetail | null> {
  const [row] = await db
    .select({
      workOrderId: workOrders.id,
      sequence: workOrders.sequence,
      status: workOrders.status,
      adminNotes: workOrders.adminNotes,
      routeId: routes.id,
      serviceDate: routes.serviceDate,
      assignedUserId: routes.assignedUserId,

      customerId: customers.id,
      customerName: customers.name,
      accountNo: customers.accountNo,

      siteId: sites.id,
      siteName: sites.name,
      address: sites.address,
      lat: sites.lat,
      lng: sites.lng,
      accessNotes: sites.accessNotes,
      gateCode: sites.gateCode,
      contactName: sites.contactName,
      contactPhone: sites.contactPhone,

      assetId: assets.id,
      assetType: assets.assetType,
      assetLabel: assets.label,
      capacityGallons: assets.capacityGallons,
      assetNotes: assets.notes,

      serviceTypeName: serviceTypes.name,
      durationMin: serviceTypes.defaultDurationMin,

      vehicleLabel: vehicles.label,
      vehicleCapacity: vehicles.tankCapacityGallons,

      reportId: serviceReports.id,
      arrivedAt: serviceReports.arrivedAt,
      departedAt: serviceReports.departedAt,
      arrivalLat: serviceReports.arrivalLat,
      arrivalLng: serviceReports.arrivalLng,
      gallonsPumped: serviceReports.gallonsPumped,
      fieldNotes: serviceReports.fieldNotes,
    })
    .from(workOrders)
    .innerJoin(routes, eq(routes.id, workOrders.routeId))
    .innerJoin(assets, eq(assets.id, workOrders.assetId))
    .innerJoin(sites, eq(sites.id, assets.siteId))
    .innerJoin(customers, eq(customers.id, sites.customerId))
    .innerJoin(serviceTypes, eq(serviceTypes.id, workOrders.serviceTypeId))
    .leftJoin(vehicles, eq(vehicles.id, routes.vehicleId))
    .leftJoin(serviceReports, eq(serviceReports.workOrderId, workOrders.id))
    .where(
      and(
        eq(workOrders.id, params.workOrderId),
        eq(workOrders.organizationId, params.organizationId),
      ),
    )
    .limit(1);

  if (!row) return null;
  if (params.restrictToUserId && row.assignedUserId !== params.restrictToUserId) return null;

  const siblings = await db
    .select({ id: workOrders.id })
    .from(workOrders)
    .where(eq(workOrders.routeId, row.routeId));

  const { assignedUserId: _assignedUserId, reportId, arrivedAt, departedAt, arrivalLat, arrivalLng, gallonsPumped, fieldNotes, ...rest } = row;

  return {
    ...rest,
    totalStops: siblings.length,
    report: reportId
      ? { id: reportId, arrivedAt, departedAt, arrivalLat, arrivalLng, gallonsPumped, fieldNotes }
      : null,
  };
}

/**
 * Records arrival. Creating the report and moving the status happen together —
 * a stop that says on_site with no arrival time would be a stop nobody can
 * account for later.
 *
 * Coordinates are optional on purpose. If the iPad refuses the location prompt
 * the driver still gets to work; the row simply records that there was no fix.
 */
export async function recordArrival(params: {
  organizationId: string;
  appUserId: string;
  workOrderId: string;
  lat: number | null;
  lng: number | null;
}) {
  return db.transaction(async (tx) => {
    const [stop] = await tx
      .select({ id: workOrders.id, status: workOrders.status, assignedUserId: routes.assignedUserId, routeId: routes.id })
      .from(workOrders)
      .innerJoin(routes, eq(routes.id, workOrders.routeId))
      .where(
        and(
          eq(workOrders.id, params.workOrderId),
          eq(workOrders.organizationId, params.organizationId),
        ),
      )
      .limit(1);
    if (!stop) throw new UserFacingError('errors.stopNotFound');
    if (stop.assignedUserId !== params.appUserId) throw new UserFacingError('errors.stopNotYours');
    if (stop.status === 'completed') throw new UserFacingError('errors.stopAlreadyComplete');

    const arrivedAt = new Date();

    const [report] = await tx
      .insert(serviceReports)
      .values({
        organizationId: params.organizationId,
        workOrderId: params.workOrderId,
        arrivedAt,
        arrivalLat: params.lat,
        arrivalLng: params.lng,
        createdByUserId: params.appUserId,
      })
      .onConflictDoUpdate({
        target: serviceReports.workOrderId,
        // Re-arriving keeps the first timestamp: the driver may have tapped
        // twice, or come back after a gate delay. The first arrival is the one
        // the customer was billed against.
        set: { updatedAt: arrivedAt },
      })
      .returning();

    await tx
      .update(workOrders)
      .set({ status: 'on_site' })
      .where(eq(workOrders.id, params.workOrderId));

    await tx
      .update(routes)
      .set({ status: 'in_progress' })
      .where(and(eq(routes.id, stop.routeId), eq(routes.status, 'planned')));

    // Coordinates are operational data, not contact data — safe to log. The
    // audit row deliberately does not carry the gate code.
    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.appUserId,
        entity: 'work_order',
        entityId: params.workOrderId,
        action: 'status_change',
        before: { status: stop.status },
        after: { status: 'on_site', arrivedAt: arrivedAt.toISOString(), hasGpsFix: params.lat !== null },
      },
      tx,
    );

    return { reportId: report?.id ?? null };
  });
}

export async function saveServiceReport(params: {
  organizationId: string;
  appUserId: string;
  workOrderId: string;
  gallonsPumped: string;
  fieldNotes: string | null;
  complete: boolean;
}) {
  return db.transaction(async (tx) => {
    const [stop] = await tx
      .select({ status: workOrders.status, assignedUserId: routes.assignedUserId, routeId: routes.id })
      .from(workOrders)
      .innerJoin(routes, eq(routes.id, workOrders.routeId))
      .where(
        and(
          eq(workOrders.id, params.workOrderId),
          eq(workOrders.organizationId, params.organizationId),
        ),
      )
      .limit(1);
    if (!stop) throw new UserFacingError('errors.stopNotFound');
    if (stop.assignedUserId !== params.appUserId) throw new UserFacingError('errors.stopNotYours');

    const departedAt = params.complete ? new Date() : null;

    const [report] = await tx
      .insert(serviceReports)
      .values({
        organizationId: params.organizationId,
        workOrderId: params.workOrderId,
        arrivedAt: new Date(),
        gallonsPumped: params.gallonsPumped,
        fieldNotes: params.fieldNotes,
        departedAt,
        createdByUserId: params.appUserId,
      })
      .onConflictDoUpdate({
        target: serviceReports.workOrderId,
        set: { gallonsPumped: params.gallonsPumped, fieldNotes: params.fieldNotes, departedAt },
      })
      .returning();

    if (params.complete) {
      await tx
        .update(workOrders)
        .set({ status: 'completed' })
        .where(eq(workOrders.id, params.workOrderId));

      // Last stop done closes the route, so tomorrow's board is not showing
      // yesterday as still running.
      const open = await tx
        .select({ id: workOrders.id })
        .from(workOrders)
        .where(and(eq(workOrders.routeId, stop.routeId), eq(workOrders.status, 'scheduled')));
      const onSite = await tx
        .select({ id: workOrders.id })
        .from(workOrders)
        .where(and(eq(workOrders.routeId, stop.routeId), eq(workOrders.status, 'on_site')));

      if (open.length === 0 && onSite.length === 0) {
        await tx.update(routes).set({ status: 'completed' }).where(eq(routes.id, stop.routeId));
      }
    }

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.appUserId,
        entity: 'service_report',
        entityId: report?.id ?? null,
        action: params.complete ? 'status_change' : 'update',
        after: {
          workOrderId: params.workOrderId,
          gallonsPumped: params.gallonsPumped,
          completed: params.complete,
        },
      },
      tx,
    );

    return { reportId: report?.id ?? null };
  });
}

export async function skipStop(params: {
  organizationId: string;
  appUserId: string;
  workOrderId: string;
  reason: string;
}) {
  return db.transaction(async (tx) => {
    const [stop] = await tx
      .select({ status: workOrders.status, assignedUserId: routes.assignedUserId })
      .from(workOrders)
      .innerJoin(routes, eq(routes.id, workOrders.routeId))
      .where(
        and(
          eq(workOrders.id, params.workOrderId),
          eq(workOrders.organizationId, params.organizationId),
        ),
      )
      .limit(1);
    if (!stop) throw new UserFacingError('errors.stopNotFound');
    if (stop.assignedUserId !== params.appUserId) throw new UserFacingError('errors.stopNotYours');
    if (stop.status === 'completed') throw new UserFacingError('errors.stopAlreadyComplete');

    await tx
      .update(workOrders)
      .set({ status: 'skipped' })
      .where(eq(workOrders.id, params.workOrderId));

    // Why a stop was skipped is the question dispatch asks the next morning, so
    // the reason goes on the report rather than into a log line.
    await tx
      .insert(serviceReports)
      .values({
        organizationId: params.organizationId,
        workOrderId: params.workOrderId,
        fieldNotes: `Skipped: ${params.reason}`,
        createdByUserId: params.appUserId,
      })
      .onConflictDoUpdate({
        target: serviceReports.workOrderId,
        set: { fieldNotes: `Skipped: ${params.reason}` },
      });

    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.appUserId,
        entity: 'work_order',
        entityId: params.workOrderId,
        action: 'status_change',
        before: { status: stop.status },
        after: { status: 'skipped', reason: params.reason },
      },
      tx,
    );
  });
}
