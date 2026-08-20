/** Global key bindings. Safe to call more than once. */
import { next, back, stop, resume, restart, isRunning, start, autoRunForCurrentPage, installMenuSource } from "./driver";
import * as dock from "./dock";

/**
 * Menu rows are picked by typing their number. Digits buffer briefly so demo 11
 * is reachable, and fire immediately once no longer number could match.
 */
let numberBuffer = "";
let numberTimer: number | undefined;

function pickByNumber(digit: string) {
  const total = dock.menuScenarios().length;
  let candidate = numberBuffer + digit;
  if (Number(candidate) > total) candidate = digit;
  numberBuffer = candidate;
  window.clearTimeout(numberTimer);

  const n = Number(candidate);
  const fire = () => {
    numberBuffer = "";
    const picked = dock.menuScenarios()[n - 1];
    if (picked) {
      dock.closeMenu();
      void start(picked.id);
    }
  };
  if (n < 1) return;
  if (n * 10 > total) fire();
  else numberTimer = window.setTimeout(fire, 650);
}

let installed = false;

export function installDemoDriver() {
  if (installed) return;
  installed = true;
  installMenuSource();

  const onKey = (e: KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey;

    // Cmd+Shift+D — the menu, rising out of the dock. Checked before Cmd+D.
    if (mod && e.shiftKey && e.code === "KeyD") {
      e.preventDefault();
      e.stopPropagation();
      dock.toggleMenu();
      return;
    }

    // Cmd+D — auto-play the demo this page owns through to the last step.
    if (mod && !e.shiftKey && e.code === "KeyD") {
      e.preventDefault();
      e.stopPropagation();
      dock.closeMenu();
      autoRunForCurrentPage();
      return;
    }

    // Cmd+1–9 / Cmd+0 — auto-play scenario N directly (0 = 10th).
    if (mod && /^[0-9]$/.test(e.key)) {
      const n = e.key === "0" ? 10 : Number(e.key);
      const picked = dock.menuScenarios()[n - 1];
      if (picked) {
        e.preventDefault();
        e.stopPropagation();
        dock.closeMenu();
        void start(picked.id, true);
      }
      return;
    }

    // While a panel is up it owns the keyboard.
    if (dock.isPanelOpen()) {
      if (e.key === "Escape") {
        e.preventDefault();
        dock.closeMenu();
      } else if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        pickByNumber(e.key);
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        dock.togglePaste();
      } else if (e.key.toLowerCase() === "r" && isRunning()) {
        e.preventDefault();
        dock.closeMenu();
        restart();
      } else if (e.key.toLowerCase() === "s" && isRunning()) {
        e.preventDefault();
        dock.closeMenu();
        stop();
      }
      return;
    }

    if (!isRunning()) return;

    // Transport controls. While a demo is running these belong to the demo, so
    // they are claimed regardless of focus — Esc first if you need to type.
    if (e.key === "." || e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      void next();
      return;
    }
    if (e.key === "," || e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      back();
      return;
    }
    if (mod && (e.key === "Enter" || e.code === "Enter")) {
      e.preventDefault();
      e.stopPropagation();
      void next();
      return;
    }
    if (mod && (e.key === "Backspace" || e.code === "Backspace")) {
      e.preventDefault();
      e.stopPropagation();
      back();
      return;
    }
    if (e.key === "Escape") stop();
  };

  window.addEventListener("keydown", onKey, true);

  // Any route change — soft (raviger via History API) or hard — folds the menu
  // away, so it never lingers over a page it no longer belongs to.
  let lastPath = location.pathname;
  const onRouteChange = () => {
    if (location.pathname === lastPath) return;
    lastPath = location.pathname;
    dock.closeMenu();
  };
  window.addEventListener("popstate", onRouteChange);
  const wrapHistory = (name: "pushState" | "replaceState") => {
    const original = history[name];
    history[name] = function (this: History, ...args: Parameters<History["pushState"]>) {
      const result = original.apply(this, args);
      onRouteChange();
      return result;
    };
  };
  wrapHistory("pushState");
  wrapHistory("replaceState");

  const boot = () => {
    dock.closeMenu();
    resume();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    setTimeout(boot, 300);
  }
}
