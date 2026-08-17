import 'server-only';

import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, type UserRole } from '@/db/schema';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { writeAudit } from './audit';
import { UserFacingError } from '@/lib/errors';

/**
 * User management. Creating a login needs the Supabase admin API, which needs
 * the service role key — so this module is server-only and every entry point
 * that reaches it has already passed requireRole('admin').
 */

export async function listUsers(organizationId: string) {
  return db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      active: users.active,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.organizationId, organizationId))
    .orderBy(asc(users.role), asc(users.fullName));
}

/**
 * Creates the auth login and the app row together. If the app row fails the
 * auth user is deleted again — an orphan login that can authenticate but has no
 * role would sit in a state no screen knows how to show.
 */
export async function createUser(params: {
  organizationId: string;
  actorUserId: string;
  email: string;
  fullName: string;
  role: UserRole;
  temporaryPassword: string;
}) {
  const supabase = createSupabaseAdminClient(); // service role: creating a login
  const email = params.email.trim().toLowerCase();

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: params.temporaryPassword,
    email_confirm: true,
    app_metadata: { role: params.role },
  });
  if (error) throw new Error(error.message);
  const authUserId = data.user.id;

  try {
    const [created] = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(users)
        .values({
          organizationId: params.organizationId,
          authUserId,
          email,
          fullName: params.fullName.trim(),
          role: params.role,
          active: true,
        })
        .returning();

      await writeAudit(
        {
          organizationId: params.organizationId,
          actorUserId: params.actorUserId,
          entity: 'user',
          entityId: rows[0]?.id ?? null,
          action: 'create',
          after: { email, fullName: params.fullName, role: params.role },
        },
        tx,
      );
      return rows;
    });
    if (!created) throw new Error('Could not create the user record.');
    return created;
  } catch (error) {
    await supabase.auth.admin.deleteUser(authUserId);
    throw error;
  }
}

export async function changeUserRole(params: {
  organizationId: string;
  actorUserId: string;
  userId: string;
  role: UserRole;
}) {
  if (params.userId === params.actorUserId) {
    throw new UserFacingError('errors.cannotChangeOwnRole');
  }

  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, params.userId), eq(users.organizationId, params.organizationId)))
    .limit(1);
  if (!target) throw new UserFacingError('errors.userNotFound');

  await db.transaction(async (tx) => {
    await tx.update(users).set({ role: params.role }).where(eq(users.id, params.userId));
    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'user',
        entityId: params.userId,
        action: 'update',
        before: { role: target.role },
        after: { role: params.role },
      },
      tx,
    );
  });

  // Mirror into auth metadata so the JWT hook and the app agree even before the
  // next sign-in.
  const supabase = createSupabaseAdminClient(); // service role: JWT claims
  await supabase.auth.admin.updateUserById(target.authUserId, {
    app_metadata: { role: params.role },
  });
}

export async function setUserActive(params: {
  organizationId: string;
  actorUserId: string;
  userId: string;
  active: boolean;
}) {
  if (params.userId === params.actorUserId && !params.active) {
    throw new UserFacingError('errors.cannotDeactivateSelf');
  }

  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, params.userId), eq(users.organizationId, params.organizationId)))
    .limit(1);
  if (!target) throw new UserFacingError('errors.userNotFound');

  await db.transaction(async (tx) => {
    await tx.update(users).set({ active: params.active }).where(eq(users.id, params.userId));
    await writeAudit(
      {
        organizationId: params.organizationId,
        actorUserId: params.actorUserId,
        entity: 'user',
        entityId: params.userId,
        action: params.active ? 'restore' : 'soft_delete',
        before: { active: target.active },
        after: { active: params.active },
      },
      tx,
    );
  });

  const supabase = createSupabaseAdminClient(); // service role: revoking access

  if (!params.active) {
    // Banning ends the sessions the user already holds. Without this they keep
    // working until their access token expires.
    await supabase.auth.admin.updateUserById(target.authUserId, { ban_duration: '876000h' });
  } else {
    await supabase.auth.admin.updateUserById(target.authUserId, { ban_duration: 'none' });
  }
}

export async function resetUserPassword(params: {
  organizationId: string;
  actorUserId: string;
  userId: string;
  temporaryPassword: string;
}) {
  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, params.userId), eq(users.organizationId, params.organizationId)))
    .limit(1);
  if (!target) throw new UserFacingError('errors.userNotFound');

  const supabase = createSupabaseAdminClient(); // service role: setting a password
  const { error } = await supabase.auth.admin.updateUserById(target.authUserId, {
    password: params.temporaryPassword,
  });
  if (error) throw new Error(error.message);

  // The password itself never reaches the audit trail.
  await writeAudit({
    organizationId: params.organizationId,
    actorUserId: params.actorUserId,
    entity: 'user',
    entityId: params.userId,
    action: 'update',
    after: { passwordReset: true },
  });
}
