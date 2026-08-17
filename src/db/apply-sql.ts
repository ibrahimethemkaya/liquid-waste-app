/**
 * Applies every hand-written SQL file in supabase/migrations in filename
 * order. Each file is written to be idempotent, so this is safe to re-run
 * after any schema push.
 *
 *   pnpm db:sql
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from 'dotenv';
import postgres from 'postgres';

config({ path: '.env.local' });

const DIR = join(process.cwd(), 'supabase', 'migrations');

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local.');

  const files = (await readdir(DIR)).filter((f) => f.endsWith('.sql')).sort();
  if (files.length === 0) throw new Error(`No .sql files found in ${DIR}`);

  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

  try {
    for (const file of files) {
      const body = await readFile(join(DIR, file), 'utf8');
      process.stdout.write(`  applying ${file} … `);
      await sql.unsafe(body);
      process.stdout.write('ok\n');
    }
    console.log(`\n${files.length} SQL file(s) applied.`);
    console.log(
      '\nReminder: the JWT hook still has to be switched on by hand, once, at\n' +
        'Supabase > Authentication > Hooks > Customize Access Token (JWT) Claims\n' +
        '  -> Postgres -> public.custom_access_token_hook\n' +
        'Until then every RLS policy sees a null role and denies everything.',
    );
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error('\nSQL apply failed:\n', error instanceof Error ? error.message : error);
  process.exit(1);
});
