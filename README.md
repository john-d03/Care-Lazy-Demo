# care_lazydemo_fe

> "Roads? Where we're going, we don't need roads." — *Back to the Future*
>
> Narrators? Where we're going, we don't need narrators either.

Runs product demos **inside** CARE. Once loaded, it's armed on every page like
a very polite, very well-rehearsed autopilot. No captions, no voiceover — you
do the talking, the plugin does the driving. You're Maverick; it's Goose.
It's got your six.

Everything lives in **one** tab in the bottom-left: progress, errors, and the
menu. There is no second popup. There is no other tab. There is only Zuul.

## Keys

| Key | Action |
| --- | --- |
| `.` or `→` | next step |
| `,` or `←` | previous step |
| `Cmd+Enter` | next step |
| `Cmd+Backspace` | previous step |
| `Cmd+D` | auto-play the demo this page owns to the last step (set it and forget it) |
| `Cmd+Shift+D` | open the menu from the tab |
| `Esc` | stop. Just... stop. (The red pill.) |

`Ctrl` works in place of `Cmd`. In the menu: `1`–`9` start by number, `R`
restart, `S` stop, `P` paste JSON scenarios.

While a demo is running, `.` `,` `←` `→` belong to the demo and are captured
no matter what has focus — with great power, etc. Press `Esc` first if you need
to type by hand. Outside a running demo they behave normally, so CARE's own
shortcuts stay untouched. We're guests here; we wipe our feet.

## The tab

- **Idle** — a faint `Demos` pill. Click it or press `Cmd+Shift+D`. It waits patiently, like Gandalf at the door.
- **Running** — `3/12 · Staff login`. You are here. The Force is with you.
- **Failed** — turns amber with the reason (`Step 4: could not find role=button "Save"`), then slinks back to progress after a few seconds. Houston, we've had a problem — but we recover.

A cyan ring marks the element the **next** step will act on, with the rest of
the page dimmed to 10%. All eyes on the chosen one.

## Running it

```bash
npm run dev        # builds and serves on :5175
```

Then in `care_fe/.env.local`:

```
REACT_ENABLED_APPS=...,local/care_lazydemo_fe@localhost:5175/assets/remoteEntry.js
```

Restart the care_fe dev server — `REACT_ENABLED_APPS` is read at startup, and
it won't read your mind (yet). No restart, no plugin. Do or do not; there is
no "it should've hot-reloaded."

## The demos

| Demo | Opens on | Does |
| --- | --- | --- |
| Staff login | `/login` | Signs in (signs you out first) |
| Home & navigation | `/` | Home screen, into a facility, then every left-nav item |
| General settings | facility settings | Cover photo, configurations, edit details |
| Departments & teams | settings/departments | Creates a department, then a team inside it |
| Locations & beds | settings/locations | Creates a ward, then a room inside it |
| Register a patient | patient search | Manual registration, all fields, submits |
| Create a doctor | a department's Users tab | Full new-user sheet, Responsibility = Doctor |
| Patient home | patient search | Finds a patient, tours their home screen |
| Ambulatory encounter | patient home | Starts an OP encounter, fills the consultation form |
| Pharmacy | settings | Medication catalogue, then facility stock |
| Lab | services | Works one request end to end: collect and process the specimen, report, approve, complete |
| Billing | billing | Accounts, invoices and payments |

The create/edit demos need the matching permissions — run the facility ones as
a facility admin, and "Create a user" as an organization admin. You must be
*this* tall to ride this ride.

## Writing a demo

Edit `src/demo/scenarios.ts`. Building one of these is basically writing the
screenplay — you set the scene, cue the actors, and yell action:

```ts
{
  id: "register",
  name: "Register a patient",
  match: ["/facility/*/patients"],       // pages this demo belongs to
  at: "/facility/{{facilityId}}/patients", // where it opens
  default: true,                          // wins when a page has several
  steps: [
    { click: { role: "button", name: "Add Patient" } },
    { type: { label: "Phone Number", text: "9876543210" } },
    { waitFor: { heading: "Patient Registration" } },
  ],
}
```

Starting a demo always navigates to `at` first (falling back to the first
wildcard-free `match`). `signOut: true` clears the session on the way in — a
clean slate for screens CARE hides from a signed-in user. Wax on, wax off.

### Tokens

| Token | Becomes |
| --- | --- |
| `{{facilityId}}` | the facility in the URL, or the first one linked on screen |
| `{{orgId}}` | likewise for organizations |
| `{{n}}` | a number, fresh per run, so create-flows can be demoed twice |
| `{{daysAgo:N}}` | a calendar date N days back, as `yyyy-MM-dd` |

Ids are read from links on the page, so if none are in view the demo hops via
`/` or `/organization` first and carries on by itself. It'll find a way — life,
uh, finds a way.

### Steps

One action per step: `goto` `click` `type` `fill` `select` `check` `uncheck`
`hover` `press` `waitFor` `scroll`, plus optional `wait` (ms). Add
`optional: true` to a step that should be stepped over — not fail the run —
when its target isn't there.

Targets accept `role`+`name`, `label`, `placeholder`, `text`, `testid` or
`css`; `css` may be narrowed with `name`. Matching is case-insensitive
substring unless you pass `exact: true`; `nth` picks among several matches.
A `role` target matches the accessible name *or* the visible text, because
CARE sometimes labels a control one way and shows another word on screen —
the old switcheroo, *Ocean's Eleven* style.

Every step waits up to 6s for its target, so dialogs and refetches are fine.
Patience, young padawan.

Or skip the rebuild entirely: `Cmd+Shift+D` → `P` → paste a JSON array of
scenarios. Improvise. Adapt. Overcome.

## Demo data

The patient demos look up **Demo Patient / 9000000001 / born 1990** by phone,
then pass the year-of-birth identity check. Patient search only matches on
phone here, so a demo patient with a real date of birth has to exist; change
the phone and year in `scenarios.ts` to point at your own. Use the name. Say
the name. (You know the one.)

CARE caps a patient at **5 active encounters per facility**, so the encounter
demo stops working once five pile up — gremlins after midnight. Close them from
Encounter Actions, or run `node close-enc.mjs` (see the scratchpad copy) to
complete them in bulk.

## Notes

- Position lives in `localStorage` (`care_lazydemo_state`), so a `goto` — a real
  page load — resumes where it left off. Total recall.
- `select` drives native `<select>`. CARE's Radix dropdowns are not native, so
  demo those as a `click` on the trigger then a `click` on the option. Know the
  difference; it's a trap otherwise.
- Typing goes through React's native value setter, so controlled inputs and
  validation behave exactly as they do for a real user. No stunt doubles.

That's all, folks.
