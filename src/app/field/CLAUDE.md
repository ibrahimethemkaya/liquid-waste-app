# Field screens — iPad in a truck

Everything under this route is used by a driver standing next to a tank, on an
iPad, often in sunlight, often with gloves on, sometimes in the rain.

## Hard constraints

- **44pt minimum** for anything tappable. Not 40. Buttons that end a step
  ("Arrive", "Finalize") are much larger — full width, 64pt tall.
- Primary text 17px minimum, never lighter than the body colour at 87% opacity.
- Contrast ratio 7:1 for primary text, 4.5:1 for secondary. Assume glare.
- One primary action per screen. The driver should never have to decide which
  button is the one.
- No hover-only affordances. There is no cursor.
- No horizontal scroll, ever.

## Read-only by role

Field users cannot create, move, edit or delete sites, customers or assets.
Do not render those controls at all — do not render-then-disable. The server
rejects them too, but the UI must not imply they exist.

An admin viewing `/field` sees exactly what a field user sees.

## Draft persistence

Any form with typed input (service report, ticket form) mirrors its state to
`localStorage` under a key including the work order id, on every change. On
mount, if a draft exists, restore it. On successful submit, clear it. This is
the only client-side persistence in the app — it is not offline support.

## Native integrations

- **Navigate**: `maps://?daddr={lat},{lng}&dirflg=d`, with
  `https://maps.apple.com/?daddr={lat},{lng}` as the fallback when the custom
  scheme does not resolve. Never build turn-by-turn navigation.
- **Call**: `tel:` links on every contact phone number.
- **Signature**: Pointer Events only, never Touch Events — Apple Pencil
  pressure and palm rejection depend on it. Canvas sets `touch-action: none`
  and scales by `devicePixelRatio`.

## Gate codes

Masked by default, revealed on tap, re-masked on navigation away. Never logged,
never in an error message, never in a URL.
