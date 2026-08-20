// Dev runner for the module-federation build.
//
// The federation plugin can't do rollup incremental watch rebuilds
// (ROLLUP_FILE_URL refs are lost), so `vite build --watch` fails after the
// first build. Instead we run a full `vite build` on each change. Both the
// build watcher and the `vite preview` server run as children of this single
// process so killing it (or its terminal) tears everything down — no orphans.
import { spawn } from "node:child_process";
import { watch, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "src");

let building = false;
let queued = false;
let timer = null;
let lastHash = "";

// Hash the whole src tree so we only rebuild on real content changes, not on
// the duplicate/rename events macOS recursive fs.watch tends to emit.
function srcHash() {
  const h = createHash("sha1");
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else {
        h.update(p);
        h.update(readFileSync(p));
      }
    }
  };
  walk(srcDir);
  return h.digest("hex");
}

function build() {
  if (building) {
    queued = true;
    return;
  }
  const hash = srcHash();
  if (hash === lastHash) return; // nothing actually changed
  lastHash = hash;
  building = true;
  const child = spawn("npx", ["vite", "build"], { cwd: root, stdio: "inherit" });
  child.on("exit", () => {
    building = false;
    if (queued) {
      queued = false;
      build();
    }
  });
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(build, 150);
}

// Initial build, then start the preview server as a managed child.
lastHash = srcHash();
const first = spawn("npx", ["vite", "build"], { cwd: root, stdio: "inherit" });
first.on("exit", () => {
  const preview = spawn(
    "npx",
    ["vite", "preview", "--port", "5175", "--strictPort"],
    { cwd: root, stdio: "inherit" },
  );

  const shutdown = () => {
    try {
      preview.kill("SIGTERM");
    } catch {
      /* already gone */
    }
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  preview.on("exit", () => process.exit(0));

  watch(srcDir, { recursive: true }, schedule);
  console.log(`[care_lazydemo_fe] watching ${srcDir} — full rebuild on change`);
});
