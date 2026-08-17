import { z } from 'zod';

/**
 * Public environment. Safe in the browser, and only the browser-safe half lives
 * here — the server half is in env.server.ts, which is marked server-only so a
 * client component importing it is a build error rather than a leak.
 *
 * Parsed at module load so a missing variable fails at the edge of the process
 * instead of as a null dereference three layers in.
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_MAPBOX_TOKEN: z.string().startsWith('pk.'),
  NEXT_PUBLIC_COMPANY_NAME: z.string().min(1).default('Waste Ops'),
});

export function explainEnv(error: z.ZodError, kind: string): never {
  const missing = error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid ${kind} environment. Fix .env.local (see .env.example):\n${missing}`);
}

// Each variable is referenced literally so Next.js can statically inline it.
const parsed = publicSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_MAPBOX_TOKEN: process.env.NEXT_PUBLIC_MAPBOX_TOKEN,
  NEXT_PUBLIC_COMPANY_NAME: process.env.NEXT_PUBLIC_COMPANY_NAME,
});

export const publicEnv = parsed.success ? parsed.data : explainEnv(parsed.error, 'public');
