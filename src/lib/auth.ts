import 'server-only';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, regions, type UserRole } from '@/db/schema';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Every protected page and route handler starts here.
 *
 * The role is read from the app user row, which is the same source the JWT
 * hook copies from — so the app's answer and RLS's answer cannot drift. A role
 * arriving from the client is never trusted anywhere.
 */

export type SessionUser = {
  id: string;
  authUserId: string;
  email: string;
  fullName: string;
  role: UserRole;
  organizationId: string;
};

export class Forbidden extends Error {
  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'Forbidden';
  }
}

export class Unauthorized extends Error {
  constructor(message = 'Not signed in') {
    super(message);
    this.name = 'Unauthorized';
  }
}

/** The signed-in user, or null. Never throws — for layouts that render both ways. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [row] = await db.select().from(users).where(eq(users.authUserId, user.id)).limit(1);
  if (!row || !row.active) return null;

  return {
    id: row.id,
    authUserId: row.authUserId,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    organizationId: row.organizationId,
  };
}

/**
 * Page guard. Redirects rather than throwing, because a driver who typed the
 * wrong URL wants their route back, not a stack trace.
 */
export async function requirePageRole(role: UserRole | 'any'): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (role !== 'any' && user.role !== role) {
    // Admins may look at the field screens; drivers never learn the admin ones
    // exist — they land back on their day, not on a 403.
    redirect(user.role === 'admin' ? '/admin/day' : '/field/today');
  }
  return user;
}

/**
 * Route handler guard. Throws, so the handler can turn it into a status code.
 * Use `handleAuthError` in the catch.
 */
export async function requireRole(role: UserRole | 'any'): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Unauthorized();
  if (role !== 'any' && user.role !== role) throw new Forbidden(`Requires ${role}`);
  return user;
}

/** The one region a user works in, for now. Timezone and ticket prefix come
 *  from here and never from a constant. */
export async function getDefaultRegion(organizationId: string) {
  const [region] = await db
    .select()
    .from(regions)
    .where(eq(regions.organizationId, organizationId))
    .limit(1);
  if (!region) throw new Error('No region configured. Run pnpm db:seed.');
  return region;
}

export function authErrorStatus(error: unknown): number | null {
  if (error instanceof Unauthorized) return 401;
  if (error instanceof Forbidden) return 403;
  return null;
}
