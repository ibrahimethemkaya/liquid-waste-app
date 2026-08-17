import { defineConfig } from 'drizzle-kit';
import { config } from 'dotenv';

config({ path: '.env.local' });

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local.');

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './supabase/migrations/drizzle',
  dialect: 'postgresql',
  dbCredentials: { url },
  // Supabase owns these schemas; Drizzle must never try to manage them.
  schemaFilter: ['public'],
  verbose: true,
  strict: true,
});
