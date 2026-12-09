# Onboarding hints and help tour

**Date:** 2026-12-09
**Status:** Approved and implemented (entur/shamash#696). Later changes are
noted where they apply.

## Why

New users don't discover three things:

1. **Run.** Without it they never see a result. GraphiQL 6 moved it from the
   query editor to the top bar, so returning users miss it too.
2. **Map.** The sidebar panel that draws trips, service journeys, flexible areas and vehicles from the
   last response.
3. **Search for ID.** The sidebar panel that finds stop place, quay and other
   IDs to paste into queries.

**Success:** a first-time visitor runs a query, sees a result, and learns
that Map and Search for ID exist, without anyone telling them.

## Goals

- Point at Run until the person has used it once.
- After their first result, point at Map.
- A "?" button in the top bar replays a short tour of where things are, any
  time.
- Remember what someone has already seen. A hint retires when acted on,
  dismissed, or after it has shown on 3 visits.

## Non-goals

- Explaining GraphQL or the Entur APIs themselves. The Examples and the docs
  explorer cover that.
- A tour of GraphiQL's built-ins (history, docs, settings, shortcuts).
- Tracking or analytics on hint use.

## Anti-goals (failure even if it works)

- Anything that blocks the page. Many visitors arrive through a shared
  `?example=` or `?query=` link and want to see that query straight away.
  Hints never cover the editors with an overlay, and never take keyboard
  focus.
- Hints that keep coming back after someone has dismissed or acted on them.
- A tour that breaks silently after a GraphiQL upgrade renames its buttons.

## Approaches considered

1. **Own callout component (chosen).** One small callout, positioned with
   Floating UI (`@floating-ui/react-dom`, already installed through GraphiQL,
   to be added to `package.json`) and styled with GraphiQL's CSS variables.
   It serves both the hints and each tour step. No new library, one look,
   full control over when things appear. Cost: we write the step-through and
   dismiss logic ourselves.
2. **Tour library (driver.js).** Spotlight, steps and keyboard handling come
   for free, but the hints still need a custom callout, which means two
   popup styles. Its own look would also need restyling for both themes.
3. **Help panel instead of a tour.** A sidebar panel that describes each
   feature. Simplest, but "?" no longer points at anything, which weakens
   "show me where Run is".

Option 1 was chosen: the hints need a custom callout anyway, so reusing it
for the tour gives one consistent look with no new dependency.

## Design

### Finding the targets

Callouts attach to existing GraphiQL elements, found by their accessible
names:

| Target        | Selector                                                                   |
| ------------- | -------------------------------------------------------------------------- |
| Run           | `button[aria-label="Run operation"]` (or `"Stop operation"` while running) |
| Map           | `.graphiql-activity-rail [aria-label$=" Map"]`                             |
| Search for ID | `.graphiql-activity-rail [aria-label$=" Search for ID"]`                   |
| Examples      | `.graphiql-activity-rail [aria-label$=" Examples"]`                        |
| Service / env | our own `EnturBrand` elements (a `data-tour` attribute)                    |

The rail labels are `Show <title>` / `Hide <title>`, built from our plugin
titles in `src/components/App/plugins/index.ts`. Selectors live in one
module, next to the titles they depend on.

If a target is not in the page (renamed by an upgrade, or hidden on a narrow
screen), its hint does not show and its tour step is skipped. A test renders
the real `<GraphiQL>` with our plugins and fails if any selector matches
nothing, so an upgrade that renames a button fails CI. Tests run in jsdom as today. If
the full `<GraphiQL>` will not mount there, the guard renders the pieces
that produce the targets (`GraphiQLProvider` with our plugins, the activity
rail and `ExecuteButton` from `@graphiql/react`). No browser test runner is
added.

### Callout component

- A small card with an arrow, a short text, and a close button (×). Tour
  steps also have "Back", "Next" / "Done", and a "2 of 6" counter.
- Fixed placement per target: below Run, to the right of rail icons. It may
  overlap the top edge of the editor or an open side panel; that is fine
  because it is small, non-modal and closable.
- Positioned against its target with Floating UI (`flip`, `shift`, `offset`,
  `arrow`), and repositioned on scroll and resize (`autoUpdate`).
- Rendered in a portal, styled with GraphiQL's CSS variables, so it follows
  the light and dark themes.
- Hints: `role="status"`, non-modal, they don't move focus. The close
  button is reachable by Tab.
- Tour: `role="dialog"` with a label. Focus moves to the callout when the tour
  starts and returns to "?" when it ends. Escape ends the tour, including from
  the editor; only while the editor's suggestions, find box or parameter hints
  are open does Escape close those instead. No dimming
  overlay; the target gets a highlight ring instead.

### Hints

Only one hint shows at a time.

**When a hint retires.** Each hint retires for good when the person acts on
it, clicks ×, or once it has shown on 3 visits without either. A "visit" is
a browser session (tab) in which the hint actually appeared: opening an
example or switching service reloads the page, so counting page loads would
use up the 3 chances in a minute. The visit count is stored per hint; a
`sessionStorage` marker stops one session counting twice.

**Run hint.** Shows once the editor has loaded, if the person has never run a
query in this browser. Points at Run:
"Run the query here to see the result. Shortcut: ⌘ + Enter." (Ctrl + Enter
off a Mac: the shortcut shown follows the platform.)
It retires when a result arrives (any non-introspection response,
via the existing `ResultListener`) or when × is clicked, or after 3 visits.

Any response counts as "ran a query", errors included: the person found Run,
which is what the hint is for. If a failure never reaches
`transport.onResponse` (for example a network error), clicking Run itself
also counts.

**Map hint.** Shows after a result arrives that has something to draw, if the
Map panel has never been opened and the Map hint has never been dismissed.
"Something to draw" reuses the map's own check: `getMapData` and
`hasFeatures` in `src/components/MapView/index.tsx`, moved to a small shared
module so the hint does not load MapLibre. Points at the Map icon:
"See this result on a map." (It only shows when the map has something to
draw. The map does not draw stop places or quays.)
It retires when the Map panel opens, × is clicked, or after 3 visits.

Search for ID has no natural moment for a hint. The tour covers it.

### "?" button and tour

A "? Tour" button (`aria-label="Show tour"`) at the far right of the top bar,
after Run, followed by Settings, which replaces GraphiQL's gear at the foot of
the plugin rail. GraphiQL's top bar has no slot there, so `EnturBrand` portals
both buttons into it. (Changed after first use: "?" first sat at the right end
of the `EnturBrand` slot.) Clicking it closes any hint and starts the tour.

Tour steps, in order:

0. **Query editor** (added later, replacing GraphiQL's welcome comment that
   every example used to open with). "Write GraphQL queries here. Suggestions
   appear as you type (Ctrl + Space shows them any time), and errors are
   underlined. Results show on the right."
1. **Service and environment.** "Pick which Entur API to query, and whether
   to use dev, staging or production."
2. **Run.** "Run the query to see the result. Shortcut: ⌘ + Enter." (Ctrl
   off a Mac.)
3. **Examples.** "Ready-made queries for this API. Opening one replaces the
   current query."
4. **Map.** "Draws trips, service journeys, flexible areas and vehicles from the
   last result."
5. **Search for ID.** "Find the ID of a stop place, quay or other place to
   use in your query."

The tour does not start by itself. Finishing or closing the tour retires the
Run hint. It leaves the Map hint, which comes when a result can be drawn: a
moment the tour can't show. (Changed after first use: the tour used to retire
both hints.)

### What is remembered

One `localStorage` key, `shamash:onboarding`, holding per hint whether it is
retired and on how many visits it has shown, for example
`{ "run": { "retired": false, "visits": 2 }, "map": { "retired": true } }`.
A `sessionStorage` marker per hint records that it has been counted in this
session. Reads and
writes are wrapped in try/catch, the same way `src/utils/migrateLegacyTheme.ts`
does it. If storage is blocked, the state lives in memory for the visit, and
hints may show again next visit. Nothing else is stored.

Because nothing is stored today, everyone, existing users included, sees the
Run hint (on up to 3 visits) after this ships. That is intended: it covers the moved button.

## Calls made in this design (not discussed)

- Hint and tour wording above.
- The tour includes service/environment and Examples, not just the three
  features that prompted this.
- No dimming overlay in the tour.
- No hint for Search for ID; the tour covers it.
- The "?" sits at the right end of the brand area, by the environment pill.
  GraphiQL's top bar does not collapse on narrow screens, so it stays
  reachable there.
- A "visit" is a browser session in which the hint showed, not a page load.
- Any response, errors included, counts as having run a query.
- The Map hint waits for a result the map can actually draw.
- Callouts may overlap the editor edge; placement is fixed per target.
- The selector guard runs in jsdom; no browser test runner is added.

## Left to the builder

- Exact styling (spacing, highlight ring, arrow size) within GraphiQL's
  variables.
- File layout under `src/components/App/` (suggested: `onboarding/`).
- How to watch for the Map panel opening (GraphiQL's plugin store via
  `useGraphiQL`, or the rail button's `aria-label` changing to `Hide Map`).
