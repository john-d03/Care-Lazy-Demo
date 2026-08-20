/** The spotlight ring. All other chrome lives in the dock. */
const ROOT_ID = "care-lazydemo-overlay";
const DIM = 0.1; // 10% dim over the rest of the page
const ACCENT = "#22d3ee";

const CSS = `
#${ROOT_ID}, #${ROOT_ID} * { pointer-events: none; box-sizing: border-box; }
#${ROOT_ID} { position: fixed; inset: 0; z-index: 2147483000; }
#${ROOT_ID} .cd-spot { position: fixed; border-radius: 10px; border: 2px solid ${ACCENT};
  box-shadow: 0 0 0 9999px rgba(2, 6, 23, ${DIM}), 0 0 18px ${ACCENT};
  transition: left .34s cubic-bezier(.4,0,.2,1), top .34s cubic-bezier(.4,0,.2,1),
    width .34s cubic-bezier(.4,0,.2,1), height .34s cubic-bezier(.4,0,.2,1), opacity .2s; opacity: 0; }
#${ROOT_ID} .cd-spot.on { opacity: 1; }
/* While tracking the same element (scroll/resize) the box stays glued, no lag. */
#${ROOT_ID} .cd-spot.cd-glued { transition: opacity .2s; }
/* On navigation the box must vanish instantly, no fade. */
#${ROOT_ID} .cd-spot.cd-hidden { transition: none; opacity: 0; }
`;

let root: HTMLElement | null = null;
let spot: HTMLElement;
let tracked: HTMLElement | null = null;

function ensure() {
  if (root && document.body.contains(root)) return;
  root = document.createElement("div");
  root.id = ROOT_ID;
  const style = document.createElement("style");
  style.textContent = CSS;
  spot = document.createElement("div");
  spot.className = "cd-spot";
  root.append(style, spot);
  document.body.appendChild(root);

  const reposition = () => tracked && spotlight(tracked);
  window.addEventListener("scroll", reposition, true);
  window.addEventListener("resize", reposition);
  installNavHide();
}

/**
 * Kill the spotlight the instant the route changes so it never lingers on a
 * page that's already gone. raviger navigates via the History API, so we watch
 * both popstate and push/replaceState.
 */
let navHooked = false;
function installNavHide() {
  if (navHooked) return;
  navHooked = true;
  const hide = () => spotlight(null);
  window.addEventListener("popstate", hide);
  (["pushState", "replaceState"] as const).forEach((name) => {
    const orig = history[name];
    history[name] = function (this: History, ...args: Parameters<typeof orig>) {
      hide();
      return orig.apply(this, args);
    };
  });
}

export function spotlight(el: HTMLElement | null) {
  ensure();
  // Slide only when moving to a new target; glue (no transition) while the same
  // element is re-tracked during scroll/resize, so the box never trails behind.
  const sameTarget = el !== null && el === tracked;
  tracked = el;
  if (!el) {
    spot.classList.remove("on");
    spot.classList.add("cd-hidden");
    return;
  }
  const r = el.getBoundingClientRect();
  const pad = 5;
  spot.classList.remove("cd-hidden");
  spot.classList.toggle("cd-glued", sameTarget);
  spot.style.left = `${r.left - pad}px`;
  spot.style.top = `${r.top - pad}px`;
  spot.style.width = `${r.width + pad * 2}px`;
  spot.style.height = `${r.height + pad * 2}px`;
  spot.classList.add("on");
}
