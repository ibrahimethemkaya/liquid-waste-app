import 'server-only';

import { desc, eq } from 'drizzle-orm';
import { auditLog, users, type AuditAction } from '@/db/schema';
import { db, type Db } from '@/db/client';

/**
 * Every admin mutation writes one of these, in the same transaction as the
 * change, so a row cannot exist without its trail.
 *
 * `before`/`after` hold only the fields that changed. Never the whole row:
 * gate codes, signature images and contact details must not end up in a log
 * table that a support query will one day dump to a terminal.
 */

const REDACTED = new Set(['gateCode', 'gate_code', 'contactPhone', 'contact_phone', 'taxId', 'tax_id']);

function scrub(value: Record<string, unknown> | null | undefined) {
  if (!value) return null;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = REDACTED.has(key) ? (v == null ? null : '[redacted]') : v;
  }
  return out;
}

export type AuditInput = {
  organizationId: string;
  actorUserId: string | null;
  entity: string;
  entityId: string | null;
  action: AuditAction;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
};

/** Pass the transaction handle when there is one — the point of this table is
 *  that it commits or rolls back with the change it describes. */
export async function writeAudit(input: AuditInput, tx: Db | Parameters<Parameters<Db['transaction']>[0]>[0] = db) {
  await tx.insert(auditLog).values({
    organizationId: input.organizationId,
    actorUserId: input.actorUserId,
    entity: input.entity,
    entityId: input.entityId,
    action: input.action,
    before: scrub(input.before),
    after: scrub(input.after),
  });
}

export async function listRecentAudit(organizationId: string, limit = 100) {
  return db
    .select({
      id: auditLog.id,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      action: auditLog.action,
      before: auditLog.before,
      after: auditLog.after,
      createdAt: auditLog.createdAt,
      actorName: users.fullName,
      actorEmail: users.email,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorUserId))
    .where(eq(auditLog.organizationId, organizationId))
    .orderBy(desc(auditLog.createdAt))
    .limit(limit);
}
