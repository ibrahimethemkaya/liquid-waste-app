# Database layer

## Split of responsibility

| Lives in Drizzle (`src/db/schema/`) | Lives in hand-written SQL (`supabase/migrations/`) |
|---|---|
| Tables, columns, enums, indexes, FKs | `ENABLE ROW LEVEL SECURITY` |
| Relations | `CREATE POLICY` |
| | `CREATE SEQUENCE` per region |
| | `allocate_ticket_no()` |
| | Custom Access Token Hook function |

Drizzle Kit does not generate RLS policies or functions. Never assume a
generated migration covers them; write and review that SQL by hand.

## Query rules

- One file per aggregate in `src/db/queries/` — `sites.ts`, `routes.ts`,
  `tickets.ts`. Components and route handlers import from here and never build
  a query inline.
- Every read of `customers`, `sites`, `assets` filters `deleted_at IS NULL`
  unless the function name says otherwise (`listArchivedSites`).
- Queries run through the request-scoped Supabase client so RLS applies. The
  service-role client is used only in: user creation, ticket number allocation,
  PDF storage writes, and the seed script. Each of those call sites carries a
  comment saying why.

## Ticket numbering

`allocate_ticket_no(region_id)` returns `{invoice_prefix}-{YYYY}-{000000}`,
e.g. `MD-2026-000147`. It reads from a per-region Postgres sequence inside the
function so concurrent callers cannot collide, and it is the only source of a
ticket number anywhere in the system.

The year segment comes from the current date **in the region's timezone**, not
UTC — a ticket signed at 8pm on December 31 in Maryland must not get next
year's number.

## Money columns

Integer cents, column name ends in `_cents`. `numeric` is used only for
`gallons_pumped`, which is a physical measurement, not money.

## Seed

`src/db/seed.ts` is idempotent: running it twice produces the same database.
Upsert on natural keys (`account_no`, `email`, region `state_code`). It is the
only file in the repository allowed to contain the strings `MD`, `Maryland` or
`America/New_York`.
