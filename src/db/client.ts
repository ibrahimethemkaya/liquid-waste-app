import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import { serverEnv } from '@/lib/env.server';

/**
 * Direct Postgres access, used by server code that needs joins RLS-scoped
 * queries cannot express, plus migrations and the seed.
 *
 * This connection is NOT RLS-scoped — it authenticates as the database owner.
 * Authorisation for these paths comes from requireRole() at the route
 * boundary. Anything reachable by a field user goes through Supabase clients
 * instead, so RLS is the enforcing layer there.
 */

declare global {
  // Cached across hot reloads so dev does not exhaust the connection pool.
  var __wasteOpsSql: ReturnType<typeof postgres> | undefined;
}

function connection() {
  if (!globalThis.__wasteOpsSql) {
    globalThis.__wasteOpsSql = postgres(serverEnv().DATABASE_URL, {
      max: 5,
      idle_timeout: 20,
      prepare: false, // Supabase transaction pooler does not support prepared statements.
    });
  }
  return globalThis.__wasteOpsSql;
}

export const sql = connection();
export const db = drizzle(sql, { schema });
export type Db = typeof db;
