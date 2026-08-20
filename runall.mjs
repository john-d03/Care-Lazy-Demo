/**
 * Smoke-test the shipped demos against a running CARE instance.
 *
 *   node runall.mjs <user> [demo-id ...]     # every demo the menu offers
 *   BASE_URL=https://care.example.com PASSWORD=... node runall.mjs care-doctor lab
 *
 * Demos are picked from the menu by their number, which starts them paused, so
 * the runner alone presses "." and never races the driver's own auto-play. A
 * failed step shakes the dock; the runner records the reason, presses again to
 * take the driver's skip, and keeps going — so one run reports every broken
 * step instead of stopping at the first.
 *
 * Env: HEADED=1 to watch it, STEP_MS to change the pause between steps.
 */
import { chromium } from "@playwright/test";

const [user, ...only] = process.argv.slice(2);
if (!user) {
  console.error("usage: node runall.mjs <user> [demo-id ...]");
  process.exit(2);
}
const BASE_URL = (process.env.BASE_URL || "http://localhost:4000").replace(/\/$/, "");
const PASSWORD = process.env.PASSWORD || "Ohcn@123";
const STEP_MS = Number(process.env.STEP_MS || 3400);
const DOCK = "#care-lazydemo-dock";

const browser = await chromium.launch({ headless: process.env.HEADED !== "1" });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const notes = [];
page.on("console", (m) => {
  if (/care_lazydemo_fe/.test(m.text())) notes.push(m.text().replace(/\s+/g, " ").slice(0, 160));
});

const tabText = () => page.locator(`${DOCK} .cd-tab`).innerText().catch(() => "");
const stepOf = async () => Number(((await tabText()).match(/(\d+)\/\d+/) || [])[1] || 0);

/** The dock wears `err` for 8s after a failed step, with the reason behind ⓘ. */
const failure = () =>
  page.evaluate((sel) => {
    const host = document.querySelector(sel);
    if (!host || !host.classList.contains("err")) return null;
    return (host.querySelector(".cd-err-popup")?.textContent || "").trim() || "step failed";
  }, DOCK);

const menuOpen = () =>
  page.evaluate((sel) => !!document.querySelector(sel)?.classList.contains("panel"), DOCK);

/** Open the dock menu and read the demos this surface offers, in menu order. */
async function readMenu() {
  if (!(await menuOpen())) {
    await page.keyboard.press("Meta+Shift+KeyD");
    await page.waitForTimeout(700);
  }
  return page.evaluate(
    (sel) =>
      [...document.querySelectorAll(`${sel} .cd-row`)].map((row) => ({
        id: row.dataset.demoId,
        key: (row.querySelector(".cd-key")?.textContent || "").trim(),
        name: (row.querySelector(".cd-nm")?.textContent || "").trim(),
      })),
    DOCK,
  );
}

async function goto(path, signedOut = false) {
  await page.evaluate((out) => {
    localStorage.removeItem("care_lazydemo_state");
    // CARE keeps its session in localStorage; the signed-out surface only
    // lists its demos when there is no session to speak of.
    if (out) ["care_access_token", "care_refresh_token", "care_patient_token"].forEach((k) => localStorage.removeItem(k));
  }, signedOut);
  await page.goto(`${BASE_URL}${path}`, { waitUntil: "domcontentloaded" });
  // Back-to-back demos against a dev server can outrun it; wait for the page to
  // go quiet rather than starting the next demo on a half-rendered screen.
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2500);
}

// Index the signed-out surface on the way past, before there is a session.
await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
const landing = { path: "/login", signedOut: true, demos: await readMenu() };
await page.keyboard.press("Meta+Shift+KeyD"); // fold the menu away before typing
await page.waitForTimeout(500);
await page.getByRole("textbox", { name: /username/i }).fill(user);
await page.getByLabel(/password/i).fill(PASSWORD);
await page.getByRole("button", { name: /login/i }).click();
await page.waitForURL(/(?!.*login)/, { timeout: 20000 });
await page.waitForTimeout(2500);
console.log(`logged in as ${user}`);

// The dock only lists the demos belonging to the surface you are on, so index
// both surfaces a signed-in user can reach and run each demo from its own.
await goto("/");
const facilityHref = await page
  .locator('a[href*="/facility/"]')
  .first()
  .getAttribute("href")
  .catch(() => null);
const facilityId = facilityHref?.match(/\/facility\/([0-9a-f-]{8,})/i)?.[1];
const surfaces = [{ path: "/", demos: await readMenu() }];
if (facilityId) {
  await goto(`/facility/${facilityId}/overview`);
  surfaces.push({ path: `/facility/${facilityId}/overview`, demos: await readMenu() });
} else {
  console.log("no facility linked on the home page — facility demos skipped");
}
// Last: a landing demo signs the session out, so nothing can follow it.
surfaces.push(landing);

const where = new Map();
for (const surface of surfaces) {
  for (const demo of surface.demos) if (!where.has(demo.id)) where.set(demo.id, { ...demo, surface });
}
const missing = only.filter((id) => !where.has(id));
if (missing.length) console.log(`not offered by any surface: ${missing.join(", ")}`);
const queue = (only.length ? only.filter((id) => where.has(id)) : [...where.keys()])
  .map((id) => where.get(id))
  .sort((a, b) => surfaces.indexOf(a.surface) - surfaces.indexOf(b.surface));
console.log(`running ${queue.length} demo(s): ${queue.map((d) => d.id).join(", ")}\n`);

const results = [];
for (const demo of queue) {
  notes.length = 0;
  await goto(demo.surface.path, demo.surface.signedOut);
  await readMenu(); // re-render, so the numbering matches what we type
  for (const digit of demo.key) await page.keyboard.press(digit);
  await page.waitForTimeout(3500); // digits buffer for 650ms, then it lands

  const armed = await tabText();
  const total = Number((armed.match(/\d+\/(\d+)/) || [])[1] || 0);
  if (!total) {
    console.log(`### ${demo.id} — never armed. ${notes.slice(-2).join(" | ")}`);
    results.push({ id: demo.id, total: 0, failures: [{ step: 0, why: "never armed" }] });
    continue;
  }
  console.log(`### ${demo.id} — ${total} steps, landed ${new URL(page.url()).pathname}`);

  const failures = [];
  for (let guard = 0; guard < total * 2 + 6; guard++) {
    const at = await stepOf();
    if (!at || at > total) break; // finished: the dock has gone idle
    await page.keyboard.press(".");
    await page.waitForTimeout(STEP_MS);
    const why = await failure();
    if (why) {
      failures.push({ step: at, why });
      console.log(`   ✘ step ${at}: ${why.slice(0, 120)}`);
      await page.keyboard.press("."); // the driver's own skip-the-stuck-step
      await page.waitForTimeout(1200);
    }
    if (/— done/.test(await tabText())) break;
  }
  const ran = total - failures.length;
  console.log(failures.length ? `   ${ran}/${total} steps ran` : `   ✔ all ${total} steps ran`);
  results.push({ id: demo.id, total, failures });
}

const broken = results.filter((r) => r.failures.length);
console.log(`\n${results.length - broken.length}/${results.length} demos clean`);
for (const r of broken) console.log(`  ${r.id}: ${r.failures.map((f) => `step ${f.step}`).join(", ")}`);
await browser.close();
process.exit(broken.length ? 1 : 0);
