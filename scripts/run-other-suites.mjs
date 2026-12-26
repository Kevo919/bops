// Runs every scripts/test-*.mjs that Fork CI (.github/workflows/fork-ci.yml) doesn't name, one after another, each
// to its end, and says PASS or FAIL for each: one failure never hides another, and a new suite is picked up by
// itself. A suite whose own header says --conditions=react-server gets it.
//
// Usage: node scripts/run-other-suites.mjs [--shard=1/4] [--minutes=6] [--list] [--all] [name ...]
// (--all: the ones Fork CI names too, as on Windows, where nothing else runs them.)
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const [at, of] = (arg("shard") ?? "1/1").split("/").map(Number);
const limit = Number(arg("minutes") ?? 6) * 60_000;
const TAIL = 40;

const ci = readFileSync(join(root, ".github/workflows/fork-ci.yml"), "utf8");
const named = new Set([...ci.matchAll(/scripts\/(test-[\w-]+\.mjs)/g)].map((m) => m[1]));
const all = readdirSync(join(root, "scripts")).filter((f) => /^test-.*\.mjs$/.test(f)).sort();
const suites = (only.length ? all.filter((f) => only.some((o) => basename(f, ".mjs") === o || f === o)) : all.filter((f) => process.argv.includes("--all") || !named.has(f))).filter((_, i) => i % of === at - 1);
if (process.argv.includes("--list")) {
  console.log(suites.join("\n"));
  process.exit(0);
}

/** Whether a suite's own header asks for --conditions=react-server ("Usage: node --conditions=react-server …"), not one that says it's not to have it. */
const SERVER_SIDE = new Set(["test-windows-ssh.mjs"]); // (Its header doesn't say.)
const serverSide = (file, head) => SERVER_SIDE.has(file) || ci.includes(`--conditions=react-server scripts/${file}`) || /\bnode (?:--?[\w=-]+ )*--conditions=react-server\b/.test(head);

function run(file) {
  const path = join(root, "scripts", file);
  const flags = serverSide(file, readFileSync(path, "utf8").slice(0, 6000)) ? ["--conditions=react-server"] : [];
  return new Promise((done) => {
    const t0 = Date.now();
    const lines = [];
    let ended = "";
    const child = spawn(process.execPath, [...flags, path], { cwd: root, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" });
    const take = (d) => {
      lines.push(...String(d).split(/\r?\n/));
      if (lines.length > 4000) lines.splice(0, lines.length - 2000);
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    const stop = () => {
      try {
        if (process.platform === "win32") child.kill();
        else process.kill(-child.pid, "SIGKILL");
      } catch {}
    };
    const timer = setTimeout(() => {
      ended = `stopped after ${limit / 60_000} minutes`;
      stop();
    }, limit);
    child.on("close", (code) => {
      clearTimeout(timer);
      stop(); // (Whatever it left running goes with it.)
      done({ file, ok: code === 0 && !ended, secs: Math.round((Date.now() - t0) / 1000), why: ended || `exit ${code}`, lines });
    });
  });
}

/** What a bot's own Linux computer runs (its scripts, its runner, its brains): they need bash, /proc and Unix file rights. Linux runs these suites. */
const LINUX_ONLY = new Set(["test-bops-repo-sh.mjs", "test-bot-env.mjs", "test-brains.mjs", "test-cli-agents.mjs", "test-runner-install.mjs", "test-runner-mode.mjs", "test-vm-identity.mjs"]);

/** These need the test Postgres, which only the Linux run has beside it. */
const NEEDS_POSTGRES = new Set(["test-profiles.mjs", "test-delete-messages-cloud.mjs", "test-your-apps-e2e.mjs"]);

const failed = [];
let skipped = 0;
for (const file of suites) {
  if (process.platform === "win32" && (LINUX_ONLY.has(file) || NEEDS_POSTGRES.has(file))) {
    skipped++;
    console.log(`SKIP  ${file}  (${LINUX_ONLY.has(file) ? "what a bot's Linux computer runs" : "needs the test database"}: tested on Linux)`);
    continue;
  }
  const r = await run(file);
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${file}  ${r.secs}s${r.ok ? "" : `  (${r.why})`}`);
  if (r.ok) continue;
  failed.push(file);
  // The lines that say what failed, then the last of its output.
  const said = r.lines.filter((l) => /\bFAIL\b|not ok|AssertionError|Error:|✗/.test(l)).slice(0, 15);
  const tail = r.lines.filter((l) => l.trim()).slice(-TAIL);
  console.log([...new Set([...said, ...tail])].map((l) => `      ${l.slice(0, 400)}`).join("\n"));
}
console.log(`\n${suites.length - skipped - failed.length} of ${suites.length - skipped} suites passed${skipped ? `, ${skipped} skipped` : ""}${failed.length ? `. Failed: ${failed.join(", ")}` : ""}`);
process.exit(failed.length ? 1 : 0);
