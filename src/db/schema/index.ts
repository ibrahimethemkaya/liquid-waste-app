export * from './enums';
export * from './tables';

import type { InferSelectModel } from 'drizzle-orm';
import {
  assets,
  auditLog,
  customers,
  organizations,
  regions,
  routes,
  serviceReports,
  serviceTickets,
  serviceTypes,
  sites,
  users,
  vehicles,
  workOrders,
} from './tables';

export type Organization = InferSelectModel<typeof organizations>;
export type Region = InferSelectModel<typeof regions>;
export type AppUser = InferSelectModel<typeof users>;
export type Customer = InferSelectModel<typeof customers>;
export type Site = InferSelectModel<typeof sites>;
export type Asset = InferSelectModel<typeof assets>;
export type ServiceType = InferSelectModel<typeof serviceTypes>;
export type Vehicle = InferSelectModel<typeof vehicles>;
export type Route = InferSelectModel<typeof routes>;
export type WorkOrder = InferSelectModel<typeof workOrders>;
export type ServiceReport = InferSelectModel<typeof serviceReports>;
export type ServiceTicket = InferSelectModel<typeof serviceTickets>;
export type AuditLogRow = InferSelectModel<typeof auditLog>;
