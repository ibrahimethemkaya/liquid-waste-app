import 'server-only';

import { z } from 'zod';
import { explainEnv } from './env';

/**
 * Server-only environment: the database connection and the service role key.
 *
 * `server-only` is the enforcement. If a module with 'use client' at the top
 * ever imports this, the build fails — which is the outcome we want, because the
 * alternative is Next.js inlining the service role key into a browser bundle.
 *
 * Read lazily so a build step that never touches the database does not need
 * these set.
 */

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  DATABASE_URL: z.string().startsWith('postgres'),
});

let cached: z.infer<typeof serverSchema> | null = null;

export function serverEnv() {
  if (cached) return cached;
  const parsed = serverSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    DATABASE_URL: process.env.DATABASE_URL,
  });
  if (!parsed.success) explainEnv(parsed.error, 'server');
  cached = parsed.data;
  return cached;
}
