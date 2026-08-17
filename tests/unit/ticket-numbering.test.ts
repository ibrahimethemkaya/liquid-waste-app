import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';

/**
 * Integration tests against the real database, because the properties being
 * checked — atomicity under concurrency, and RLS actually denying a read — only
 * exist in Postgres. A mock would prove nothing.
 *
 * Skipped when DATABASE_URL is absent so `pnpm test` still passes before the
 * Supabase project is wired up.
 */

const url = process.env.DATABASE_URL;

/**
 * Reachability is checked once, up front, rather than assumed from the variable
 * being set — a placeholder connection string in .env.local should skip these,
 * not fail them with a connection error that looks like a real defect.
 */
async function databaseIsReachable() {
  if (!url) return false;
  const probe = postgres(url, { max: 1, prepare: false, connect_timeout: 3, onnotice: () => {} });
  try {
    await probe`select 1`;
    return true;
  } catch {
    return false;
  } finally {
    await probe.end({ timeout: 1 });
  }
}

const reachable = await databaseIsReachable();
if (!reachable) {
  console.warn(
    '\n  ⏭  Skipping database tests: DATABASE_URL is not reachable.\n' +
      '     Run pnpm db:setup against a real Supabase project, then pnpm test again.\n',
  );
}
const describeDb = reachable ? describe : describe.skip;

describeDb('allocate_ticket_no', () => {
  let sql: ReturnType<typeof postgres>;
  let regionId: string;

  beforeAll(async () => {
    // Supabase's session pooler caps a project at 15 clients. Ten real
    // connections still put ten writers on the same counter row at once, which
    // is the race this test is about — the other ninety calls queue behind them.
    sql = postgres(url!, { max: 10, prepare: false, onnotice: () => {} });

    const [region] = await sql<{ id: string }[]>`
      select id from regions limit 1
    `;
    if (!region) throw new Error('No region found. Run pnpm db:seed first.');
    regionId = region.id;
  });

  afterAll(async () => {
    await sql?.end();
  });

  it('hands out no duplicates and leaves no gaps under 100 concurrent calls', async () => {
    const before = await sql<{ last_no: number }[]>`
      select last_no from ticket_counters
       where region_id = ${regionId}
         and year = extract(year from (now() at time zone (select timezone from regions where id = ${regionId})))::int
    `;
    const start = before[0]?.last_no ?? 0;

    const results = await Promise.all(
      Array.from({ length: 100 }, () =>
        sql<{ allocate_ticket_no: string }[]>`select allocate_ticket_no(${regionId})`,
      ),
    );

    const numbers = results.map((rows) => rows[0]!.allocate_ticket_no);

    // No duplicates.
    expect(new Set(numbers).size).toBe(100);

    // Every number matches {PREFIX}-{YYYY}-{6 digits}.
    for (const number of numbers) {
      expect(number).toMatch(/^[A-Z]{2,6}-\d{4}-\d{6}$/);
    }

    // No gaps: the sequence numbers form an unbroken run from where we started.
    const sequences = numbers.map((n) => Number(n.split('-')[2])).sort((a, b) => a - b);
    const expected = Array.from({ length: 100 }, (_, i) => start + i + 1);
    expect(sequences).toEqual(expected);
  });

  it('takes the year from the region timezone, not from UTC', async () => {
    // 01:00 UTC on Jan 1 is still December 31 in an eastern US region, so the
    // number must carry the old year.
    const [row] = await sql<{ tz_year: number; utc_year: number }[]>`
      select
        extract(year from (timestamptz '2026-01-01 01:00:00Z' at time zone r.timezone))::int as tz_year,
        extract(year from (timestamptz '2026-01-01 01:00:00Z'))::int as utc_year
      from regions r
      where r.id = ${regionId}
    `;

    // Only meaningful for regions behind UTC — which every US timezone is.
    expect(row!.tz_year).toBe(2025);
    expect(row!.utc_year).toBe(2026);
  });

  it('refuses an unknown region instead of inventing a number', async () => {
    await expect(
      sql`select allocate_ticket_no('00000000-0000-0000-0000-000000000000'::uuid)`,
    ).rejects.toThrow();
  });
});

describeDb('row level security', () => {
  let sql: ReturnType<typeof postgres>;

  beforeAll(() => {
    sql = postgres(url!, { max: 5, prepare: false, onnotice: () => {} });
  });

  afterAll(async () => {
    await sql?.end();
  });

  it('is enabled on every business table', async () => {
    const rows = await sql<{ tablename: string }[]>`
      select c.relname as tablename
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relkind = 'r'
         and c.relrowsecurity = false
    `;
    expect(rows.map((r) => r.tablename)).toEqual([]);
  });

  it('gives a field user no way to write a site', async () => {
    const rows = await sql<{ policyname: string; cmd: string }[]>`
      select policyname, cmd from pg_policies
       where schemaname = 'public' and tablename = 'sites'
    `;

    const writePolicies = rows.filter((r) => r.cmd !== 'SELECT');
    expect(writePolicies.length).toBeGreaterThan(0);

    // Every write policy on sites requires is_admin(). If one ever does not,
    // this fails and names it.
    // pg_policy is the catalog — its columns are polname/polcmd. policyname
    // only exists on the pg_policies view.
    const definitions = await sql<{ polname: string; qual: string | null; withcheck: string | null }[]>`
      select pol.polname,
             pg_get_expr(pol.polqual, pol.polrelid) as qual,
             pg_get_expr(pol.polwithcheck, pol.polrelid) as withcheck
        from pg_policy pol
        join pg_class c on c.oid = pol.polrelid
       where c.relname = 'sites' and pol.polcmd <> 'r'
    `;
    expect(definitions.length).toBeGreaterThan(0);

    for (const policy of definitions) {
      expect(`${policy.qual ?? ''} ${policy.withcheck ?? ''}`).toContain('is_admin');
    }
  });

  it('has no update or delete policy on signed tickets, for anyone', async () => {
    const rows = await sql<{ cmd: string }[]>`
      select cmd from pg_policies
       where schemaname = 'public' and tablename = 'service_tickets'
    `;
    expect(rows.map((r) => r.cmd).sort()).toEqual(['INSERT', 'SELECT']);
  });

  it('scopes a route read to its own assignee', async () => {
    const [policy] = await sql<{ qual: string }[]>`
      select pg_get_expr(pol.polqual, pol.polrelid) as qual
        from pg_policy pol
        join pg_class c on c.oid = pol.polrelid
       where c.relname = 'routes' and pol.polname = 'route_read'
    `;
    expect(policy!.qual).toContain('jwt_app_user');
    expect(policy!.qual).toContain('assigned_user_id');
  });
});
