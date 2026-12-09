# Onboarding Hints and Help Tour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Historical.** This is the plan as first executed. Behaviour changed
> afterwards: the tour has six steps (the editor first), finishing or closing
> it retires only the Run hint, and Tour and Settings sit at the far right of
> the top bar. Where this plan and the spec disagree, the spec
> (`docs/superpowers/specs/2026-12-09-onboarding-hints-design.md`) and the
> code are right.

**Goal:** Point new users at Run and Map with small callouts that retire on
their own, and add a "?" button that replays a five-step tour.

**Architecture:** One `Callout` component, anchored to existing GraphiQL
elements with Floating UI, serves both the hints and the tour steps. A small
storage module remembers per hint whether it is retired and how many visits it
has shown on. `Hints` and `Tour` render as children of `<GraphiQL>` so they can
read GraphiQL's store and portal into its container, which carries the theme
variables.

**Tech Stack:** React 19, TypeScript, GraphiQL 6 / `@graphiql/react` 1.1,
`@floating-ui/react-dom` 2.1.6, Vitest + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-09-onboarding-hints-design.md`

## Global Constraints

- Hints never take keyboard focus and never cover the page with an overlay.
- One `localStorage` key, `shamash:onboarding`. Session markers in
  `sessionStorage` under `shamash:onboarding:<hintId>`. Nothing else stored.
- All storage access in try/catch, falling back to memory (pattern:
  `src/utils/migrateLegacyTheme.ts`).
- A hint retires when acted on, closed with ×, or after showing on 3 visits
  (`MAX_VISITS = 3`). A visit is a browser session in which the hint appeared.
- Only one hint at a time. Opening the tour hides any hint; finishing or
  closing the tour retires both hints.
- Missing target → no hint, tour step skipped. Never position against nothing.
- Callouts use GraphiQL's CSS variables (`oklch(var(--…))`), as
  `EnturBrand.module.css` does.
- Add `@floating-ui/react-dom` `2.1.6` to `dependencies` (already installed
  transitively). No other new dependency.
- Copy is fixed by the spec:
  - Run hint: `Run the query here to see the result. Shortcut: Ctrl/⌘ + Enter.`
  - Map hint: `See this result on a map.`
  - Tour 1 (service): `Pick which Entur API to query, and whether to use dev, staging or production.`
  - Tour 2 (run): `Run the query to see the result. Shortcut: Ctrl/⌘ + Enter.`
  - Tour 3 (examples): `Ready-made queries for this API. Opening one replaces the current query.`
  - Tour 4 (map): `Draws trips, service journeys, flexible areas and vehicles from the last result.`
  - Tour 5 (findId): `Find the ID of a stop place, quay or other place to use in your query.`
  - Show `⌘` on macOS and `Ctrl` elsewhere (`isMacOs` from `@graphiql/react`),
    rather than the literal `Ctrl/⌘`.
- Commits have no Claude attribution.

## Review Focus

1. **Storage blocked** (`localStorage` getter throws): hints still show and
   retire for the visit; nothing crashes. → Task 2 test.
2. **Corrupt or foreign value under `shamash:onboarding`** (bad JSON, wrong
   shape): treated as empty state. → Task 2 test.
3. **Response with no data** (error-only body, array of incremental payloads,
   `null` data): `hasMapData` is false and doesn't throw, so no Map hint.
   → Task 1 test.
4. **Example links reload the page in the same session**: a hint shown on
   several reloads counts as one visit. → Task 2 test.
5. **Tour opened while a hint is showing**: the hint disappears, and after the
   tour neither hint comes back. → Task 5 test.

---

### Task 1: Shared map-data check

Move the map's data extraction out of `MapView` so the Map hint can ask
"is there something to draw?" without loading MapLibre.

**Files:**

- Create: `src/components/MapView/mapData.ts`
- Modify: `src/components/MapView/index.tsx` (remove `getLegLines`,
  `getFlexibleAreas`, `getServiceJourneyLines`, `getVehiclePositions`,
  `getMapData`, `hasFeatures`; import them instead)
- Test: `src/components/MapView/mapData.test.ts`

**Interfaces:**

- Produces: `getMapData(responseData: unknown)`, `hasFeatures(mapData): boolean`
  (moved unchanged), and `hasMapData(response: unknown): boolean` =
  `hasFeatures(getMapData(response))`, never throwing.

- [ ] **Step 1: Write the failing tests** in `mapData.test.ts`:
  - `hasMapData` is true for a trip response with a leg that has
    `pointsOnLink.points` (build one from an existing example in
    `src/queries/journey-planner-v3`, or a minimal leg using an encoded
    polyline such as `'_p~iF~ps|U_ulLnnqC'`).
  - true for `{ data: { vehicles: [{ lat: 59.9, lon: 10.7 }] } }`.
  - false for `undefined`, `{ errors: [{ message: 'x' }] }`, `{ data: null }`,
    `{ data: { lines: [{ id: 'RUT:Line:1' }] } }`, and `[{ data: {} }]`.
- [ ] **Step 2: Run** `npx vitest run src/components/MapView/mapData.test.ts`.
      Expected: FAIL, module not found.
- [ ] **Step 3: Move the functions** into `mapData.ts` and add `hasMapData`.
      Wrap `hasMapData` in try/catch returning false; the extractors were written
      for well-formed responses only.
- [ ] **Step 4: Run** the new test plus the existing suite
      (`npx vitest run`). Expected: all PASS.
- [ ] **Step 5: Commit** `refactor: move map data extraction out of MapView`.

---

### Task 2: Onboarding storage

**Files:**

- Create: `src/components/App/onboarding/onboardingStore.ts`
- Test: `src/components/App/onboarding/onboardingStore.test.ts`

**Interfaces:**

- Produces:

  ```ts
  export type HintId = 'run' | 'map';
  export const MAX_VISITS = 3;
  export interface OnboardingStore {
    /** Not retired, and either under MAX_VISITS or already counted this session. */
    canShow(id: HintId): boolean;
    /** Counts this session as a visit for the hint, once per session. */
    recordShown(id: HintId): void;
    retire(id: HintId): void;
  }
  export function createOnboardingStore(
    local?: Storage,
    session?: Storage
  ): OnboardingStore;
  ```

  Stored shape: `{ run?: { retired?: boolean; visits?: number }, map?: {…} }`.
  The defaults (`window.localStorage` / `window.sessionStorage`) are read
  inside try/catch; a throw means an in-memory store for that side.

- [ ] **Step 1: Write the failing tests** (use `createInMemoryStorage()` from
      `src/utils/inMemoryStorage.ts` for both storages):
  - fresh store: `canShow('run')` and `canShow('map')` are true.
  - `retire('run')` → `canShow('run')` false, `canShow('map')` still true, and
    a new store over the same storages agrees.
  - `recordShown('run')` three times in one session → visits stored as 1.
  - visits across sessions: for 3 sessions (fresh `session` storage, same
    `local`) call `recordShown('run')`; in each, `canShow` is true. In a 4th
    fresh session `canShow('run')` is false.
  - within the 3rd session, after `recordShown`, `canShow` stays true (the
    hint keeps showing for the rest of that session).
  - local storage holding `'not json'`, `'[]'`, or `'{"run":"x"}'` under
    `shamash:onboarding` → behaves as fresh.
  - a `local` whose `getItem`/`setItem` throw → no throw; `retire` still holds
    for the life of the store.
- [ ] **Step 2: Run** `npx vitest run src/components/App/onboarding`.
      Expected: FAIL.
- [ ] **Step 3: Implement** `createOnboardingStore` in `onboardingStore.ts`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat: remember which onboarding hints were seen`.

---

### Task 3: Targets and the selector guard

**Files:**

- Create: `src/components/App/onboarding/targets.ts`
- Modify: `src/components/App/EnturBrand.tsx` (add `data-tour="service"` to
  the service `DropdownMenu.Button`)
- Test: `src/components/App/onboarding/targets.test.tsx`

**Interfaces:**

- Consumes: `EXAMPLES_PLUGIN`, `MAP_PLUGIN`, `FIND_ID_PLUGIN` titles from
  `src/components/App/plugins/index.ts`.
- Produces:

  ```ts
  export type TargetId = 'service' | 'run' | 'examples' | 'map' | 'findId';
  export const TARGET_SELECTORS: Record<TargetId, string>;
  export function findTarget(
    id: TargetId,
    root?: ParentNode
  ): HTMLElement | null;
  ```

  Selectors: `service` → `[data-tour="service"]`; `run` →
  `button[aria-label="Run operation"], button[aria-label="Stop operation"]`;
  rail targets → `.graphiql-activity-rail [aria-label="Show <title>"],
.graphiql-activity-rail [aria-label="Hide <title>"]`, with `<title>` taken
  from the plugin objects, not typed again.

- [ ] **Step 1: Write the failing guard test.** First try rendering the real
      `<GraphiQL>` from `graphiql` with the app's plugin list (export `PLUGINS`
      from `App.tsx` or move it to `plugins/index.ts`), a stub transport, and the
      `brand` set to `<EnturBrand …/>`. If GraphiQL will not mount in jsdom
      (Monaco/workers), render `GraphiQLProvider` with the same plugins plus
      `ActivityRail`, `ExecuteButton` and `EnturBrand` from the real packages.
      Assert: for every `TargetId`, `findTarget(id)` is not null. Add a unit test
      that `findTarget('map')` still finds the button after its label flips to
      `Hide Map` (click it).
- [ ] **Step 2: Run** `npx vitest run src/components/App/onboarding/targets.test.tsx`.
      Expected: FAIL.
- [ ] **Step 3: Implement** `targets.ts` and the `data-tour` attribute.
- [ ] **Step 4: Run** the test and `src/components/App/EnturBrand.test.tsx`.
      Expected: PASS.
- [ ] **Step 5: Commit** `feat: find the elements the onboarding points at`.

---

### Task 4: Callout component

**Files:**

- Modify: `package.json` (add `"@floating-ui/react-dom": "2.1.6"`)
- Create: `src/components/App/onboarding/Callout.tsx`,
  `src/components/App/onboarding/Callout.module.css`
- Test: `src/components/App/onboarding/Callout.test.tsx`

**Interfaces:**

- Produces:
  ```ts
  interface CalloutProps {
    target: HTMLElement;
    placement: 'bottom' | 'right';
    variant: 'hint' | 'tour';
    /** Accessible name for the tour dialog; unused for hints. */
    label?: string;
    onClose: () => void;
    children: React.ReactNode; // body text
    footer?: React.ReactNode; // tour navigation
  }
  export const Callout: React.FC<CalloutProps>;
  ```
- Positioning: `useFloating` with `placement`, `whileElementsMounted:
autoUpdate`, middleware `offset(8)`, `flip()`, `shift({ padding: 8 })`,
  `arrow({ element })`.
- Portal into `usePortalContainer()` from `@graphiql/react`, falling back to
  `document.body`, so GraphiQL's theme variables apply.
- `hint`: `role="status"`, no focus change. `tour`: `role="dialog"`,
  `aria-label={label}`, focuses itself on mount, Escape calls `onClose`, and
  adds a `data-tour-active` attribute to `target` while mounted (the CSS
  highlight ring hangs off it; remove it on unmount).
- Close button: `aria-label="Close"`, text `×`.
- If `target` is no longer connected (`!target.isConnected`), render nothing.

- [ ] **Step 1: Write the failing tests:**
  - hint renders the text, `role="status"`, and does not move focus away from
    a focused button outside it.
  - tour renders `role="dialog"` named by `label`, receives focus, Escape
    calls `onClose`.
  - clicking Close calls `onClose`.
  - the target gets `data-tour-active` while a tour callout is mounted, and
    loses it on unmount.
  - a disconnected target renders nothing.
- [ ] **Step 2: Run** `npx vitest run src/components/App/onboarding/Callout.test.tsx`.
      Expected: FAIL.
- [ ] **Step 3: Implement** `Callout` and its styles (card on
      `oklch(var(--bg-default))` with `--border-default`, shadow, max width
      ~280px, arrow; `[data-tour-active]` outline ring in `--accent-blue`).
      `npm install` to update the lockfile.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add a callout for hints and tour steps`.

---

### Task 5: Hints, tour, "?" button, wiring

**Files:**

- Create: `src/components/App/onboarding/Onboarding.tsx` (holds `Hints`,
  `Tour`, and the exported `Onboarding`), `src/components/App/onboarding/index.ts`
- Modify: `src/components/App/EnturBrand.tsx` (+ `EnturBrand.module.css`,
  `EnturBrand.test.tsx`): new prop `onShowTour: () => void`, a "?" button
  with `aria-label="Show tour"` after the environment menu
- Modify: `src/components/App/App.tsx`: tour state, `<Onboarding>` as a child
  of `<GraphiQL>`
- Test: `src/components/App/onboarding/Onboarding.test.tsx`

**Interfaces:**

- Consumes: `createOnboardingStore`, `HintId` (Task 2); `findTarget`,
  `TargetId` (Task 3); `Callout` (Task 4); `hasMapData` (Task 1).
- Produces:
  ```ts
  interface OnboardingProps {
    /** Latest non-introspection response, from App's ResultListener state. */
    response: unknown;
    tourOpen: boolean;
    onTourClose: () => void;
    /** Injected for tests; App creates one with useState(createOnboardingStore). */
    store: OnboardingStore;
  }
  export const Onboarding: React.FC<OnboardingProps>;
  ```
- GraphiQL state read with `useGraphiQL`: `state.queryEditor` (editor ready),
  `state.isFetching` (Run clicked), `state.visiblePlugin?.title`.

Behaviour:

- **Run hint**: once `queryEditor` is set and `store.canShow('run')`, call
  `recordShown('run')` and show it below `findTarget('run')`. Retire on
  `isFetching` becoming true, on `response` becoming defined, or on ×.
- **Map hint**: when the Run hint is not showing, `hasMapData(response)`,
  `store.canShow('map')`, and Map is not the visible plugin → `recordShown`,
  show to the right of `findTarget('map')`. Retire when
  `visiblePlugin?.title === MAP_PLUGIN.title` or on ×.
- **Tour**: while `tourOpen`, no hint renders. Steps in order service, run,
  examples, map, findId, with the copy from Global Constraints; steps whose
  target is missing are skipped and the counter reflects only the remaining
  ones ("2 of 4"). Footer: Back (hidden on first), Next / Done on last.
  Done, ×, or Escape → `store.retire('run')`, `store.retire('map')`,
  `onTourClose()`, and focus returns to the "Show tour" button.
- In `App.tsx`: `const [tourOpen, setTourOpen] = useState(false)`,
  `const [onboardingStore] = useState(() => createOnboardingStore())`;
  `onShowTour` is a stable callback (`useCallback`) so the memoized `brand`
  does not re-render per keystroke; add it to the `brand` memo deps.

- [ ] **Step 1: Write the failing tests** (mock `useGraphiQL` the way
      `EnturBrand.test.tsx` mocks `useGraphiQLSettings`, with a mutable state
      object; put real buttons with the target labels in the document):
  - Run hint shows once the editor is ready; hides and is retired when
    `isFetching` flips true.
  - Run hint is retired when `response` arrives.
  - no Run hint when `store.canShow('run')` is false.
  - no Run hint when the Run button is missing from the document.
  - Map hint appears after a mappable response, not after
    `{ errors: [...] }`; retired when `visiblePlugin` becomes the Map plugin.
  - only one hint at a time: with neither retired and a mappable response
    already present, only the Run hint shows.
  - tour: `tourOpen` shows step "1 of 5" with the service copy; Next walks to
    "5 of 5"; Done calls `onTourClose` and retires both hints.
  - tour skips a step whose target is missing ("1 of 4").
  - Review Focus 5: a Run hint is showing, `tourOpen` becomes true → the
    hint is gone; after `onTourClose` and `tourOpen` false, no hint renders.
  - `EnturBrand.test.tsx`: clicking "Show tour" calls `onShowTour`.
- [ ] **Step 2: Run** `npx vitest run src/components/App`. Expected: new
      tests FAIL.
- [ ] **Step 3: Implement** `Onboarding`, the "?" button and the App wiring.
- [ ] **Step 4: Run** `npx vitest run` and `npm run lint`. Expected: all
      PASS, no lint or format errors.
- [ ] **Step 5: Check in the browser.** Start the dev server
      (`npm run dev`, via the preview tooling). With `shamash:onboarding` cleared:
      the Run hint points at Run; running the trip example retires it and shows
      the Map hint on the Map icon; opening Map retires it; "?" walks all five
      steps in light and dark theme and at 375px width. Reload twice in the same
      tab with a fresh key: visits stays 1. Screenshot each.
- [ ] **Step 6: Commit** `feat: onboarding hints and help tour`.
