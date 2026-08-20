/** Locating elements in the live DOM, mirroring Playwright's targeting vocabulary. */
import { expandLabel } from "./tokens";
import type { Target } from "./types";

const ROLE_SELECTORS: Record<string, string> = {
  button: 'button, [role="button"], input[type="submit"], input[type="button"]',
  textbox:
    'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="hidden"]), textarea, [role="textbox"], [contenteditable="true"]',
  heading: 'h1, h2, h3, h4, h5, h6, [role="heading"]',
  link: 'a[href], [role="link"]',
  checkbox: 'input[type="checkbox"], [role="checkbox"], [role="switch"]',
  radio: 'input[type="radio"], [role="radio"]',
  combobox: 'select, [role="combobox"]',
  option: '[role="option"], option',
  tab: '[role="tab"]',
  menuitem: '[role="menuitem"], [role="menuitemcheckbox"]',
  dialog: '[role="dialog"], dialog',
  listitem: 'li, [role="listitem"]',
  img: 'img, [role="img"]',
  cell: 'td, [role="cell"], [role="gridcell"]',
  row: 'tr, [role="row"]',
};

export function isVisible(el: Element): boolean {
  const he = el as HTMLElement;
  if (!he.getClientRects().length) return false;
  const style = getComputedStyle(he);
  return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
}

/** Close enough to the accessible name for demo purposes. */
export function accessibleName(el: Element): string {
  const aria = el.getAttribute("aria-label");
  if (aria) return aria.trim();

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent || "")
      .join(" ")
      .trim();
    if (parts) return parts;
  }

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    if (el.id) {
      const forLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (forLabel?.textContent?.trim()) return forLabel.textContent.trim();
    }
    const wrapping = el.closest("label");
    if (wrapping?.textContent?.trim()) return wrapping.textContent.trim();
    if ("placeholder" in el && el.placeholder) return el.placeholder.trim();
    if (el.name) return el.name.trim();
  }

  return (el.textContent || "").replace(/\s+/g, " ").trim();
}

function matches(haystack: string, needle: string, exact?: boolean): boolean {
  const h = haystack.replace(/\s+/g, " ").trim();
  const n = expandLabel(needle).replace(/\s+/g, " ").trim();
  return exact ? h === n : h.toLowerCase().includes(n.toLowerCase());
}

/** Drop ancestors when a descendant also matched, so we hit the tightest node. */
function deepest(els: HTMLElement[]): HTMLElement[] {
  return els.filter((el) => !els.some((other) => other !== el && el.contains(other)));
}

export function resolveAll(target: Target): HTMLElement[] {
  const spec = typeof target === "string" ? { text: target } : target;
  const all = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
  let found: HTMLElement[] = [];

  if (spec.css) {
    // Tokens run through selectors too, so a step can point at a computed
    // attribute — a calendar cell's data-day, say.
    found = all(expandLabel(spec.css));
    // A css scope may be narrowed by `name` — handy for sidebars and toolbars
    // where the tag alone is ambiguous. Deliberately not `text`: on a type step
    // that key holds the text to type, not a hint about which element to find.
    if (spec.name) {
      found = found.filter((el) => matches(accessibleName(el), spec.name!, spec.exact));
    }
  } else if (spec.testid) {
    found = all(`[data-testid="${CSS.escape(spec.testid)}"], [data-cy="${CSS.escape(spec.testid)}"]`);
  } else if (spec.role) {
    const sel = ROLE_SELECTORS[spec.role] || `[role="${CSS.escape(spec.role)}"]`;
    found = all(sel);
    // Match the accessible name OR the visible text: CARE sometimes labels a
    // button one way for screen readers and shows another word on screen.
    if (spec.name) {
      found = found.filter(
        (el) =>
          matches(accessibleName(el), spec.name!, spec.exact) ||
          matches(el.textContent || "", spec.name!, spec.exact),
      );
    }
  } else if (spec.label) {
    // Walk labels first, then fall back to anything carrying the name.
    const viaLabel = all("label")
      .filter((l) => matches(l.textContent || "", spec.label!, spec.exact))
      .map((l) => {
        const forId = l.getAttribute("for");
        if (forId) return document.getElementById(forId) as HTMLElement | null;
        return l.querySelector<HTMLElement>("input, textarea, select, [role='textbox'], [contenteditable='true']");
      })
      .filter((el): el is HTMLElement => !!el);
    found = viaLabel.length
      ? viaLabel
      : all(ROLE_SELECTORS.textbox).filter((el) => matches(accessibleName(el), spec.label!, spec.exact));
  } else if (spec.placeholder) {
    found = all("[placeholder]").filter((el) =>
      matches(el.getAttribute("placeholder") || "", spec.placeholder!, spec.exact),
    );
  } else if (spec.text) {
    found = deepest(
      all("body *").filter(
        (el) => el.children.length === 0 || matches(el.textContent || "", spec.text!, spec.exact),
      ),
    ).filter((el) => matches(el.textContent || "", spec.text!, spec.exact));
  }

  return found.filter(isVisible);
}

export function resolve(target: Target): HTMLElement | null {
  const spec = typeof target === "string" ? { text: target } : target;
  const found = resolveAll(target);
  return found[spec.nth ?? 0] ?? null;
}

export function describe(target: Target): string {
  if (typeof target === "string") return `"${target}"`;
  const spec = target as Record<string, unknown>;
  const key = ["css", "testid", "role", "label", "placeholder", "text"].find((k) => spec[k] !== undefined);
  const name = spec.name ? ` "${spec.name}"` : "";
  return key ? `${key}=${String(spec[key])}${name}` : "target";
}
