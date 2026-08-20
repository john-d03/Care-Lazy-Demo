/** A way to point at an element on screen. A bare string means `{ text }`. */
export type Target =
  | string
  | {
      role?: string;
      name?: string;
      label?: string;
      placeholder?: string;
      text?: string;
      testid?: string;
      css?: string;
      /** 0-based pick when several elements match. Defaults to the first. */
      nth?: number;
      /** Match the whole string instead of a case-insensitive substring. */
      exact?: boolean;
    };

export type TextTarget = Exclude<Target, string> & { text: string };

/** The surface a demo lives on; the dock only lists demos for the current one. */
export type DemoGroup = "landing" | "facilitypage" | "facility" | "admin";

export type WaitFor =
  | number
  | {
      text?: string;
      heading?: string;
      selector?: string;
      timeout?: number;
    };

/** Exactly one action key per step, plus optional pacing. */
export type Step = {
  goto?: string;
  /** Browser back — restores the previous screen without re-deriving its URL. */
  back?: boolean;
  /** A name a `jump`/`branch` can land on; carries no action of its own. */
  label?: string;
  /** Move the cursor to a labelled step unconditionally. */
  jump?: string;
  /** Fork: continue if `whenFound` is on screen, else jump to the `else` label. */
  branch?: { whenFound: Target; else: string };
  click?: Target;
  type?: TextTarget;
  fill?: TextTarget;
  select?: Exclude<Target, string> & { option: string };
  check?: Target;
  uncheck?: Target;
  hover?: Target;
  press?: string | (Exclude<Target, string> & { key: string });
  waitFor?: WaitFor;
  scroll?: "top" | "bottom" | Target;
  /** Put the left nav in a known state before walking it. Idempotent. */
  ensureSidebar?: "expanded" | "collapsed";
  /** Open a collapsible nav group by name, leaving it alone if already open. */
  ensureNavGroup?: string;
  /** Extra milliseconds to linger once the action is done. */
  wait?: number;
  /**
   * Step over instead of failing when the target never shows. For UI that is
   * there or not depending on the user's permissions, the seed data or a
   * screen CARE only sometimes asks for — a patient verification prompt, a
   * dashboard tab with nothing in it.
   */
  optional?: boolean;
};

export type Scenario = {
  id: string;
  name: string;
  description?: string;
  /** Which surface this demo belongs to, so the dock only lists what fits the page. */
  group?: DemoGroup;
  /** Paths this demo belongs to, for the run-this-page shortcut. */
  match?: string[];
  /** Last-resort direct target, loaded only if the nav-click path fails. */
  at?: string;
  /** Context the nav-click path starts from (soft-entered, skipped if already there). */
  navBase?: string;
  /** How many leading `steps` are the left-nav walk; a failure there falls back to `at`. */
  navLen?: number;
  /** Clear the session before landing — for screens CARE hides from a signed-in user. */
  signOut?: boolean;
  /** When several demos match a page, this is the one the shortcut runs. */
  default?: boolean;
  steps: Step[];
};
