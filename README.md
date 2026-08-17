# Waste Ops

Operations app for a liquid waste hauling company. Dispatchers plan the day on a
Mac; drivers run it from an iPad in the truck. Both surfaces work on a phone,
because the same person is often both.

The launch market is Maryland, USA. Nothing about Maryland is hardcoded — a
second state is a row in `regions`, not a code change.

## What it does

**Dispatch** (`/admin/*`)

- Day board: drag jobs between drivers, reorder within a route, inline notes,
  a collapsible map of the selected route
- Location map: click empty space to add a site with its address reverse
  geocoded, drag a pin to correct it, soft delete
- People: create accounts, change roles, deactivate, reset passwords

**Field** (`/field/*`)

- Today's route, then one screen per stop: how to get in, what the tank is,
  arrive, what came out of it
- Gate codes masked until tapped, and shown only for the driver's own stops
- Apple Maps hand-off for navigation
- Forms mirror to `localStorage`, so a reload or a failed submit loses nothing

Two languages, English and Turkish, switched with one button in the header.

## Stack

Next.js 15 App Router · TypeScript strict · Tailwind v4 · Drizzle ORM over
Supabase Postgres · Supabase Auth · Mapbox GL JS · Zod · @dnd-kit · Vitest ·
Playwright

Row Level Security is on for every table, hand-written in
`supabase/migrations/`. Roles reach RLS through a Supabase Custom Access Token
Hook, so no policy ever re-reads a role from a table.

## Getting it running

See **[SETUP.md](SETUP.md)** — eight steps, about half an hour, mostly opening
Supabase and Mapbox accounts.

```bash
pnpm install
cp .env.example .env.local     # then fill it in
pnpm db:setup                  # tables, then RLS and functions, then seed
pnpm dev
```

`pnpm db:setup` is safe to re-run. The seed is idempotent.

> One step cannot be scripted: the JWT hook has to be switched on by hand in the
> Supabase dashboard. SETUP.md step 6 says where. Skip it and every RLS policy
> sees a null role.

## Commands

```bash
pnpm dev · build · lint · typecheck
pnpm test          # 54 unit tests; database tests skip if DATABASE_URL is unreachable
pnpm test:e2e      # 15 Playwright specs across desktop, iPad and phone
pnpm db:push · db:sql · db:seed · db:setup
```

## Documentation

- [SETUP.md](SETUP.md) — account setup and first run
- [CLAUDE.md](CLAUDE.md) — the rules this codebase holds itself to
- [docs/00-yol-haritasi.md](docs/00-yol-haritasi.md) — status, architecture
  decisions and why they were made *(Turkish)*
- [docs/03-kontrol-listesi.md](docs/03-kontrol-listesi.md) — manual checklist
  for a real device *(Turkish)*

## Not built yet

The service ticket, the signature pad and PDF generation. The
`service_tickets` table, `allocate_ticket_no()` and their policies exist and are
tested — that phase adds screens, not foundations.

Before starting it, get the paper form the company issues today. Maryland may
require MDE manifest fields on it; `regions.compliance_profile` is where those
belong.
