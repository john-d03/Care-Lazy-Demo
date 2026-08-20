/**
 * Runtime tokens for scenarios.
 *
 *   {{facilityId}}  the facility in the URL, or the first one linked on screen
 *   {{orgId}}       likewise for organizations
 *   {{n}}           a short number, fresh per run, so create-flows can be
 *                   demoed repeatedly without colliding with the last run
 *   {{firstName}} {{lastName}} {{fullName}} {{phone}} {{address}} {{email}}
 *                   random person data, stable within a run and regenerated
 *                   on each new run, so a value typed early matches a later
 *                   click or wait-for check
 *   {{daysAgo:N}}   a calendar date N days back, as yyyy-MM-dd — the shape
 *                   react-day-picker stamps on each day cell as data-day
 *
 * Ids are read from the DOM rather than the API: CARE talks to a different
 * origin in dev, so a same-origin fetch would just return index.html.
 * When an id isn't on screen yet the driver hops to a page that lists them.
 */
const RUN_KEY = "care_lazydemo_run_n";
const RUN_DATA_KEY = "care_lazydemo_run_data";
const CACHE = { facilityId: "care_lazydemo_facility_id", orgId: "care_lazydemo_org_id" };

const FIRST_NAMES = [
  "Aarav", "Diya", "Ishaan", "Ananya", "Kabir", "Meera", "Rohan", "Saanvi",
  "Vikram", "Priya", "Arjun", "Nisha", "Karan", "Riya", "Aditya", "Tara",
];
const LAST_NAMES = [
  "Sharma", "Patel", "Nair", "Reddy", "Iyer", "Singh", "Menon", "Gupta",
  "Rao", "Das", "Kapoor", "Bose", "Pillai", "Verma", "Joshi", "Kurup",
];
const STREETS = [
  "MG Road", "Church Street", "Marine Drive", "Residency Road", "Brigade Road",
  "Palace Cross", "Lake View", "Rose Garden", "Hill Top", "Park Avenue",
];
const CITIES = [
  "Kochi", "Bengaluru", "Chennai", "Hyderabad", "Pune", "Kozhikode",
  "Thrissur", "Mysuru", "Coimbatore", "Mangaluru",
];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

interface RunData {
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  address: string;
  email: string;
  suffix: string;
  locSuffix: string;
  digit: string;
}

function generateRunData(): RunData {
  const firstName = pick(FIRST_NAMES);
  const lastName = pick(LAST_NAMES);
  const phone = `${pick(["6", "7", "8", "9"])}${String(Math.floor(Math.random() * 900_000_000) + 100_000_000)}`;
  const doorNo = Math.floor(Math.random() * 400) + 1;
  const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const digit = String(Math.floor(Math.random() * 10));
  const letter2 = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const digit2 = String(Math.floor(Math.random() * 10));
  return {
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    phone,
    address: `${doorNo}, ${pick(STREETS)}, ${pick(CITIES)}`,
    email: `${firstName}.${lastName}${Math.floor(Math.random() * 900) + 100}@example.com`.toLowerCase(),
    suffix: `${letter}${digit}`,
    locSuffix: `${letter2}${digit2}`,
    digit: String(Math.floor(Math.random() * 10)),
  };
}

/** Stable across a run, so a name typed early matches a click later. */
export function runData(): RunData {
  const raw = sessionStorage.getItem(RUN_DATA_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as RunData;
    } catch {
      /* fall through and regenerate */
    }
  }
  const data = generateRunData();
  sessionStorage.setItem(RUN_DATA_KEY, JSON.stringify(data));
  return data;
}

/** Where to go when an id can't be resolved from the current page. */
export const FALLBACK_PAGE: Record<string, string> = {
  facilityId: "/",
  orgId: "/organization",
};

function lookup(kind: "facilityId" | "orgId"): string | null {
  const segment = kind === "facilityId" ? "facility" : "organization";
  const rx = new RegExp(`/${segment}/([0-9a-f-]{8,})`, "i");

  const fromUrl = window.location.pathname.match(rx)?.[1];
  if (fromUrl) {
    sessionStorage.setItem(CACHE[kind], fromUrl);
    return fromUrl;
  }

  const link = [...document.querySelectorAll<HTMLAnchorElement>(`a[href*="/${segment}/"]`)]
    .map((a) => a.getAttribute("href")?.match(rx)?.[1])
    .find(Boolean);
  if (link) {
    sessionStorage.setItem(CACHE[kind], link);
    return link;
  }

  return sessionStorage.getItem(CACHE[kind]);
}

/** Stable across a run, so a name typed in step 2 matches a click in step 9. */
export function runNumber(): string {
  let n = sessionStorage.getItem(RUN_KEY);
  if (!n) {
    n = String(Math.floor(Math.random() * 900) + 100);
    sessionStorage.setItem(RUN_KEY, n);
  }
  return n;
}

export function newRunNumber() {
  sessionStorage.removeItem(RUN_KEY);
  sessionStorage.removeItem(RUN_DATA_KEY);
  return runNumber();
}

const DATA_TOKENS = ["firstName", "lastName", "fullName", "phone", "address", "email", "suffix", "locSuffix", "digit"] as const;

function applyDataTokens(value: string): string {
  if (!DATA_TOKENS.some((t) => value.includes(`{{${t}}}`))) return value;
  const data = runData();
  let out = value;
  for (const token of DATA_TOKENS) {
    out = out.split(`{{${token}}}`).join(data[token]);
  }
  return out;
}

/**
 * Dates relative to today, for pickers that key their cells off a calendar date.
 * Built from the local date rather than toISOString(), which would hand back the
 * UTC day and slide the pick by one on either side of midnight.
 */
function applyDateTokens(value: string): string {
  return value.replace(/\{\{daysAgo:(\d+)\}\}/g, (_, days: string) => {
    const d = new Date();
    d.setDate(d.getDate() - Number(days));
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
}

/** Everything that resolves without reading the DOM: person data, dates, {{n}}. */
function applyRunTokens(value: string): string {
  return applyDateTokens(applyDataTokens(value)).replace(/\{\{n\}\}/g, runNumber());
}

export function hasToken(value: string): boolean {
  return /\{\{(n|facilityId|orgId|firstName|lastName|fullName|phone|address|email|suffix|locSuffix|digit|daysAgo:\d+)\}\}/.test(
    value,
  );
}

/** Expands run-scoped tokens (number, random data, dates) but not DOM-resolved ids. */
export function expandLabel(value: string): string {
  return applyRunTokens(value);
}

/** Substitutes tokens; throws if an id isn't available anywhere. */
export function expand(value: string): string {
  let out = applyRunTokens(value);
  for (const kind of ["facilityId", "orgId"] as const) {
    if (!out.includes(`{{${kind}}}`)) continue;
    const id = lookup(kind);
    if (!id) throw new Error(`no ${kind} available`);
    out = out.split(`{{${kind}}}`).join(id);
  }
  return out;
}

/** Landing resolution: either a concrete path, or a page to hop to first. */
export function resolveLanding(raw: string): { target?: string; hopTo?: string } {
  let out = applyRunTokens(raw);
  for (const kind of ["facilityId", "orgId"] as const) {
    if (!out.includes(`{{${kind}}}`)) continue;
    const id = lookup(kind);
    if (!id) return { hopTo: FALLBACK_PAGE[kind] };
    out = out.split(`{{${kind}}}`).join(id);
  }
  return { target: out };
}
