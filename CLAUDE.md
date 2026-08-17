# Waste Ops

Liquid waste hauling operations app. A company pumps waste tanks (grease traps,
septic tanks, lift stations) at commercial and municipal facilities — hospitals,
city halls, schools. Admins plan the day on a Mac; field crews execute it on an
iPad in a truck and issue a signed service ticket at each stop.

Launch market is Maryland, USA. Nothing about Maryland may be hardcoded — other
US states must work through configuration only.

## Stack

Next.js 15 App Router · TypeScript strict · Tailwind v4 (CSS-first `@theme`) ·
Drizzle ORM over Supabase Postgres · Supabase Auth · Mapbox GL JS via
react-map-gl · Zod · @dnd-kit · lucide-react · Vitest · Playwright

UI primitives are hand-written in `src/components/ui/` against this project's
own design tokens. shadcn/ui is not installed — its defaults would overwrite
the palette and type scale defined in `globals.css`.

Not yet built: the service ticket, the signature pad and PDF generation. The
`service_tickets` table, `allocate_ticket_no()` and their RLS policies exist and
are tested, so that phase adds screens rather than foundations. `pdf-lib` gets
installed then, not now.

## Non-negotiable rules

### Money
Stored as INTEGER cents in columns suffixed `_cents`. Never float, never
`number` for dollars. All arithmetic goes through `src/lib/money.ts`. Convert
between cents and dollars only at the UI edge.

### Time
All timestamps are `timestamptz` stored in UTC. Rendered using the region's
IANA timezone from `regions.timezone`. Never use the browser's timezone for
business logic — a truck can cross a timezone line, an admin can travel.
`service_date` is a plain `date` and means "the operational day in the region's
timezone".

### Geography
Never write `'MD'`, `'Maryland'`, or `'America/New_York'` anywhere except the
seed script. Anything state-specific — permit formats, required ticket fields,
manifest rules — belongs in `regions.compliance_profile` JSONB.

### Multi-tenancy
Every business table carries `organization_id`. One organization is seeded and
there is no UI to manage organizations, but the column and its RLS policy stay.

### Deletes
Soft delete via `deleted_at` on `customers`, `sites`, `assets`. No hard deletes.
Every query filters `deleted_at IS NULL` unless explicitly showing archives.

### Tickets
- Ticket numbers come only from the Postgres function `allocate_ticket_no()`,
  which serialises on a row in `ticket_counters` so the series has no gaps and
  no duplicates. Never generate one in application code, never from a `count(*)`,
  never from a client.
- A signed ticket is immutable: written once, never regenerated, no edit path.
  A correction creates a **new** ticket with `supersedes_ticket_id` set.
- `customer_snapshot` JSONB is captured at signing time. Rendering a historical
  ticket reads the snapshot and never joins to `customers`.

### Security
- RLS is on for every table. Policies are hand-written SQL in
  `supabase/migrations/` — Drizzle Kit does not generate them.
- Role lives in the JWT via the Supabase Custom Access Token Hook. RLS reads
  `auth.jwt() -> 'app_metadata' -> 'role'`. Never trust a role sent by the
  client, never re-read the role from a table inside a policy.
- `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` are read only through
  `src/lib/env.server.ts`, which imports `server-only`. Browser-safe variables
  live in `src/lib/env.ts`. If the service key appears in a file with
  `'use client'` at the top, or in anything prefixed `NEXT_PUBLIC_`, that is a
  bug — `tests/unit/guardrails.test.ts` fails on it.
- Field users are read-only on sites, customers and assets. Enforce this on the
  server, not just by hiding UI.
- Never log gate codes, signature images, or customer contact details.

## Language

English and Turkish, chosen with the toggle in the header. The locale is a
cookie, not a route — there is no `/en` or `/tr` tree, and a bookmarked day
board opens on the same day in either language.

- **Never write a user-visible string in a component.** Add a key to
  `src/lib/i18n/en.ts` and its translation to `tr.ts`. TypeScript fails the
  build on a missing translation; `src/lib/i18n/i18n.test.ts` fails on a
  dropped `{placeholder}` or a string left in English.
- **Server code returns keys, not sentences.** The query layer throws
  `UserFacingError('errors.stopNotYours')`, route handlers pass the key and its
  vars through `fail()`, and the component that shows the message translates it.
  A database function has no business knowing what language anyone reads.
- **Server components:** `const { t, locale } = await getT()`.
  **Client components:** `const t = useT()`.
- **Language never moves the operational day.** Timezone decides which moment;
  locale decides how it is spelled. `formatServiceDateLong(date, tz, locale)` —
  three separate arguments, and the first two do not depend on the third.
- **Data is not translated.** Customer names, site names, addresses, vehicle
  labels and `service_types.name` are records someone typed, in whatever
  language they typed them. Only the interface changes.
- The asset codes `GT`/`ST`/`LS` are never translated — they are stencilled on
  the tank lid.
- Turkish takes no plural suffix after a number, so `{ one, other }` entries in
  `tr.ts` are deliberately identical.
- e2e specs locate by id or role, never by a translated label.

## Design system — "Dispatch"

Defined once in `src/app/globals.css` as Tailwind v4 `@theme` tokens. Never
write a hex value in a component; add a token.

- **Amber (`hivis`) is the act-now colour** and is spent once per screen. It
  carries black text — the hazard pairing a driver reads without thinking, and
  the one hue that survives glare on a windshield-lit iPad. Steel (`steel`) is
  structure: command bars, strip tabs, secondary actions.
- **Colour never carries meaning alone.** Asset badges always show `GT`/`ST`/`LS`;
  status pills always show their word. The three asset colours are separated on
  the blue–yellow axis so red–green colour blindness does not collapse them.
- **Two type scales.** `--text-*` for the dispatcher (13px body), `--text-f-*`
  for the field (17px floor, nothing below it). Archivo for prose, IBM Plex Mono
  via `.data` for anything an instrument reports — gallons, coordinates, ticket
  numbers, sequence, clock. Numbers are always tabular.
- **The signature element is `.strip`** — a numbered tab, the payload, then
  state. It is the same shape on the dispatcher's board and on the driver's
  route, at two sizes, which is what makes the two halves read as one product.
  `.gauge` is the second: gallons entered against the tank's real capacity.
- **`.hazard`** (the diagonal stripe) appears on destructive confirmations and
  on the login boundary. Nowhere else — it is the only decorative flourish and
  it stops working if it spreads.

## Code conventions

- Server Components by default. `'use client'` only where interactivity
  genuinely requires it — map, drag and drop, signature canvas, forms.
- Data access lives in `src/db/queries/`, one file per aggregate. Components
  never build queries inline.
- Every route handler validates input with Zod before touching the database.
  Schemas live next to the handler or in `src/lib/validators/`.
- Every protected page and route handler calls `requireRole()` from
  `src/lib/auth.ts` before doing anything else.
- Status fields are Postgres enums mirrored as TypeScript unions. Never a
  boolean, never a free-text string.
- No `any`. No `@ts-ignore` without a comment explaining why.
- Every admin mutation writes an `audit_log` row in the same transaction.

## Platform targets

The same person is often dispatcher and driver: they plan the day at a desk and
then check it from a phone standing next to the truck. Both surfaces work at
every width from 390px up.

- **Admin** (`/admin/*`): desktop Safari/Chrome on a Mac at full density. On a
  phone the tabs move to a bottom bar, the board's columns stack vertically, the
  people table becomes a card list, and map panels become bottom sheets.
- **Field** (`/field/*`): iPad Safari, portrait first (1024×1366), sensible in
  landscape, and usable on a phone. Minimum 44pt touch targets. High contrast —
  these screens are read in direct sunlight through a windshield.

### Touch floors

`globals.css` ends with a block that sits **outside `@layer`** and therefore
above every utility class. It is the only part of the stylesheet that uses
`!important`, and deliberately: a `h-8` on some button must not be able to
shrink a control below what a thumb can hit. Two rules to know:

- The admin floor is keyed on `@media (pointer: coarse)`, not on width. A 13px
  row with a 28px button is fine with a trackpad at any window size and wrong
  with a thumb at any window size.
- Those selectors carry `:not(.hidden)`. Without it the unlayered
  `display: inline-flex` beats Tailwind's own `hidden` and drags every
  deliberately hidden element back onto the screen.

Safari ignores `min-height` on a native `<select>`, so `select` has its
appearance stripped and its chevron drawn as a background image. Removing that
reset silently breaks the 44pt floor on every iPhone.

Dragging is a desktop interaction. A phone reassigns a stop with the picker on
the card, and the drag handle is not rendered below `md`. Anything that reveals
on hover carries `.reveal-on-hover`, which stays visible under
`@media (hover: none)`.

## The app is always online

Do not build offline support, a service worker, a sync queue, or IndexedDB
caching. The one exception: field forms mirror their in-progress input to
`localStorage` so a reload or a failed submit never loses typed data. That is
draft persistence, not offline mode.

## Commands

```bash
pnpm dev              # dev server
pnpm build            # production build
pnpm lint             # eslint
pnpm typecheck        # tsc --noEmit
pnpm test             # vitest — database tests skip when DATABASE_URL is unreachable
pnpm test:e2e         # playwright — needs the seeded accounts

pnpm db:push          # Drizzle: tables, columns, enums, indexes
pnpm db:sql           # hand-written SQL: RLS, functions, the JWT hook
pnpm db:seed          # idempotent seed, creates the Supabase auth users too
pnpm db:setup         # all three, in order
```

`pnpm lint`, `pnpm typecheck` and `pnpm test` must pass before any commit.

Schema changes go `pnpm db:push` then `pnpm db:sql` — pushing tables can drop a
policy, so the SQL is always re-applied after.

## Directory layout

```text
src/
  app/
    (auth)/login/       # server action sign-in, iPad-sized
    admin/              # desktop, admin role only — has its own CLAUDE.md
    field/              # iPad, both roles — has its own CLAUDE.md
    api/                # route handlers: sites, stops, jobs, users, geocode
    globals.css         # the design system: tokens, .strip, .gauge, .hazard
  components/
    ui/                 # hand-written primitives against our own tokens
    map/                # one Mapbox component, mode driven by role
    admin/
    field/
  db/                   # has its own CLAUDE.md
    schema/             # Drizzle tables and enums
    queries/            # one file per aggregate; components never query
    seed.ts, seed-data.ts
    apply-sql.ts        # runs supabase/migrations/*.sql in order
  lib/
    i18n/               # en.ts, tr.ts, the toggle's action, getT / useT
    auth.ts             # requireRole / requirePageRole
    money.ts            # cents arithmetic, the only place money is computed
    time.ts             # region-timezone formatting
    navigation.ts       # Apple Maps hand-off
    api.ts              # route handler plumbing
    errors.ts           # UserFacingError — carries a key, not a sentence
    env.ts              # public env      env.server.ts  # server-only env
    supabase/           # server and browser clients
    validators/
  middleware.ts         # session refresh and coarse routing
supabase/migrations/    # 001_functions.sql, 002_rls.sql — hand-written
tests/
  unit/guardrails.test.ts       # reads the source to enforce CLAUDE.md
  unit/ticket-numbering.test.ts # concurrency and RLS, against a real database
  e2e/                          # Playwright: role boundaries, 44pt targets
docs/                   # setup, roadmap, checklist
```
