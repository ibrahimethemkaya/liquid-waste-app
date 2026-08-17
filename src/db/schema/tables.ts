import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
  assetType,
  auditAction,
  routeStatus,
  userRole,
  workOrderStatus,
} from './enums';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const organizations = pgTable('organizations', {
  id: id(),
  name: text('name').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/**
 * A region is the unit of jurisdiction: its timezone drives every rendered
 * date, its invoice prefix drives ticket numbering, and compliance_profile
 * holds everything state-specific so no state code is ever hardcoded.
 */
export const regions = pgTable(
  'regions',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    stateCode: text('state_code').notNull(),
    name: text('name').notNull(),
    timezone: text('timezone').notNull(),
    invoicePrefix: text('invoice_prefix').notNull(),
    permitNumber: text('permit_number'),
    complianceProfile: jsonb('compliance_profile')
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('regions_org_state_unique').on(t.organizationId, t.stateCode)],
);

export const users = pgTable(
  'users',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    authUserId: uuid('auth_user_id').notNull(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    role: userRole('role').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('users_auth_user_id_unique').on(t.authUserId),
    uniqueIndex('users_email_unique').on(t.email),
    index('users_org_idx').on(t.organizationId),
  ],
);

export const customers = pgTable(
  'customers',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    accountNo: text('account_no').notNull(),
    taxId: text('tax_id'),
    billingAddress: text('billing_address'),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('customers_org_account_unique').on(t.organizationId, t.accountNo),
    index('customers_org_idx').on(t.organizationId),
  ],
);

export const sites = pgTable(
  'sites',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    regionId: uuid('region_id')
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    accessNotes: text('access_notes'),
    gateCode: text('gate_code'),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('sites_customer_idx').on(t.customerId),
    index('sites_region_idx').on(t.regionId),
    index('sites_org_idx').on(t.organizationId),
  ],
);

export const assets = pgTable(
  'assets',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    siteId: uuid('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'restrict' }),
    assetType: assetType('asset_type').notNull(),
    label: text('label'),
    capacityGallons: integer('capacity_gallons').notNull(),
    notes: text('notes'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('assets_site_idx').on(t.siteId), index('assets_org_idx').on(t.organizationId)],
);

export const serviceTypes = pgTable(
  'service_types',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    defaultDurationMin: integer('default_duration_min').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('service_types_org_name_unique').on(t.organizationId, t.name)],
);

export const vehicles = pgTable(
  'vehicles',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    label: text('label').notNull(),
    plate: text('plate'),
    tankCapacityGallons: integer('tank_capacity_gallons').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('vehicles_org_label_unique').on(t.organizationId, t.label)],
);

export const routes = pgTable(
  'routes',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    regionId: uuid('region_id')
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    serviceDate: date('service_date').notNull(),
    assignedUserId: uuid('assigned_user_id').references(() => users.id, { onDelete: 'restrict' }),
    vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'set null' }),
    status: routeStatus('status').notNull().default('planned'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // One route per driver per day. The unassigned column is a single route
    // with a null assignee, which this constraint does not restrict.
    uniqueIndex('routes_day_user_unique')
      .on(t.regionId, t.serviceDate, t.assignedUserId)
      .where(sql`assigned_user_id is not null`),
    index('routes_date_idx').on(t.serviceDate),
    index('routes_assigned_idx').on(t.assignedUserId),
  ],
);

export const workOrders = pgTable(
  'work_orders',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    routeId: uuid('route_id')
      .notNull()
      .references(() => routes.id, { onDelete: 'cascade' }),
    assetId: uuid('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'restrict' }),
    serviceTypeId: uuid('service_type_id')
      .notNull()
      .references(() => serviceTypes.id, { onDelete: 'restrict' }),
    sequence: integer('sequence').notNull(),
    status: workOrderStatus('status').notNull().default('scheduled'),
    adminNotes: text('admin_notes'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('work_orders_route_idx').on(t.routeId),
    index('work_orders_asset_idx').on(t.assetId),
  ],
);

export const serviceReports = pgTable(
  'service_reports',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    workOrderId: uuid('work_order_id')
      .notNull()
      .references(() => workOrders.id, { onDelete: 'cascade' }),
    arrivedAt: timestamp('arrived_at', { withTimezone: true }),
    departedAt: timestamp('departed_at', { withTimezone: true }),
    arrivalLat: doublePrecision('arrival_lat'),
    arrivalLng: doublePrecision('arrival_lng'),
    gallonsPumped: numeric('gallons_pumped', { precision: 10, scale: 2 }),
    fieldNotes: text('field_notes'),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('service_reports_work_order_unique').on(t.workOrderId)],
);

/**
 * Reserved for the ticket phase. The table exists now so the numbering
 * function, its sequence and its RLS policies are in place and tested before
 * anything writes to it.
 *
 * A signed row is immutable: no update path, no regeneration. A correction is
 * a new row with supersedes_ticket_id set.
 */
export const serviceTickets = pgTable(
  'service_tickets',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    regionId: uuid('region_id')
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    serviceReportId: uuid('service_report_id')
      .notNull()
      .references(() => serviceReports.id, { onDelete: 'restrict' }),
    ticketNo: text('ticket_no').notNull(),
    customerSnapshot: jsonb('customer_snapshot').notNull(),
    entityName: text('entity_name').notNull(),
    entityIdNo: text('entity_id_no'),
    amountCents: integer('amount_cents').notNull(),
    signerName: text('signer_name').notNull(),
    signerTitle: text('signer_title').notNull(),
    signaturePngPath: text('signature_png_path'),
    signedAt: timestamp('signed_at', { withTimezone: true }).notNull(),
    signatureLat: doublePrecision('signature_lat'),
    signatureLng: doublePrecision('signature_lng'),
    pdfPath: text('pdf_path'),
    pdfSha256: text('pdf_sha256'),
    supersedesTicketId: uuid('supersedes_ticket_id'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('service_tickets_no_unique').on(t.ticketNo),
    // One ticket per report unless it supersedes another — makes the finalize
    // endpoint idempotent at the database level, not just in application code.
    uniqueIndex('service_tickets_report_unique')
      .on(t.serviceReportId)
      .where(sql`supersedes_ticket_id is null`),
  ],
);

/**
 * Backing store for allocate_ticket_no(). One row per region per year, bumped
 * with UPDATE ... RETURNING so concurrent callers serialise on the row lock.
 *
 * A Postgres sequence would be faster but leaks numbers on rollback, and a
 * service ticket series with holes in it is a question an auditor gets to ask.
 * At this volume — hundreds of tickets a day — the row lock costs nothing.
 *
 * Never written to directly. allocate_ticket_no() is the only writer.
 */
export const ticketCounters = pgTable(
  'ticket_counters',
  {
    regionId: uuid('region_id')
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    year: integer('year').notNull(),
    lastNo: integer('last_no').notNull().default(0),
  },
  (t) => [unique('ticket_counters_pk').on(t.regionId, t.year)],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    entity: text('entity').notNull(),
    entityId: uuid('entity_id'),
    action: auditAction('action').notNull(),
    before: jsonb('before'),
    after: jsonb('after'),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_log_entity_idx').on(t.entity, t.entityId),
    index('audit_log_created_idx').on(t.createdAt),
  ],
);
