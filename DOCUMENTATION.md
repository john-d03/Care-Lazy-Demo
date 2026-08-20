# care_lazydemo_fe — Full Documentation

`care_lazydemo_fe` is a **front-end Care App** (a React micro-frontend) that runs
scripted, self-driving product demos **inside a live CARE instance**. Once loaded
it arms itself on every page, watches for keyboard shortcuts, and — on request —
walks the real UI step by step: clicking, typing, navigating, and spotlighting the
element it is about to touch. There is no narration and no screen recording; you
talk, the plugin drives.

- **Type:** Front-end Care App (Vite Module Federation remote)
- **Federation name / plugin id:** `care_lazydemo_fe`
- **Dev/preview port:** `5175` (strict)
- **Exposes:** `./manifest`
- **Host:** `care_fe` (loads it as a remote via the backend plug config)

---

## 1. What it is and why it exists

CARE has two plugin systems:

| Layer | Name | Tech | Configured via |
|---|---|---|---|
| Backend | Plugs | Django apps installed via pip | `care/plug_config.py` |
| Frontend | **Care Apps** | React micro-frontends (Vite Module Federation) | `PlugConfig` rows (`/admin/apps`) + `REACT_ENABLED_APPS` |

`care_lazydemo_fe` is a **frontend Care App**. It has no backend component (no
Django app, no `pyproject.toml`) — it is purely a federated remote that the host
`care_fe` loads at runtime and executes in the browser.

Its purpose: give sales/onboarding/QA a way to run consistent, hands-free demos of
real CARE flows (login, facility tour, creating departments, locations, doctors,
etc.) directly against a running deployment, without a separate scripting tool.

---

## 2. How it was created

It follows the standard Care App shape:

- A Vite project using `@originjs/vite-plugin-federation` to expose a single
  module, `./manifest`, as `remoteEntry.js`.
- `react` and `react-dom` are declared as **shared singletons** so the plugin
  reuses the host's React instance.
- The manifest is intentionally minimal — the plugin's real work happens as a
  **side effect** at import time (it installs a global keyboard driver), not by
  rendering React components into plugin points.

The whole demo engine lives under `src/demo/` as plain TypeScript modules that
manipulate the live DOM (Playwright-style targeting), plus a small floating UI
("the dock") rendered with raw DOM, not React — so it never collides with CARE's
own React tree.

---

## 3. Project structure

```
care_lazydemo_fe/
├── index.html                 # standalone preview shell (dev only)
├── package.json               # name: care_lazydemo_fe; scripts: dev/build/preview
├── vite.config.ts             # federation config, port 5175, exposes ./manifest
├── tsconfig*.json
├── runall.mjs                 # Playwright helper that exercises every scenario
├── README.md
├── DOCUMENTATION.md           # this file
├── public/
└── src/
    ├── manifest.tsx           # plugin entry — arms the driver on import
    └── demo/
        ├── install.ts         # global keyboard bindings + boot
        ├── driver.ts          # the state machine (position, auto-play, navigation)
        ├── actions.ts         # executes one step against the DOM
        ├── resolve.ts         # finds elements (role/label/text/css/testid...)
        ├── scenarios.ts       # the shipped demos + custom-scenario storage
        ├── tokens.ts          # {{facilityId}} / {{orgId}} / {{n}} / {{daysAgo:N}} substitution
        ├── overlay.ts         # the cyan spotlight ring
        ├── dock.ts            # the bottom-left tab + menu (raw DOM UI)
        └── types.ts           # Step / Scenario / Target type definitions
```

### Module responsibilities

- **`manifest.tsx`** — default-exports `{ plugin: "care_lazydemo_fe" }` and calls
  `installDemoDriver()` at import time. Loading the remote is what arms the demo.
- **`install.ts`** — registers one global `keydown` listener (capture phase) and
  boots the dock. Idempotent (`installed` guard), safe to call more than once.
- **`driver.ts`** — the core state machine. Holds the current scenario + step
  index in `localStorage`, drives navigation (soft via History API, hard via
  `location.assign`), previews the upcoming step, and runs the **auto-play loop**.
- **`actions.ts`** — turns a single `Step` into real DOM events. Handles React's
  controlled inputs, Radix pointer-gesture widgets, waiting for elements/dialogs.
- **`resolve.ts`** — element location mirroring Playwright's vocabulary
  (`role`, `name`, `label`, `placeholder`, `text`, `css`, `testid`, `nth`, `exact`).
- **`scenarios.ts`** — the built-in demos, page→demo matching, and runtime custom
  scenarios stored under `localStorage["care_lazydemo_custom"]`.
- **`tokens.ts`** — resolves `{{facilityId}}`, `{{orgId}}` from the URL/DOM and
  `{{n}}` (a per-run random suffix) so create-flows can repeat without collisions.
- **`overlay.ts`** — the spotlight ring that dims the page and highlights the next
  target. Repositions on scroll/resize.
- **`dock.ts`** — the only visible chrome: a pill in the bottom-left showing
  idle/progress/error, plus the upward menu of scenarios.
- **`types.ts`** — `Target`, `Step`, `Scenario`, `WaitFor` type contracts.

---

## 4. How it works (runtime flow)

### 4.1 Loading

1. `care_fe` reads the backend plug configs (`GET /api/v1/plug_config/`) and, for
   each entry, loads its `meta.url` (a federation `remoteEntry.js`) and imports
   `./manifest`.
2. Importing `care_lazydemo_fe`'s manifest runs `installDemoDriver()` as a side
   effect. This binds the global keyboard listener and mounts the dock. From this
   point the demo is armed on **every** CARE page.

### 4.2 The state machine

Position is persisted in `localStorage["care_lazydemo_state"]`:

```ts
type State = {
  scenarioId: string;
  index: number;    // current step
  at?: string;      // landing path
  hops?: number;    // navigation-retry guard
  auto?: boolean;   // auto-play active
};
```

Because state lives in `localStorage`, a demo **survives full page reloads** and
router navigations. After a hard navigation the driver's `resume()` re-arms the
dock and continues from the saved position.

### 4.3 Running a demo

- `start(scenarioId, auto)` — resets to step 0, generates a fresh `{{n}}`, signs
  out first if the scenario needs it, then routes to the landing page.
- `routeToLanding()` — walks to the demo's own screen before step 1. It tries a
  **soft navigation** (History API `pushState` + `popstate`, which raviger reacts
  to) and only falls back to a hard `location.assign` when it must (cross-origin).
  IDs that aren't on the current page cost one extra hop through a page that lists
  them.
- `preview()` — highlights whatever the upcoming step will touch (via `overlay`),
  scrolling it into view, so the audience reads it before it fires.
- `next()` — executes the current step (`actions.execute`), advances the index,
  and previews the next. On the last step it shows "done" and clears state.
- `back()` / `restart()` — manual step control; both cancel auto-play.
- `stop()` — clears state, removes the spotlight, returns the dock to idle.

### 4.4 Executing a step

`actions.execute(step)` inspects which key the step carries and acts:

- Uses `setNativeValue` so **React controlled inputs** register typed text
  (React ignores a plain `el.value =`).
- Uses `realClick` — a full pointer gesture (`pointerover → pointerdown →
  mousedown → focus → pointerup → mouseup → click`) — because Radix tabs, selects
  and dropdowns open on `pointerdown`, not `click`.
- `need(target)` waits briefly (default 6s) for a target instead of failing on the
  first look, so animating dialogs and refetching lists don't trip the demo.

### 4.5 Auto-play (`Cmd/Ctrl + D`)

Auto-play chains `next()` calls with a fixed pace (`AUTO_STEP_DELAY = 700ms`):

- If **idle**, `Cmd+D` starts the demo the current page owns and plays it to the
  last step.
- If a demo is **already running**, `Cmd+D` sets `auto` and continues **from the
  current step onward** (it does not restart).
- The `auto` flag is stored in state, so auto-play resumes across navigations and
  reloads.
- Auto-play stops automatically at the end, and is cancelled by `stop()` (Esc),
  by landing failure, or by manual `back`/`restart`.

### 4.6 The spotlight & dock

- **Overlay** (`overlay.ts`): a fixed cyan ring around the next target with the
  rest of the page dimmed to 10%. It tracks the element on scroll/resize.
- **Dock** (`dock.ts`): a single pill in the bottom-left:
  - **Idle** — a faint `Demos` pill.
  - **Running** — `3/12 · <scenario name>`.
  - **Failed** — the tab shakes and turns amber; the reason goes to the console.
  - **Menu** — opens upward with the scenario list, keyboard hints, and a JSON
    paste box for custom scenarios.

---

## 5. Scenarios

A scenario is a named list of steps bound to one or more pages.

```ts
export type Scenario = {
  id: string;
  name: string;
  description?: string;
  match?: string[];   // paths this demo belongs to (glob: * and **)
  at?: string;        // where the demo opens; supports tokens
  navBase?: string;   // context the nav-click path starts from
  navLen?: number;    // how many leading steps are the left-nav walk
  signOut?: boolean;  // clear session before landing (e.g. /login)
  default?: boolean;  // when several match a page, this is the one Cmd+D runs
  steps: Step[];
};
```

### Step vocabulary (`types.ts`)

Each step has exactly one action key, plus optional pacing (`wait`):

| Key | Action |
|---|---|
| `goto` | hard-navigate to a path (supports tokens) |
| `click` | click a target (full pointer gesture) |
| `type` | type text character-by-character into a field |
| `fill` | set a field's value in one shot |
| `select` | choose an `<option>` in a native select |
| `check` / `uncheck` | toggle a checkbox/switch to a known state |
| `hover` | fire hover events on a target |
| `press` | dispatch a key (optionally after focusing a target) |
| `waitFor` | wait for a `number` ms, or for `text` / `heading` / `selector` |
| `scroll` | `"top"`, `"bottom"`, or scroll a target into view |
| `ensureSidebar` | put the left nav in `"expanded"`/`"collapsed"` (idempotent) |
| `ensureNavGroup` | open a collapsible nav group by name (idempotent) |

Any step may also carry `optional: true` — it is looked for briefly and stepped
over, rather than failing the run, when it isn't on screen. For UI that depends
on the signed-in user's permissions, on the seed data, or on a prompt CARE only
sometimes asks for (patient verification, a dashboard tab with nothing in it).
Use `branch` instead when a whole block should be skipped, not one step.

### Target vocabulary (`resolve.ts`)

A target is either a bare string (treated as `{ text }`) or an object:

```ts
{ role?, name?, label?, placeholder?, text?, testid?, css?, nth?, exact? }
```

- `role` maps to a sensible selector set (`button`, `textbox`, `heading`,
  `link`, `checkbox`, `combobox`, `option`, `tab`, `dialog`, `row`, `cell`, …).
- `name` matches the accessible name **or** visible text.
- `label` walks `<label>` associations first, then falls back to accessible name.
- `text` finds the tightest (deepest) node containing the text.
- `nth` picks among multiple matches; `exact` requires a full (not substring) match.
- Only **visible** elements are considered.

### Shipped demos

`src/demo/scenarios.ts` currently ships:

| id | Name | Page (`match`) |
|---|---|---|
| `login` | Staff login | `/login` |
| `tour` | Facilities Page | `/` |
| `settings-general` | General settings | `/facility/*/settings/general` |
| `departments` | Departments & teams | `/facility/*/settings/departments` |
| `locations` | Locations & beds | `/facility/*/settings/locations` |
| `register-patient` | Register a patient | `/facility/*/patients` |
| `patient-home` | Patient home | `/facility/*/patient/*` |
| `encounter` | Ambulatory encounter | `/facility/*/patient/*/encounter/*` |
| `pharmacy` | Pharmacy | `/facility/*/services`, `…/locations/*/medication_requests` |
| `lab` | Lab | `/facility/*/services`, `…/locations/*/service_requests(/*)` |
| `billing` | Billing | `/facility/*/billing/account` |
| `create-doctor` | Create a doctor | `/facility/*/settings/departments/*/users` |

`lab` is one demo, not two: it walks into the lab's queue, collects and
processes the specimen, then reports, approves and completes the same request.

> Note: the `login` demo uses example credentials (`care-staff` / `Ohcn@123`)
> intended for a local/dev CARE instance. Adjust for your environment.

### Tokens (`tokens.ts`)

- `{{facilityId}}` — the facility id from the URL, else the first one linked on
  screen (read from the DOM, since the API is a different origin in dev).
- `{{orgId}}` — likewise for organizations.
- `{{n}}` — a short random number, fresh per run, so create-flows can be demoed
  repeatedly without colliding. Stable within a run (a name typed in step 2
  matches a click in step 9).
- `{{daysAgo:N}}` — the calendar date N days before today as `yyyy-MM-dd`, from
  the local date rather than UTC. Matches the `data-day` react-day-picker puts
  on every calendar cell, so a step can pick a relative date.

If an id can't be resolved on the current page, the driver hops to a page that
lists it (`FALLBACK_PAGE`: `facilityId → /`, `orgId → /organization`).

### Custom scenarios (no rebuild)

Open the menu (`Cmd+Shift+D`), press `P`, and paste a JSON array of scenarios.
It is stored in `localStorage["care_lazydemo_custom"]` and merged with the
shipped ones. Example:

```json
[{ "id": "x", "name": "My demo", "match": ["/patients"], "steps": [] }]
```

---

## 6. Keyboard shortcuts

`Ctrl` works in place of `Cmd`.

| Key | Action |
|---|---|
| `Cmd+D` | **Auto-play** the demo this page owns, from the current step to the last |
| `Cmd+Shift+D` | Open/close the scenario menu |
| `.` or `→` | Next step |
| `,` or `←` | Previous step (cancels auto-play) |
| `Cmd+Enter` | Next step |
| `Cmd+Backspace` | Previous step |
| `Esc` | Stop the demo |
| `1`–`9` (menu) | Start scenario by number |
| `R` (menu) | Restart current demo |
| `S` (menu) | Stop current demo |
| `P` (menu) | Toggle the paste-JSON box |

While a demo runs, `.` `,` `←` `→` belong to the demo and are captured whatever
has focus — press `Esc` first if you need to type by hand. Outside a running demo,
CARE's own shortcuts are untouched.

---

## 7. Configuration

### 7.1 vite.config.ts

```ts
federation({
  name: "care_lazydemo_fe",
  filename: "remoteEntry.js",
  exposes: { "./manifest": "./src/manifest.tsx" },
  shared: ["react", "react-dom"],   // must match host singletons
});
// preview: { port: 5175, strictPort: true, cors: true }
```

### 7.2 Registering with the host

The host loads the plugin from the backend `PlugConfig` table. Register it either
via the `/admin/apps` UI ("Add New Config") or directly.

**`/admin/apps` — Add New Config:**

- **Slug:** `care_lazydemo_fe`
- **Meta (JSON):**
  ```json
  { "name": "care_lazydemo_fe", "url": "http://localhost:5175/assets/remoteEntry.js" }
  ```

The `meta.url` **must be a full, valid URL** (it is validated by `z.url()` in the
host's `PluginEngine`), and `meta.name` **must match** the federation `name`
above. The bare `org/app@host` shorthand only works in the build-time
`REACT_ENABLED_APPS` env var, not in the admin `meta`.

**Directly via Django shell (docker):**

```bash
docker compose exec -T backend python manage.py shell <<'PY'
from care.users.models import PlugConfig
PlugConfig.objects.update_or_create(
    slug="care_lazydemo_fe",
    defaults={"meta": {"name": "care_lazydemo_fe",
                       "url": "http://localhost:5175/assets/remoteEntry.js"}},
)
PY
```

**Build-time alternative** (`care_fe/.env`, comma-separated):

```env
REACT_ENABLED_APPS="...,ohcnetwork/care_lazydemo_fe@localhost:5175/assets/remoteEntry.js"
```

### 7.3 Persistent client state (localStorage / sessionStorage)

| Key | Store | Purpose |
|---|---|---|
| `care_lazydemo_state` | localStorage | current scenario + step index + auto flag |
| `care_lazydemo_custom` | localStorage | pasted custom scenarios |
| `care_lazydemo_run_n` | sessionStorage | the per-run `{{n}}` value |
| `care_lazydemo_facility_id` | sessionStorage | cached `{{facilityId}}` |
| `care_lazydemo_org_id` | sessionStorage | cached `{{orgId}}` |

### 7.4 Tunable constants

| Constant | File | Default | Meaning |
|---|---|---|---|
| `AUTO_STEP_DELAY` | `driver.ts` | `700` ms | pause between auto-played steps |
| `KEYSTROKE_MS` | `actions.ts` | `45` ms | delay between typed characters |
| `SETTLE_MS` | `actions.ts` | `260` ms | pause after an action settles |
| `DIM` | `overlay.ts` | `0.1` | page dim behind the spotlight |
| element ids | `dock.ts` / `overlay.ts` | `care-lazydemo-dock` / `care-lazydemo-overlay` | DOM ids for the plugin chrome |

---

## 8. Development

```bash
cd care_lazydemo_fe
npm install
npm run dev        # vite build --watch  +  vite preview --port 5175 (strict)
```

- `npm run dev` builds in watch mode and serves the remote at
  `http://localhost:5175/assets/remoteEntry.js`.
- `npm run build` produces a production `dist/` (federation remote).
- `npm run preview` serves a built `dist/` on 5175.
- `runall.mjs` is a Playwright helper that smoke-tests the demos:
  `node runall.mjs <user> [demo-id ...]` (no ids = every demo the menu offers).
  It picks each demo from the menu by number — which starts it paused, so the
  runner presses `.` itself rather than racing auto-play — records the reason
  behind every failed step, takes the driver's skip and carries on, then exits
  non-zero if anything broke. `BASE_URL`, `PASSWORD`, `HEADED=1` and `STEP_MS`
  are read from the environment.

Adding a demo: append a `Scenario` to `SCENARIOS` in `src/demo/scenarios.ts`
(give it `match`, `at`, and `steps`), or paste one at runtime via the menu.

---

## 9. Design notes & gotchas

- **UI is raw DOM, not React.** The dock and spotlight are built with
  `document.createElement`, mounted at very high `z-index`, and isolated from
  CARE's React tree so they never conflict.
- **Side-effect activation.** The plugin does its work at import time; it does not
  render into CARE plugin points. This is why the minimal manifest is enough.
- **IDs come from the DOM, not the API.** In dev, CARE's API is a different origin,
  so a same-origin fetch would return `index.html`. The plugin reads ids from the
  URL and on-screen links instead.
- **Renaming resets client state.** The `localStorage`/`sessionStorage` keys are
  namespaced `care_lazydemo_*`; renaming the plugin changes these keys, so any
  in-progress demo state or pasted scenarios won't carry over.
- **Credentials in `login`** are dev defaults — never point this at production
  with real secrets in a scenario.
