import { pgEnum } from 'drizzle-orm/pg-core';

/**
 * Status is never a boolean and never free text. Each enum is mirrored as a
 * TypeScript union below, so a new value cannot be added in one place only.
 */

export const userRole = pgEnum('user_role', ['admin', 'field_user']);
export type UserRole = (typeof userRole.enumValues)[number];

export const assetType = pgEnum('asset_type', ['grease_trap', 'septic_tank', 'lift_station']);
export type AssetType = (typeof assetType.enumValues)[number];

export const routeStatus = pgEnum('route_status', ['planned', 'in_progress', 'completed']);
export type RouteStatus = (typeof routeStatus.enumValues)[number];

export const workOrderStatus = pgEnum('work_order_status', [
  'scheduled',
  'en_route',
  'on_site',
  'completed',
  'skipped',
]);
export type WorkOrderStatus = (typeof workOrderStatus.enumValues)[number];

export const auditAction = pgEnum('audit_action', [
  'create',
  'update',
  'soft_delete',
  'restore',
  'move',
  'reorder',
  'assign',
  'status_change',
  'login_blocked',
]);
export type AuditAction = (typeof auditAction.enumValues)[number];

/** Display metadata for asset types. Colours are design tokens, not hex
 *  literals, so the palette stays in one file. The code is what carries the
 *  meaning when colour cannot — small pins, greyscale print, colour blindness. */
export const ASSET_TYPE_META: Record<
  AssetType,
  { label: string; code: string; token: string; softToken: string }
> = {
  grease_trap: { label: 'Grease trap', code: 'GT', token: 'grease', softToken: 'grease-soft' },
  septic_tank: { label: 'Septic tank', code: 'ST', token: 'septic', softToken: 'septic-soft' },
  lift_station: { label: 'Lift station', code: 'LS', token: 'lift', softToken: 'lift-soft' },
};

export const WORK_ORDER_STATUS_META: Record<
  WorkOrderStatus,
  { label: string; token: string; softToken: string }
> = {
  scheduled: { label: 'Scheduled', token: 'scheduled', softToken: 'scheduled-soft' },
  en_route: { label: 'En route', token: 'enroute', softToken: 'enroute-soft' },
  on_site: { label: 'On site', token: 'onsite', softToken: 'onsite-soft' },
  completed: { label: 'Completed', token: 'completed', softToken: 'completed-soft' },
  skipped: { label: 'Skipped', token: 'skipped', softToken: 'skipped-soft' },
};
