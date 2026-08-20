/** Executing one step against the live DOM. */
import { resolve, describe } from "./resolve";
import { spotlight } from "./overlay";
import { expand } from "./tokens";
import type { Step, Target, WaitFor } from "./types";

const KEYSTROKE_MS = 45;
const SETTLE_MS = 260;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** React tracks its own value on the node, so a plain `el.value =` is ignored. */
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter ? setter.call(el, value) : (el.value = value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Radix tabs, selects and dropdowns open on pointerdown, not click, so a bare
 * el.click() silently does nothing. Play the whole gesture instead.
 */
function realClick(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const opts = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window } as const;
  el.dispatchEvent(new PointerEvent("pointerover", { ...opts, pointerId: 1, isPrimary: true }));
  el.dispatchEvent(new PointerEvent("pointerenter", { ...opts, pointerId: 1, isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mouseover", opts));
  el.dispatchEvent(new PointerEvent("pointerdown", { ...opts, pointerId: 1, isPrimary: true, button: 0, buttons: 1 }));
  el.dispatchEvent(new MouseEvent("mousedown", { ...opts, button: 0, buttons: 1 }));
  try {
    el.focus({ preventScroll: true });
  } catch {
    /* not focusable */
  }
  el.dispatchEvent(new PointerEvent("pointerup", { ...opts, pointerId: 1, isPrimary: true, button: 0 }));
  el.dispatchEvent(new MouseEvent("mouseup", { ...opts, button: 0 }));
  el.click();
}

/**
 * Wait briefly for a target instead of failing on the first look — dialogs
 * animate in, lists refetch, and a live demo shouldn't trip over that.
 */
const OPTIONAL_MS = 1500;

async function need(target: Target, timeout = 6000): Promise<HTMLElement> {
  const started = Date.now();
  for (;;) {
    const el = resolve(target);
    if (el) return el;
    if (Date.now() - started > timeout) break;
    await sleep(150);
  }
  throw new Error(`could not find ${describe(target)}`);
}

async function focus(el: HTMLElement) {
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  await sleep(180);
  spotlight(el);
  await sleep(200);
}

async function waitUntil(check: () => boolean, timeout: number) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (check()) return true;
    await sleep(120);
  }
  return false;
}

async function doWaitFor(w: WaitFor) {
  if (typeof w === "number") return sleep(w);
  const timeout = w.timeout ?? 15000;
  if (w.selector) {
    const ok = await waitUntil(() => !!document.querySelector(w.selector!), timeout);
    if (!ok) throw new Error(`timed out waiting for selector ${w.selector}`);
  }
  if (w.heading) {
    const ok = await waitUntil(() => !!resolve({ role: "heading", name: w.heading }), timeout);
    if (!ok) throw new Error(`timed out waiting for heading "${w.heading}"`);
  }
  if (w.text) {
    const ok = await waitUntil(() => !!resolve({ text: w.text }), timeout);
    if (!ok) throw new Error(`timed out waiting for text "${w.text}"`);
  }
}

export async function execute(step: Step): Promise<void> {
  // An optional step gets one quick look rather than the full retry budget.
  const findMs = step.optional ? OPTIONAL_MS : undefined;

  // The nav walk needs labels, and a collapsed sidebar shows only icons.
  if (step.ensureSidebar !== undefined) {
    const want = step.ensureSidebar === "expanded";
    const side = document.querySelector('[data-sidebar="sidebar"]');
    const isExpanded = !!side && side.getBoundingClientRect().width > 120;
    if (isExpanded !== want) {
      const toggle =
        document.querySelector<HTMLElement>('[data-sidebar="rail"]') ||
        document.querySelector<HTMLElement>('[aria-label="Toggle Sidebar"]');
      if (toggle) {
        realClick(toggle);
        await sleep(900);
      }
    }
    return;
  }

  // Clicking an already-open group would close it, so check before acting.
  if (step.ensureNavGroup !== undefined) {
    const side = document.querySelector('[data-sidebar="sidebar"]');
    const want = step.ensureNavGroup.toLowerCase();
    const btn = side
      ? [...side.querySelectorAll<HTMLElement>("button")].find(
          (b) => (b.innerText || "").trim().toLowerCase() === want,
        )
      : undefined;
    if (!btn) throw new Error(`no nav group "${step.ensureNavGroup}"`);
    await focus(btn);
    if (btn.getAttribute("aria-expanded") !== "true") {
      realClick(btn);
      await sleep(800);
    }
    return;
  }

  if (step.goto !== undefined) {
    // Full navigation keeps demo state honest across the router; the driver
    // restores its position from localStorage on the way back up.
    window.location.assign(await expand(step.goto));
    return;
  }

  if (step.back) {
    // Return via history so pages reached through search/verify params come back
    // intact. Like `goto`, hand back at once so the step index advances before
    // any reload unloads us; the driver resumes from localStorage on the way up.
    window.history.back();
    return;
  }

  if (step.click !== undefined) {
    const el = await need(step.click, findMs);
    await focus(el);
    realClick(el);
    await sleep(SETTLE_MS);
    return;
  }

  if (step.type !== undefined || step.fill !== undefined) {
    const spec = (step.type ?? step.fill)!;
    const el = (await need(spec, findMs)) as HTMLInputElement;
    const text = await expand(spec.text);
    await focus(el);
    el.focus();
    setNativeValue(el, "");
    if (step.fill !== undefined) {
      setNativeValue(el, text);
    } else {
      for (const ch of text) {
        setNativeValue(el, el.value + ch);
        await sleep(KEYSTROKE_MS);
      }
    }
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(SETTLE_MS);
    return;
  }

  if (step.select !== undefined) {
    const el = (await need(step.select, findMs)) as HTMLSelectElement;
    await focus(el);
    el.value = step.select.option;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(SETTLE_MS);
    return;
  }

  if (step.check !== undefined || step.uncheck !== undefined) {
    const want = step.check !== undefined;
    const el = (await need((want ? step.check : step.uncheck)!, findMs)) as HTMLInputElement;
    await focus(el);
    const isOn = el.checked || el.getAttribute("aria-checked") === "true";
    if (isOn !== want) realClick(el);
    await sleep(SETTLE_MS);
    return;
  }

  if (step.hover !== undefined) {
    const el = await need(step.hover, findMs);
    await focus(el);
    for (const type of ["pointerover", "mouseover", "mouseenter"]) {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }
    await sleep(SETTLE_MS);
    return;
  }

  if (step.press !== undefined) {
    const key = typeof step.press === "string" ? step.press : step.press.key;
    let el = (document.activeElement as HTMLElement | null) ?? document.body;
    if (typeof step.press !== "string") {
      el = await need(step.press, findMs);
      await focus(el);
      el.focus();
    }
    const init = { key, bubbles: true, cancelable: true };
    (el || document.body).dispatchEvent(new KeyboardEvent("keydown", init));
    (el || document.body).dispatchEvent(new KeyboardEvent("keyup", init));
    await sleep(SETTLE_MS);
    return;
  }

  if (step.waitFor !== undefined) {
    spotlight(null);
    await doWaitFor(step.waitFor);
    return;
  }

  if (step.scroll !== undefined) {
    if (step.scroll === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else if (step.scroll === "bottom") window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    else (await need(step.scroll, findMs)).scrollIntoView({ block: "center", behavior: "smooth" });
    await sleep(SETTLE_MS);
    return;
  }

  throw new Error(`unknown step: ${JSON.stringify(step)}`);
}

/** What the next step will act on, so it can be lit up before it fires. */
export function targetOf(step: Step): Target | null {
  const t =
    step.click ?? step.type ?? step.fill ?? step.select ?? step.check ?? step.uncheck ?? step.hover ?? undefined;
  if (t !== undefined) return t as Target;
  if (step.press !== undefined && typeof step.press !== "string") return step.press as Target;
  if (step.scroll !== undefined && step.scroll !== "top" && step.scroll !== "bottom") return step.scroll;
  return null;
}
