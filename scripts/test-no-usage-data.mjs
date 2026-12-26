// Proof that this copy of Bops sends no usage data, on the real built app: a server started with only the settings a
// fresh install has (nothing here says "no usage data"), a network that writes down every address asked for and lets
// only this computer through, and a real browser window on it.
// - self-hosted: the window opened, every place in Settings looked at, a chat answered by a model on this computer, a
//   routine run and an error in a route. No analytics, error or update address is asked for, by the server or the
//   window, and every address that is asked for has a known reason (KNOWN below);
// - not self-hosted (as the installer leaves it) and signed out: the same on the sign-in screen, usage data is off, and
//   the screen doesn't say it's shared;
// - with BOPS_TELEMETRY=1 the app says it's on, so the check above does see the difference.
// Signed in with Orgo, it's test-analytics.mjs that holds it: nothing sent until it's turned on.
// Needs the production build (`npx next build`) and Playwright's Chromium; nothing leaves this computer.
// Usage: node scripts/test-no-usage-data.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
if (!existsSync(join(root, ".next", "BUILD_ID"))) {
  console.error("No production build: run `npx next build` first.");
  process.exit(1);
}
const { chromium } = await import("playwright");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Where usage counts, errors and new versions of the original would go, and the usage counts of the libraries in it. */
const MAKER = /(^|\.)(posthog\.com|sentry\.io|segment\.(io|com)|mixpanel\.com|amplitude\.com|google-analytics\.com|googletagmanager\.com|datadoghq\.com|vercel-insights\.com|telemetry\.nextjs\.org|telemetry\.composio\.dev|bops\.bot)$/i;
/** Every other address this copy may ask for by itself, and why. */
const KNOWN = [
  [/^www\.orgo\.ai$/, "Orgo, which runs the bots' computers and the sign in"],
  [/^bops\.orgo\.ai$/, "Bops Cloud, asked only when Bops isn't self-hosted"],
  [/^api\.github\.com$/, "where Codex, which runs the bots' jobs on a PC or Mac, is downloaded from when it isn't there"],
  [/^backend\.composio\.dev$/, "the apps you connect, with your own Composio key"],
  [/^logos\.composio\.dev$/, "the pictures of the apps you can connect"],
  [/^registry\.npmjs\.org$/, "the newest version of the agents you run (Claude Code, Codex)"],
];
const local = (h) => !h || h === "localhost" || h === "::1" || h === "0.0.0.0" || /^127\./.test(h);

let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}\n     ${String(e?.message ?? e).split("\n").slice(0, 14).join("\n     ")}`);
  }
}
const listen = (server) => new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server.address().port)));

// ---- on this computer: a made-up Orgo, and a model that answers every chat the same ------------------------------------
const orgo = createServer((req, res) => {
  const j = (x, s = 200) => (res.writeHead(s, { "content-type": "application/json" }), res.end(JSON.stringify(x)));
  req.resume();
  req.on("end", () => {
    const p = (req.url ?? "").split("?")[0];
    if (p === "/api/user/profile") return j({ id: "u_quiet", email: "ava@example.test", full_name: "Ava Reed" });
    if (p === "/api/cli/auth/start") return j({ device_code: "dev_fake", user_code: "ABCD-EFGH", verification_uri: "http://127.0.0.1/cli/approve", interval_seconds: 1, expires_in_seconds: 600 });
    if (p === "/api/cli/auth/poll") return j({ status: "approved", api_key: "sk_orgo_fake_quiet", user: { id: "u_quiet", email: "ava@example.test" } });
    if (p === "/api/secrets" && req.method === "GET") return j({ secrets: [] });
    if (p === "/api/workspaces") return j([]);
    if (/computers|projects/.test(p) && req.method === "GET") return j({ computers: [], projects: [] });
    return j({ error: "made-up orgo: not here" }, 404);
  });
});
const orgoPort = await listen(orgo);
const ANSWER = "Hello from the model on this computer.";
let asked = 0;
const model = createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    if (!req.url?.endsWith("/chat/completions")) return res.writeHead(404).end();
    asked++;
    const body = JSON.parse(raw || "{}");
    const base = { id: "chatcmpl_1", created: 1, model: body.model };
    if (!body.stream) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ...base, object: "chat.completion", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: ANSWER } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }));
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    const say = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
    say({ role: "assistant", content: ANSWER });
    say({}, "stop");
    res.end("data: [DONE]\n\n");
  });
});
const modelPort = await listen(model);

const browser = await chromium.launch();

/** Bops started in a folder of its own with `settings`; `asks()` is every address its server and window asked for so far. */
async function start(settings, state) {
  const dir = mkdtempSync(join(tmpdir(), "bops-quiet-"));
  for (const name of readdirSync(root)) if (name !== ".data" && !name.startsWith(".env") && name !== ".git") symlinkSync(join(root, name), join(dir, name), process.platform === "win32" ? "junction" : undefined);
  mkdirSync(join(dir, "home"));
  if (state) {
    mkdirSync(join(dir, ".data", "users", state.account.user.id), { recursive: true });
    writeFileSync(join(dir, ".data", "users", state.account.user.id, "state.json"), JSON.stringify(state));
  }
  const asksFile = join(dir, "home", "asked.txt");
  writeFileSync(asksFile, "");
  const guard = join(dir, "home", "netguard.cjs");
  // Every connection Node makes goes through here, whichever library makes it: written down, and refused unless it's to this computer.
  writeFileSync(
    guard,
    `const net = require("node:net"), dns = require("node:dns"), fs = require("node:fs");
const local = ${local};
const note = (h) => fs.appendFileSync(${JSON.stringify(asksFile)}, h + "\\n");
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...a) {
  const o = Array.isArray(a[0]) ? a[0][0] : a[0];
  const host = o && typeof o === "object" ? (o.path ? null : o.host) : typeof a[1] === "string" ? a[1] : "localhost";
  if (!local(host)) { note(host); process.nextTick(() => this.destroy(Object.assign(new Error("blocked " + host), { code: "ECONNREFUSED" }))); return this; }
  return connect.apply(this, a);
};
const lookup = dns.lookup;
dns.lookup = function (h, ...a) { if (!local(h)) note(h); return lookup.call(this, h, ...a); };`,
  );
  const token = randomBytes(16).toString("hex");
  const spare = createServer();
  const port = await listen(spare);
  await new Promise((ok) => spare.close(ok));
  const base = `http://127.0.0.1:${port}`;
  const system = Object.fromEntries(["PATH", "Path", "SystemRoot", "windir", "ComSpec", "TEMP", "TMP", "TMPDIR"].flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])));
  const server = spawn(process.execPath, [join(root, "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: dir,
    env: { ...system, HOME: join(dir, "home"), USERPROFILE: join(dir, "home"), NODE_ENV: "production", NODE_OPTIONS: `--require ${JSON.stringify(guard)}`, BOPS_UI_TOKEN: token, ...settings },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  const stop = async () => {
    if (server.exitCode === null) {
      const gone = new Promise((ok) => server.once("exit", ok));
      server.kill();
      await gone;
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  };
  for (let i = 0; !(await fetch(`${base}/api/health`).then((r) => r.ok).catch(() => false)); i++) {
    if (i > 120 || server.exitCode !== null) {
      await stop();
      throw new Error(`the server didn't start: ${log.slice(-1500)}`);
    }
    await sleep(500);
  }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  await ctx.addCookies([{ name: "bops_window", value: token, url: base }]);
  const window = [];
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (local(u.hostname) || u.protocol === "data:" || u.protocol === "blob:") return route.continue();
    window.push(u.hostname);
    return route.abort("blockedbyclient");
  });
  const page = await ctx.newPage();
  const owner = { cookie: `bops_window=${token}`, "content-type": "application/json" };
  return {
    base,
    page,
    call: (path, init = {}) => fetch(`${base}${path}`, { ...init, headers: owner }),
    asks: () => ({ server: [...new Set(readFileSync(asksFile, "utf8").split("\n").filter(Boolean))], window: [...new Set(window)] }),
    log: () => log,
    stop: async () => (await ctx.close(), await stop()),
  };
}

/** Fails on an address of the maker's, or one nobody has given a reason for. Prints the others with theirs. */
function nothingOfTheMakers(asks) {
  const all = [...asks.server.map((h) => [h, "the server"]), ...asks.window.map((h) => [h, "the window"])];
  assert.deepEqual(all.filter(([h]) => MAKER.test(h)), [], "asked for an address of the maker's");
  assert.deepEqual(all.filter(([h]) => !KNOWN.some(([re]) => re.test(h))), [], "asked for an address nobody has given a reason for");
  for (const [h, who] of all) console.log(`     ${who} asked for ${h}: ${KNOWN.find(([re]) => re.test(h))[1]}`);
  if (!all.length) console.log("     no address outside this computer was asked for");
}

const now = Date.now();
const day = 24 * 3600e3;
const STATE = {
  host: "orgo",
  account: { user: { id: "u_quiet", email: "ava@example.test", name: "Ava Reed" } },
  owner: { name: "Ava Reed", timeZone: "America/Chicago" },
  workspaces: [{ id: "ws_main", name: "Main", createdAt: now - 30 * day }],
  workspace: "ws_main",
  bots: [{ id: "boppy", name: "Boppy", role: "Chief of staff", color: "#E9FF3B", isMain: true, computerStatus: "none", workspaceId: "ws_main" }],
  chats: [{ id: "bot:boppy", kind: "bot", botIds: ["boppy"], createdAt: now - day, typing: [], workspaceId: "ws_main", model: "ollama/qwen2.5:3b" }],
  messages: [],
  sessions: [],
  accounts: [],
  routines: [{ id: "r_daily", botId: "boppy", title: "Morning brief", goal: "Say good morning", schedule: { kind: "weekdays", time: "08:00" }, enabled: true, createdAt: now - 20 * day, run: "chat", model: "ollama/qwen2.5:3b" }],
  look: { current: {}, history: [] },
};

let app;
try {
  // ---- self-hosted, in use ------------------------------------------------------------------------------------------
  app = await start({ BOPS_SELF_HOSTED: "1", ORGO_API_KEY: "sk_orgo_fake_quiet", BOPS_ORGO_ORIGIN: `http://127.0.0.1:${orgoPort}`, OLLAMA_BASE_URL: `http://127.0.0.1:${modelPort}/v1`, COMPOSIO_API_KEY: "ck_fake_quiet" }, STATE);
  // Signed in, as the window does it (the made-up Orgo approves at once): the owner's own bots, chats and routines load.
  await app.call("/api/auth/start", { method: "POST", body: "{}" });
  await sleep(1500);
  await app.call("/api/auth/poll", { method: "POST" });
  const messages = async () => ((await (await app.call("/api/state")).json()).state?.messages ?? []).filter((m) => m.role === "bot" && m.text?.includes(ANSWER));
  const until = async (test, what) => {
    for (const end = Date.now() + 60_000; Date.now() < end; await sleep(250)) if (await test()) return;
    throw new Error(`timed out waiting for ${what}: ${app.log().slice(-1200)}`);
  };
  await check("self-hosted: the window opens, and usage data is off", async () => {
    await app.page.goto(app.base);
    await app.page.locator("aside button").filter({ hasText: /^\s*Boppy/ }).first().waitFor({ state: "visible" });
    const info = await (await app.call("/api/analytics")).json();
    assert.equal(info.on, false);
    assert.equal(info.locked, true);
  });
  await check("self-hosted: every place in Settings", async () => {
    await app.page.getByRole("button", { name: /team, account and settings/ }).first().click();
    await app.page.getByRole("menuitem", { name: "Settings", exact: true }).first().click();
    await app.page.locator('nav[aria-label="Settings"]').waitFor({ state: "visible" });
    const places = await app.page.locator("[data-settings-nav]").evaluateAll((els) => els.map((e) => e.getAttribute("data-settings-nav")));
    assert.ok(places.length >= 10, `only ${places.length} places`);
    for (const p of places) {
      await app.page.locator(`[data-settings-nav="${p}"]`).click();
      await app.page.locator("main[data-settings-pane]").waitFor({ state: "visible" });
      await sleep(300);
    }
  });
  await check("self-hosted: a chat is answered", async () => {
    const r = await app.call("/api/chats/bot%3Aboppy/messages", { method: "POST", body: JSON.stringify({ text: "Hello" }) });
    assert.equal(r.status, 200);
    await until(async () => (await messages()).length >= 1, "the bot's answer");
  });
  await check("self-hosted: a routine runs", async () => {
    const before = asked;
    const r = await app.call("/api/routines", { method: "PATCH", body: JSON.stringify({ id: "r_daily", action: "run" }) });
    assert.equal(r.status, 200, await r.text());
    await until(() => asked > before, "the routine's run");
  });
  await check("self-hosted: an error in Bops' own code", async () => {
    const r = await app.call("/api/routines", { method: "POST", body: "{ this isn't JSON" });
    assert.equal(r.status, 500);
  });
  await sleep(3000);
  await check("self-hosted: no usage data, error report or version check left this computer", () => nothingOfTheMakers(app.asks()));
  await app.stop();

  // ---- as the installer leaves it, signed out -----------------------------------------------------------------------
  const signIn = async () => {
    await app.page.goto(app.base);
    await app.page.getByText("Welcome to Bops").first().waitFor({ state: "visible" });
    await sleep(2000);
    return { info: await (await app.call("/api/analytics")).json(), says: await app.page.getByText(/shares usage counts/).count() };
  };
  app = await start({});
  await check("as installed, signed out: usage data is off, and the sign-in screen doesn't say it's shared", async () => {
    const { info, says } = await signIn();
    assert.equal(info.on, false);
    assert.equal(info.locked, true, "off until its owner turns it on");
    assert.equal(says, 0);
  });
  await check("as installed, signed out: no usage data, error report or version check left this computer", () => nothingOfTheMakers(app.asks()));
  await app.stop();

  app = await start({ BOPS_TELEMETRY: "1" });
  await check("turned on by its owner: the app says so (so the check above sees the difference)", async () => {
    const { info, says } = await signIn();
    assert.equal(info.locked, false);
    assert.equal(says, 1);
  });
} finally {
  await app?.stop().catch(() => {});
  await browser.close();
  orgo.close();
  model.close();
}
console.log(failed ? `\n${failed} failed` : "\nno usage data left this computer");
process.exit(failed ? 1 : 0);
