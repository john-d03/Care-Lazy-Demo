/**
 * The bottom-right dock — the plugin's entire UI surface.
 *
 * Bottom row:  [ ● 3/12  Staff login ]
 * The menu opens upward out of that tab. Failures just shake it.
 */
import type { Scenario } from "./types";

const ID = "care-lazydemo-dock";
const ACCENT = "#31c48d";
const WARN = "#fbbf24";

const CSS = `
#${ID} { position: fixed; left: 14px; bottom: 14px; z-index: 2147483600;
  font-family: ui-sans-serif, -apple-system, "Segoe UI", Roboto, sans-serif;
  display: flex; flex-direction: column; align-items: flex-start; gap: 7px;
  max-height: calc(100vh - 28px); }

#${ID} .cd-bar { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }

#${ID} .cd-tab { display: flex; align-items: center; gap: 9px; cursor: pointer;
  background: rgba(9,14,26,.96); backdrop-filter: blur(12px);
  color: #fff; border: 1px solid rgba(13,159,110,.35); border-radius: 999px; padding: 9px 18px;
  font-weight: 600; font-size: 13.5px; line-height: 1;
  letter-spacing: .02em; opacity: .75;
  box-shadow: 0 2px 14px rgba(0,0,0,.4);
  transition: opacity .18s, box-shadow .18s; }
#${ID} .cd-tab:hover { opacity: 1; box-shadow: 0 4px 22px rgba(0,0,0,.55); }
#${ID}.running .cd-tab, #${ID}.panel .cd-tab { opacity: 1; box-shadow: 0 4px 22px rgba(0,0,0,.55); }

#${ID} .cd-dot { width: 7px; height: 7px; border-radius: 50%; background: #4d6585; flex: none; }
#${ID}.running .cd-dot { background: #31c48d; box-shadow: 0 0 8px #31c48d; }

#${ID} .cd-name { color: rgba(255,255,255,.9); font-weight: 500; max-width: 210px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* A failed step shakes the tab — that is the whole error signal. */
@keyframes cd-shake {
  10%, 90% { transform: translateX(-2px); }
  20%, 80% { transform: translateX(3px); }
  30%, 50%, 70% { transform: translateX(-5px); }
  40%, 60% { transform: translateX(5px); }
}
#${ID}.err .cd-tab { animation: cd-shake .5s cubic-bezier(.36,.07,.19,.97);
  border-color: ${WARN}; opacity: 1; }
#${ID}.err .cd-dot { background: ${WARN}; box-shadow: 0 0 8px ${WARN}; }

#${ID} .cd-info { display: none; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 50%; cursor: pointer; flex: none;
  background: ${WARN}; color: #000; font-size: 13px; font-weight: 700; border: none;
  box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: transform .15s; }
#${ID}.err .cd-info { display: flex; }
#${ID} .cd-info:hover { transform: scale(1.12); }

#${ID} .cd-err-popup { display: none; position: absolute; bottom: calc(100% + 8px); left: 0;
  background: #1a0a00; color: #fef3c7; border: 1px solid ${WARN}; border-radius: 8px;
  padding: 9px 12px; font-size: 11.5px; line-height: 1.5; max-width: 320px;
  word-break: break-word; box-shadow: 0 8px 24px rgba(0,0,0,.5); white-space: pre-wrap; }
#${ID}.errpop .cd-err-popup { display: block; }

#${ID} .cd-panel { display: none; width: 340px; max-width: calc(100vw - 28px);
  background: rgba(9,14,26,.96); color: #e6edf7; border: 1px solid rgba(13,159,110,.35);
  border-radius: 12px; padding: 10px 11px; box-shadow: 0 22px 60px rgba(0,0,0,.6);
  backdrop-filter: blur(12px); }
#${ID}.panel .cd-panel { display: block; }
#${ID} h2 { margin: 0 0 8px; font-size: 11px; letter-spacing: .06em; color: #31c48d;
  text-transform: uppercase; font-weight: 700; }

/* Dense rows inside the box — the list is expected to get long. */
#${ID} .cd-list { max-height: 46vh; overflow-y: auto; margin: 0 -3px; padding: 0 3px; }
#${ID} .cd-list::-webkit-scrollbar { width: 7px; }
#${ID} .cd-list::-webkit-scrollbar-thumb { background: rgba(13,159,110,.35); border-radius: 4px; }
#${ID} .cd-row { display: flex; width: 100%; gap: 8px; align-items: center; text-align: left;
  background: transparent; border: 1px solid transparent; color: #e6edf7;
  border-radius: 7px; padding: 5px 8px; cursor: pointer; font: inherit; line-height: 1.3; }
#${ID} .cd-row:hover { background: rgba(13,159,110,.18); border-color: rgba(49,196,141,.55); }
#${ID} .cd-row .cd-key { color: #4d6585; font-weight: 700; font-size: 10.5px;
  min-width: 15px; flex: none; }
#${ID} .cd-row .cd-nm { font-weight: 600; font-size: 12.5px; white-space: nowrap; }
#${ID} .cd-row .cd-ds { color: #7d8ea6; font-size: 11px; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; flex: 1; }
#${ID} .cd-row .cd-badge { color: #04121a; background: ${ACCENT}; font-size: 9px;
  font-weight: 700; border-radius: 4px; padding: 1px 4px; flex: none; }

#${ID} .cd-foot { margin-top: 8px; padding-top: 7px; border-top: 1px solid rgba(49,196,141,.2);
  color: rgba(255,255,255,.6); font-size: 10.5px; line-height: 1.85; }
#${ID} .cd-foot b { color: #31c48d; font-weight: 700; }
#${ID} textarea { width: 100%; height: 74px; margin-top: 7px; background: #060b16; color: #cfe0f5;
  border: 1px solid rgba(13,159,110,.25); border-radius: 7px; padding: 7px; font-size: 10.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; display: none; }
#${ID}.paste textarea { display: block; }
`;

type MenuData = {
  scenarios: Scenario[];
  autoId: string | null;
  running: boolean;
  onPick: (id: string) => void;
  onPaste: (json: string) => void;
};

let host: HTMLElement | null = null;
let panel: HTMLElement;
let countEl: HTMLElement;
let nameEl: HTMLElement;
let infoBtn: HTMLButtonElement;
let errPopup: HTMLElement;
let getMenu: (() => MenuData) | null = null;
let menuOpen = false;
let shakeTimer: number | undefined;

function ensure() {
  if (host && document.body.contains(host)) return;
  host = document.createElement("div");
  host.id = ID;

  const style = document.createElement("style");
  style.textContent = CSS;

  panel = document.createElement("div");
  panel.className = "cd-panel";

  const bar = document.createElement("div");
  bar.className = "cd-bar";

  const tab = document.createElement("div");
  tab.className = "cd-tab";
  const dot = document.createElement("span");
  dot.className = "cd-dot";
  countEl = document.createElement("span");
  nameEl = document.createElement("span");
  nameEl.className = "cd-name";
  tab.append(dot, countEl, nameEl);
  tab.onclick = () => toggleMenu();

  errPopup = document.createElement("div");
  errPopup.className = "cd-err-popup";

  infoBtn = document.createElement("button");
  infoBtn.className = "cd-info";
  infoBtn.textContent = "ⓘ";
  infoBtn.title = "Show error details";
  infoBtn.onclick = (e) => {
    e.stopPropagation();
    host!.classList.toggle("errpop");
  };

  bar.append(tab, infoBtn, errPopup);
  host.append(style, panel, bar);
  document.body.appendChild(host);
  setIdle();
}

export function bindMenu(source: () => MenuData) {
  getMenu = source;
}

export function setIdle(label = "Demos") {
  ensure();
  host!.classList.remove("running");
  countEl.textContent = label;
  nameEl.textContent = "";
}

export function setProgress(step: number, total: number, name: string) {
  ensure();
  host!.classList.add("running");
  countEl.textContent = `${step}/${total}`;
  nameEl.textContent = name;
}

/** Shake the tab and optionally surface an error message via the ⓘ button. */
export function shake(message?: string) {
  ensure();
  host!.classList.remove("err", "errpop");
  if (message === undefined) return; // called to just clear the error state
  void host!.offsetWidth; // restart the animation on repeat failures
  host!.classList.add("err");
  if (message) errPopup.textContent = message;
  infoBtn.style.display = message ? "" : "none";
  window.clearTimeout(shakeTimer);
  shakeTimer = window.setTimeout(() => host!.classList.remove("err", "errpop"), 8000);
}

export function isMenuOpen() {
  return menuOpen;
}

export function isPanelOpen() {
  return menuOpen;
}

export function closeMenu() {
  toggleMenu(false);
}

export function togglePaste() {
  ensure();
  host!.classList.toggle("paste");
  host!.querySelector("textarea")?.focus();
}

export function toggleMenu(force?: boolean) {
  ensure();
  menuOpen = force ?? !menuOpen;
  host!.classList.toggle("panel", menuOpen);
  if (!menuOpen) host!.classList.remove("paste");
  else renderMenu();
}

export function menuScenarios(): Scenario[] {
  return getMenu ? getMenu().scenarios : [];
}

function renderMenu() {
  if (!getMenu) return;
  const { scenarios, autoId, running, onPick, onPaste } = getMenu();
  panel.innerHTML = "";

  const h = document.createElement("h2");
  h.textContent = running ? "Demo running" : "CARE demos";
  panel.appendChild(h);

  if (!running && !autoId) {
    const empty = document.createElement("p");
    empty.style.cssText = "margin:0 0 8px;font-size:11.5px;color:rgba(255,255,255,.45);";
    empty.textContent = "No active demo available";
    panel.appendChild(empty);
  }

  const list = document.createElement("div");
  list.className = "cd-list";
  scenarios.forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "cd-row";
    // The id, so automation can pick a demo without matching on its label.
    row.dataset.demoId = s.id;
    const key = document.createElement("span");
    key.className = "cd-key";
    key.textContent = String(i + 1);
    const nm = document.createElement("span");
    nm.className = "cd-nm";
    nm.textContent = s.name;
    row.append(key, nm);
    if (s.id === autoId) {
      const badge = document.createElement("span");
      badge.className = "cd-badge";
      badge.textContent = "⌘D";
      row.appendChild(badge);
    }
    row.onclick = () => {
      toggleMenu(false);
      onPick(s.id);
    };
    list.appendChild(row);
  });
  panel.appendChild(list);

  const foot = document.createElement("div");
  foot.className = "cd-foot";
  foot.innerHTML = `<b>.</b>/<b>→</b> next &nbsp; <b>,</b>/<b>←</b> back &nbsp; <b>⌘D</b> this page &nbsp; <b>Esc</b> stop<br>
    <b>⌘1–0</b> auto-play by number &nbsp; <b>P</b> paste JSON`;
  panel.appendChild(foot);

  const paste = document.createElement("textarea");
  paste.placeholder = '[{"id":"x","name":"My demo","match":["/patients"],"steps":[]}]';
  paste.value = localStorage.getItem("care_lazydemo_custom") || "";
  paste.onchange = () => {
    onPaste(paste.value);
    renderMenu();
  };
  panel.appendChild(paste);
}

export function mount() {
  ensure();
}
