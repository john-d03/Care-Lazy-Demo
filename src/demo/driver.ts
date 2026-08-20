/**
 * Demo state machine. Position survives navigation via localStorage, and every
 * message — progress or failure — goes to the one dock in the bottom-left.
 */
import { execute, targetOf, sleep } from "./actions";
import { resolve } from "./resolve";
import { spotlight } from "./overlay";
import * as dock from "./dock";
import { allScenarios, landingPath, saveCustomScenarios, scenarioForPath, scenariosForPath } from "./scenarios";
import { newRunNumber, resolveLanding, expand } from "./tokens";
import type { Scenario, Step, Target } from "./types";

const STATE_KEY = "care_lazydemo_state";

type State = { scenarioId: string; index: number; at?: string; hops?: number; auto?: boolean };

let busy = false;
let lastStepFailed = false;

// Delay between auto-advanced steps, giving each spotlight a beat to read.
const AUTO_STEP_DELAY = 700;
let autoTimer: ReturnType<typeof setTimeout> | null = null;

function stopAuto() {
  if (autoTimer !== null) {
    clearTimeout(autoTimer);
    autoTimer = null;
  }
}

/** Fire the next step, then keep firing until the run ends or auto is cleared. */
async function autoLoop() {
  stopAuto();
  const st = readState();
  if (!st?.auto || !isRunning()) return;
  await next();
  const after = readState();
  if (after?.auto && isRunning()) {
    autoTimer = setTimeout(() => void autoLoop(), AUTO_STEP_DELAY);
  }
}

/** Resume auto-play once we've landed and previewed the current step. */
function maybeAuto() {
  if (readState()?.auto) void autoLoop();
}

/**
 * Try to reach a route without a full page load. CARE routes through raviger,
 * which reacts to History API changes, so a pushState + popstate lands us there
 * client-side. Returns false when the route can't be reached this way (a
 * different origin), leaving the caller to fall back to a hard load.
 */
function softNavigate(url: string): boolean {
  try {
    const target = new URL(url, window.location.href);
    if (target.origin !== window.location.origin) return false;
    const here =
      target.pathname === window.location.pathname && target.search === window.location.search;
    if (!here) {
      window.history.pushState({}, "", target.pathname + target.search + target.hash);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Navigate from the current screen when we can; hard-reload only when we must.
 * Returns true after a soft hop (caller keeps driving in place), false after a
 * hard load (the reload re-arms the demo via `resume`).
 */
async function go(url: string): Promise<boolean> {
  if (softNavigate(url)) {
    await sleep(400); // let raviger render the new route before we look for it
    return true;
  }
  window.location.assign(url);
  return false;
}

function readState(): State | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as State) : null;
  } catch {
    return null;
  }
}

function writeState(s: State | null) {
  if (s) localStorage.setItem(STATE_KEY, JSON.stringify(s));
  else localStorage.removeItem(STATE_KEY);
}

export function currentScenario(): Scenario | null {
  const st = readState();
  return st ? allScenarios().find((s) => s.id === st.scenarioId) ?? null : null;
}

export function isRunning(): boolean {
  return !!currentScenario();
}

/** Feeds the dock's menu; kept here because the driver owns scenario state. */
export function installMenuSource() {
  dock.bindMenu(() => ({
    scenarios: scenariosForPath(),
    autoId: scenarioForPath()?.id ?? null,
    running: isRunning(),
    onPick: (id) => void start(id, true),
    onPaste: (json) => saveCustomScenarios(json),
  }));
}

function showProgress() {
  const st = readState();
  const scenario = currentScenario();
  if (!st || !scenario) return dock.setIdle();
  dock.setProgress(Math.min(st.index + 1, scenario.steps.length), scenario.steps.length, scenario.name);
}

/** Light up whatever the upcoming step will touch, so it reads before it fires. */
async function preview() {
  const st = readState();
  const scenario = currentScenario();
  if (!st || !scenario || st.index >= scenario.steps.length) return;

  showProgress();

  const target = targetOf(scenario.steps[st.index]);
  if (!target) return spotlight(null);

  // The view may still be settling after a navigation.
  for (let i = 0; i < 12; i++) {
    const el = resolve(target);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      await sleep(120);
      spotlight(el);
      return;
    }
    await sleep(150);
  }
  spotlight(null);
}

/** CARE keeps its session in localStorage; dropping it lands us signed out. */
function clearSession() {
  ["care_access_token", "care_refresh_token", "care_patient_token"].forEach((k) =>
    localStorage.removeItem(k),
  );
}

export async function start(scenarioId: string, auto = false) {
  const scenario = allScenarios().find((s) => s.id === scenarioId);
  if (!scenario) return;

  stopAuto();
  newRunNumber(); // fresh names, so a create-flow can be demoed twice
  // Prefer entering the nav context and clicking through; `at` is a fallback.
  const at = scenario.navBase ?? landingPath(scenario);
  if (!at) console.warn(`[care_lazydemo_fe] "${scenario.name}" has no landing page (set at/match)`);

  // Some screens — /login above all — are only reachable signed out.
  const needsSignOut = !!scenario.signOut && !!localStorage.getItem("care_access_token");
  if (needsSignOut) clearSession();

  writeState({ scenarioId, index: 0, at: at ?? undefined, hops: needsSignOut ? 1 : 0, auto });
  if (needsSignOut && at) {
    window.location.assign(at);
    return;
  }
  await routeToLanding();
}

/**
 * Walk to the demo's own screen before step 1. Ids that aren't on the current
 * page cost one extra hop through a page that lists them.
 */
async function routeToLanding() {
  const st = readState();
  const scenario = currentScenario();
  if (!st || !scenario) return;
  if (!st.at) {
    await preview();
    return maybeAuto();
  }

  // Links we read ids from may not have rendered yet. Wait properly only on the
  // page that actually lists them; anywhere else, hop straight there.
  let res = resolveLanding(st.at);
  if (res.hopTo) {
    const onListingPage = window.location.pathname === res.hopTo;
    const tries = onListingPage ? 60 : 6;
    for (let i = 0; i < tries && res.hopTo; i++) {
      await sleep(250);
      res = resolveLanding(st.at);
    }
  }

  const hops = st.hops ?? 0;
  const giveUp = (why: string) => {
    console.warn(`[care_lazydemo_fe] ${why} for "${scenario.name}"`);
    stopAuto();
    dock.shake(why);
    writeState({ scenarioId: st.scenarioId, index: st.index });
    void preview();
  };

  if (res.hopTo) {
    if (hops >= 2 || window.location.pathname === res.hopTo) {
      return giveUp("could not resolve the landing page");
    }
    writeState({ ...st, hops: hops + 1 });
    if (await go(res.hopTo)) return void routeToLanding();
    return;
  }

  if (res.target && window.location.pathname !== res.target) {
    if (hops >= 3) return giveUp(`expected ${res.target}, stuck on ${window.location.pathname}`);
    writeState({ ...st, hops: hops + 1 });
    if (await go(res.target)) return void routeToLanding();
    return;
  }

  writeState({ scenarioId: st.scenarioId, index: st.index, auto: st.auto });
  await preview();
  maybeAuto();
}

/** The run-this-page shortcut: start whichever demo this route owns. */
export function startForCurrentPage(auto = false) {
  const scenario = scenarioForPath();
  if (!scenario) {
    dock.shake("No demo available for this page");
    return;
  }
  void start(scenario.id, auto);
}

/** Cmd+D: auto-play from the current step onwards; if idle, start this page's demo. */
export function autoRunForCurrentPage() {
  const st = readState();
  if (st && isRunning()) {
    writeState({ ...st, auto: true });
    void autoLoop();
    return;
  }
  startForCurrentPage(true);
}

export function stop() {
  stopAuto();
  lastStepFailed = false;
  writeState(null);
  spotlight(null);
  dock.setIdle();
}

export function restart() {
  const st = readState();
  if (!st) return;
  stopAuto();
  lastStepFailed = false;
  writeState({ ...st, index: 0, auto: false });
  void preview();
}

export function back() {
  const st = readState();
  if (!st || st.index === 0) return;
  stopAuto();
  lastStepFailed = false;
  writeState({ ...st, index: st.index - 1, auto: false });
  void preview();
}

/** Where a labelled step sits, so a jump/branch can land on it. */
function labelIndex(scenario: Scenario, label: string): number {
  const i = scenario.steps.findIndex((s) => s.label === label);
  if (i < 0) throw new Error(`no step labelled "${label}"`);
  return i;
}

/**
 * Poll so a fork isn't decided before the page has painted. Long enough that a
 * popover still animating in doesn't read as absent; the cost is only paid on
 * the branch that isn't taken.
 */
async function presentSoon(target: Target, timeout = 3000): Promise<boolean> {
  const started = Date.now();
  for (;;) {
    if (resolve(target)) return true;
    if (Date.now() - started > timeout) return false;
    await sleep(120);
  }
}

/** A step that only carries a label/wait is a marker the cursor steps over. */
function isMarker(step: Step): boolean {
  return Object.keys(step).every((k) => k === "label" || k === "wait");
}

/** Cursor move for control-flow steps; null means "this is a real action step". */
async function controlFlow(step: Step, st: State, scenario: Scenario): Promise<number | null> {
  if (step.jump !== undefined) return labelIndex(scenario, step.jump);
  if (step.branch !== undefined) {
    const found = await presentSoon(step.branch.whenFound);
    return found ? st.index + 1 : labelIndex(scenario, step.branch.else);
  }
  if (isMarker(step)) return st.index + 1;
  return null;
}

/** Land the cursor on `index`, previewing the next step or finishing the run. */
async function settleAt(index: number, st: State, scenario: Scenario) {
  const advanced = { ...st, index };
  writeState(advanced);
  if (advanced.index >= scenario.steps.length) {
    spotlight(null);
    dock.setProgress(scenario.steps.length, scenario.steps.length, `${scenario.name} — done`);
    writeState(null);
    setTimeout(() => !isRunning() && dock.setIdle(), 2800);
  } else {
    await preview();
  }
}

export async function next() {
  if (busy) return;
  const st = readState();
  const scenario = currentScenario();
  if (!st || !scenario) return;

  if (st.index >= scenario.steps.length) return stop();

  // Second next after a failure skips the stuck step immediately.
  if (lastStepFailed) {
    lastStepFailed = false;
    dock.shake(undefined);
    writeState({ ...st, index: st.index + 1 });
    showProgress();
    void preview();
    return;
  }

  busy = true;
  const step = scenario.steps[st.index];
  try {
    // Control-flow steps move the cursor without touching the page.
    const jumpTo = await controlFlow(step, st, scenario);
    if (jumpTo !== null) {
      if (step.wait) await sleep(step.wait);
      await settleAt(jumpTo, st, scenario);
      return;
    }

    await execute(step);
    if (step.wait) await sleep(step.wait);
    lastStepFailed = false;
    await settleAt(st.index + 1, st, scenario);
  } catch (err) {
    // An optional step is allowed to come up empty — walk on as if it ran.
    if (step.optional) {
      console.info(`[care_lazydemo_fe] optional step ${st.index + 1} skipped: ${err}`);
      lastStepFailed = false;
      await settleAt(st.index + 1, st, scenario);
      return;
    }
    // A failed left-nav step is recoverable: load the screen directly and skip
    // the rest of the nav walk. Only the nav phase gets this fallback.
    const navLen = scenario.navLen ?? 0;
    if (st.index < navLen && scenario.at) {
      let target: string | null = null;
      try {
        target = expand(scenario.at);
      } catch {
        target = null;
      }
      if (target) {
        console.warn(`[care_lazydemo_fe] nav step ${st.index + 1} failed; loading ${target} directly`);
        writeState({ ...st, index: navLen, at: undefined, hops: 0 });
        busy = false;
        if (await go(target)) await preview();
        return;
      }
    }
    // The tab shakes; the ⓘ button shows the reason. Stop auto-play so a
    // missing element isn't retried forever — the user can resume manually.
    stopAuto();
    lastStepFailed = true;
    const cur = readState();
    if (cur?.auto) writeState({ ...cur, auto: false });
    dock.shake(String(err));
    showProgress();
    console.error("[care_lazydemo_fe]", err);
  } finally {
    busy = false;
  }
}

/** Re-arm after a full page load mid-demo. */
export function resume() {
  dock.mount();
  if (!isRunning()) return dock.setIdle();
  void routeToLanding();
}
