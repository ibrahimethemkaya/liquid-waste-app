# Admin screens — a Mac at a desk, a phone in the yard

A dispatcher sits at a desk with a large screen and a trackpad, planning the day
and maintaining the location database. The same person then checks that day from
a phone next to the truck, which is why these screens are no longer desktop
only.

## Constraints

- Density is designed for ≥1280px and is a feature here, not a flaw — the
  opposite of the field screens.
- It still has to work on a phone: the same person plans the day at a desk and
  checks it from the yard. Below `md` the tabs move to a bottom bar, the board
  stacks, the table becomes cards, map panels become bottom sheets, and the
  touch floor in globals.css takes over.
- Drag and drop is the desktop path. The phone path is the driver picker on
  each card — never the only way to do something.
- Keyboard matters: forms submit on Enter, dialogs close on Escape, the day
  board's date picker responds to arrow keys.

## Every mutation is audited

Create, update, move, soft-delete, role change, user activation, amount entry —
each writes an `audit_log` row in the same transaction as the change itself.
`before` and `after` are JSONB snapshots of the changed fields only, never the
whole row, and never containing gate codes or signature data.

## Access control

Every page under this route calls `requireRole('admin')` server-side. A
`field_user` reaching any `/admin/*` URL is redirected to `/field`, not shown a
403 — they should never learn these screens exist.

## Day board specifics

- Typical volume is a handful of users with 1 to 10 stops each. Do not add
  pagination, virtualisation, or search over these lists. Render everything.
- Drag and drop via `@dnd-kit`. Sequence numbers are persisted as dense
  integers starting at 1 and rewritten on every reorder — do not use fractional
  ordering keys.
- Optimistic updates are held in the board's own state, with the server layout
  as the snapshot to roll back to, and a visible error message on failure. A
  dropped card that silently snaps back with no explanation is a bug.
- The client sends the whole board layout, not a single move. That way the
  database can never end up in a state the screen is not showing.
