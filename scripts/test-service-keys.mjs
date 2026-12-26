// Settings, Services (lib/server/services.ts, lib/server/env-local.ts, app/api/services, proxy.ts, components/app/services.tsx):
// keys for texting (AgentPhone), email (AgentMail), memory (Honcho), connected apps (Composio), Composio (your account)
// and Zapier, pasted in the app instead of edited into .env.local. Who may save one (the owner, in the desktop window,
// on a self-hosted PC: never a paired phone or a shared workspace), what a value may look like (nothing that ends a
// line or starts another setting), that the file is written whole and atomically, that a key is never in an answer,
// a log line or the state (only "ends in" its last four), what Check says, and that every "not set up yet" note in
// the app opens its own row here, never "edit .env.local".
// No network: the providers are a stand-in fetch; the server modules that reach outside are stubbed.
// Usage: node --conditions=react-server scripts/test-service-keys.mjs
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "bops-service-keys-"));
for (const k of Object.keys(process.env)) if (/^(BOPS|AGENTPHONE|AGENTMAIL|HONCHO|COMPOSIO|ZAPIER)_/.test(k)) delete process.env[k];
const envFile = join(tmp, "app", ".env.local");
Object.assign(process.env, { BOPS_SELF_HOSTED: "1", BOPS_UI_TOKEN: "window-token-for-tests", BOPS_ENV_LOCAL: envFile, HOME: join(tmp, "home") });

// Fake keys, built so no line of this file reads as a real key to a secret scanner.
const fake = (...parts) => parts.join("-");
const KEYS = {
  AGENTPHONE_API_KEY: fake("fake", "phone", "x".repeat(8), "P1a2"),
  AGENTMAIL_API_KEY: fake("fake", "mail", "x".repeat(8), "M3b4"),
  HONCHO_API_KEY: fake("fake", "memo", "x".repeat(8), "H5c6"),
  COMPOSIO_API_KEY: fake("fake", "apps", "x".repeat(8), "C7d8"),
};
const ZAPIER_URL = ["https://mcp.zapier.com/api/mcp/s", fake("fake", "zap", "z".repeat(10)), "mcp"].join("/");

const fakeState = { shared: false };
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier.startsWith("@/")) specifier = pathToFileURL(join(root, specifier.slice(2))).href;
    try {
      return next(specifier, context);
    } catch (error) {
      for (const ext of [".ts", ".tsx"])
        try {
          return next(specifier + ext, context);
        } catch {}
      throw error;
    }
  },
  load(url, context, next) {
    const stub = {
      "/lib/server/cloud.ts": "export const cloudOn = () => !!globalThis.__cloud; export const cloudSession = async () => ({});",
      "/lib/server/composio.ts": "export const composioOn = () => !!process.env.COMPOSIO_API_KEY;",
      "/lib/server/mail.ts": "export const mailOn = () => !!process.env.AGENTMAIL_API_KEY;",
      "/lib/server/memory.ts": "export const memoryOn = () => !!process.env.HONCHO_API_KEY;",
      "/lib/server/phone.ts": "export const phoneOn = () => !!process.env.AGENTPHONE_API_KEY;",
      "/lib/server/zapier.ts": "export const zapierOn = () => !!process.env.ZAPIER_MCP_URL; export const checkZapier = async () => ({ status: 'works', message: 'ok' });",
      "/lib/server/store.ts": "export const getState = () => globalThis.__state;",
      "/lib/server/owner-email.ts": 'export const fromThisMac = (r) => ["localhost", "127.0.0.1"].includes(new URL(r.url).hostname);',
      "/lib/server/ui-token.ts": 'export const fromBopsWindow = (r) => (r.headers.get("x-bops-window") ?? "") === process.env.BOPS_UI_TOKEN;',
      "/lib/server/ready.ts": "export const notReady = () => null;",
    };
    for (const [end, source] of Object.entries(stub)) if (url.endsWith(end)) return { format: "module", source, shortCircuit: true };
    return next(url, context);
  },
});
globalThis.__state = fakeState;

// Every log line, to look for keys in.
const logs = [];
for (const k of ["log", "warn", "error", "info", "debug"]) {
  const real = console[k].bind(console);
  console[k] = (...a) => {
    logs.push(a.map(String).join(" "));
    if (k === "log") real(...a);
  };
}

const services = await import("../lib/server/services.ts");
const envLocal = await import("../lib/server/env-local.ts");
const route = await import("../app/api/services/route.ts");
const at = (p) => readFileSync(join(root, p), "utf8");

let passed = 0;
let failed = 0;
const answers = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok - ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL - ${name}\n     ${String(e.stack ?? e).split("\n").slice(0, 6).join("\n     ")}`);
  }
}

const req = ({ method = "GET", body, window = process.env.BOPS_UI_TOKEN, host = "localhost", headers = {} } = {}) =>
  new Request(`http://${host}:3210/api/services`, { method, headers: { "content-type": "application/json", ...(window ? { "x-bops-window": window } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
async function call(fn, init) {
  const r = await fn(req(init));
  const text = await r.text();
  answers.push(text);
  return { status: r.status, text, json: JSON.parse(text) };
}
const save = (service, name, value, init = {}) => call(route.POST, { method: "POST", body: { service, name, value }, ...init });

mkdirSync(join(tmp, "app"), { recursive: true });
writeFileSync(envFile, "# Bops settings\nBOPS_SELF_HOSTED=1\nOPENAI_API_KEY=keep-this-line\n", { mode: 0o600 });

await test("owner gate: the owner's desktop window gets the boxes; saving works for them", async () => {
  const v = await call(route.GET);
  assert.equal(v.status, 200);
  assert.equal(v.json.editable, true);
  assert.deepEqual(v.json.services.map((s) => s.id), ["phone", "mail", "memory", "apps", "composio-account", "zapier"]);
  assert.ok(v.json.services.find((s) => s.id === "mail").fields, "the owner sees the boxes");
  const r = await save("mail", "AGENTMAIL_API_KEY", KEYS.AGENTMAIL_API_KEY);
  assert.equal(r.status, 200, r.text);
});

await test("refused: a paired phone, a shared workspace, another window, another host, not self-hosted", async () => {
  const before = readFileSync(envFile, "utf8");
  const tries = [
    { headers: { "x-bops-remote": "1" } },
    { headers: { cookie: "bops_remote=abc" } },
    { window: "not-the-token" },
    { window: "" },
    { host: "192.168.1.20" },
  ];
  for (const t of tries) assert.equal((await save("memory", "HONCHO_API_KEY", KEYS.HONCHO_API_KEY, t)).status, 403, JSON.stringify(t));
  fakeState.shared = true;
  assert.equal((await save("memory", "HONCHO_API_KEY", KEYS.HONCHO_API_KEY)).status, 403, "a shared workspace");
  assert.equal((await call(route.POST, { method: "POST", body: { check: "mail" } })).status, 403, "nor a Check");
  fakeState.shared = false;
  delete process.env.BOPS_SELF_HOSTED;
  assert.equal((await save("memory", "HONCHO_API_KEY", KEYS.HONCHO_API_KEY)).status, 403, "not self-hosted");
  process.env.BOPS_SELF_HOSTED = "1";
  const token = process.env.BOPS_UI_TOKEN;
  delete process.env.BOPS_UI_TOKEN;
  assert.equal((await save("memory", "HONCHO_API_KEY", KEYS.HONCHO_API_KEY, { window: "" })).status, 403, "no desktop window token at all");
  process.env.BOPS_UI_TOKEN = token;
  assert.equal(readFileSync(envFile, "utf8"), before, "nothing was written");
});

await test("a phone and a shared workspace see status only: no boxes, no masked key", async () => {
  for (const init of [{ headers: { "x-bops-remote": "1" } }, { window: "" }]) {
    const v = await call(route.GET, init);
    assert.equal(v.status, 200);
    assert.equal(v.json.editable, false);
    for (const s of v.json.services) assert.equal(s.fields, undefined, `${s.id}: no boxes`);
    assert.equal(v.json.services.find((s) => s.id === "mail").status, "restart", "but how it stands");
    assert.ok(!v.text.includes("ends in"), "not even the last four");
  }
  fakeState.shared = true;
  const v = await call(route.GET);
  assert.equal(v.json.editable, false);
  assert.ok(v.json.services.every((s) => !s.fields));
  fakeState.shared = false;
});

await test("newline and = injection refused, with the file untouched", async () => {
  const before = readFileSync(envFile, "utf8");
  const bad = [
    ["memory", "HONCHO_API_KEY", `${KEYS.HONCHO_API_KEY}\nBOPS_SELF_HOSTED=0`],
    ["memory", "HONCHO_API_KEY", `${KEYS.HONCHO_API_KEY}\r\nBOPS_UI_TOKEN=x`],
    ["memory", "HONCHO_API_KEY", `a=${KEYS.HONCHO_API_KEY}`],
    ["memory", "HONCHO_API_KEY", `${KEYS.HONCHO_API_KEY} #comment`],
    ["memory", "HONCHO_API_KEY", `"${KEYS.HONCHO_API_KEY}"`],
    ["phone", "BOPS_AGENTPHONE_HOOK_URL", "https://example.com/hooks\nBOPS_SELF_HOSTED=0"],
    ["phone", "BOPS_AGENTPHONE_HOOK_URL", "http://example.com/hooks/agentphone"],
    ["phone", "BOPS_AGENTPHONE_HOOK_URL", "https://example.com/hooks#frag"],
    ["zapier", "ZAPIER_MCP_URL", "https://evil.example.com/api/mcp/s/x/mcp"],
    ["zapier", "ZAPIER_MCP_URL", "https://user:pw@mcp.zapier.com/api/mcp/s/x/mcp"],
    ["memory", "BOPS_SELF_HOSTED", "0"],
    ["memory", "OPENAI_API_KEY", KEYS.HONCHO_API_KEY],
    ["nope", "HONCHO_API_KEY", KEYS.HONCHO_API_KEY],
    ["memory", "HONCHO_API_KEY", ""],
    ["memory", "HONCHO_API_KEY", 12345],
  ];
  for (const [service, name, value] of bad) {
    const r = await save(service, name, value);
    assert.equal(r.status, 400, `${service} ${name} ${JSON.stringify(value)}: ${r.text}`);
    assert.ok(r.json.error && !/\/|\\/.test(r.json.error.replace(/https:\/\/[^\s)]*/g, "")), `plain words, no path: ${r.json.error}`);
  }
  assert.equal(readFileSync(envFile, "utf8"), before);
  // And the writer itself, whoever calls it.
  assert.throws(() => envLocal.setEnvLocal(envFile, "HONCHO_API_KEY", "abc\nX=1", () => true), /doesn't look like a key/);
  assert.throws(() => envLocal.setEnvLocal(envFile, "bad name", KEYS.HONCHO_API_KEY), /isn't a setting/);
  assert.throws(() => envLocal.setEnvLocal(envFile, "HONCHO_API_KEY=X", KEYS.HONCHO_API_KEY), /isn't a setting/);
});

await test("Composio (your account): #83's own rules (https on connect.composio.dev only, a Platform ak_ key refused), saved and masked", async () => {
  assert.ok(services.looksLikeComposioMcpUrl("https://connect.composio.dev/mcp"));
  for (const bad of ["http://connect.composio.dev/mcp", "https://evil.example/mcp", "https://connect.composio.dev:8443/mcp", "https://a:b@connect.composio.dev/mcp", "https://connect.composio.dev.evil.example/mcp", "https://connect.composio.dev/mcp#x"])
    assert.ok(!services.looksLikeComposioMcpUrl(bad), bad);
  const ak = ["ak", "x".repeat(12)].join("_");
  const ck = ["ck", "x".repeat(12), "K9z8"].join("_");
  assert.match(services.composioMcpKeyProblem(ak), /Platform project key/);
  assert.equal(services.composioMcpKeyProblem(ck), null);
  const row = (await call(route.GET)).json.services.find((s) => s.id === "composio-account");
  assert.equal(row.pending, undefined, "no longer in progress");
  assert.equal(row.canCheck, true);
  const refused = await save("composio-account", "COMPOSIO_MCP_KEY", ak);
  assert.equal(refused.status, 400);
  assert.match(refused.json.error, /Platform project key/);
  assert.equal((await save("composio-account", "COMPOSIO_MCP_URL", "https://evil.example/mcp")).status, 400);
  assert.equal((await save("composio-account", "COMPOSIO_MCP_URL", "https://connect.composio.dev/mcp")).status, 200);
  assert.equal((await save("composio-account", "COMPOSIO_MCP_KEY", ck)).status, 200);
  const after = (await call(route.GET)).json.services.find((s) => s.id === "composio-account");
  assert.equal(after.status, "restart", "saved, in use after a restart");
  assert.deepEqual(after.fields.map((f) => f.shown), ["connect.composio.dev/•••", "ends in K9z8"]);
  assert.match((await services.checkService("composio-account")).words, /Restart Bops first/, "its own check reads what Bops started with");
  // Once Bops runs with them: composio-mcp.ts's own masked summary, never the key.
  process.env.COMPOSIO_MCP_URL = "https://connect.composio.dev/mcp";
  process.env.COMPOSIO_MCP_KEY = ck;
  const on = (await call(route.GET)).json.services.find((s) => s.id === "composio-account");
  assert.equal(on.status, "on");
  assert.match(on.words, /connect\.composio\.dev\/mcp, key ck_•+ saved/);
  delete process.env.COMPOSIO_MCP_URL;
  delete process.env.COMPOSIO_MCP_KEY;
  globalThis.__ck = ck;
});

await test("masked display: a key shows as 'ends in' its last four, an address with a token by its host only", async () => {
  const v = await call(route.GET);
  const mail = v.json.services.find((s) => s.id === "mail");
  assert.equal(mail.fields[0].shown, `ends in ${KEYS.AGENTMAIL_API_KEY.slice(-4)}`);
  assert.equal(mail.fields[0].set, true);
  assert.equal(envLocal.maskKey(KEYS.HONCHO_API_KEY), "ends in H5c6");
  assert.equal((await save("zapier", "ZAPIER_MCP_URL", ZAPIER_URL)).status, 200);
  const z = (await call(route.GET)).json.services.find((s) => s.id === "zapier");
  assert.equal(z.fields[0].shown, "mcp.zapier.com/•••");
  // The public address texts arrive at isn't a secret: it shows as it is.
  assert.equal((await save("phone", "BOPS_AGENTPHONE_HOOK_URL", "https://hooks.example.com/hooks/agentphone")).status, 200);
  const phone = (await call(route.GET)).json.services.find((s) => s.id === "phone");
  assert.equal(phone.fields[1].shown, "https://hooks.example.com/hooks/agentphone");
  // The key is what sets it up (placing calls and texts needs only the key; the address is for ones coming in).
  assert.equal(phone.status, "off", "the address alone isn't set up");
  assert.ok(!phone.phone, "no AgentPhone panel before a key is saved");
});

await test("the atomic write: other lines kept, the setting replaced not doubled, owner-only, no .tmp left, even on failure", async () => {
  for (const [service, name] of [["phone", "AGENTPHONE_API_KEY"], ["memory", "HONCHO_API_KEY"], ["apps", "COMPOSIO_API_KEY"]]) assert.equal((await save(service, name, KEYS[name])).status, 200);
  const newer = fake("fake", "mail", "y".repeat(8), "N9e0");
  assert.equal((await save("mail", "AGENTMAIL_API_KEY", newer)).status, 200);
  const text = readFileSync(envFile, "utf8");
  assert.ok(text.startsWith("# Bops settings\nBOPS_SELF_HOSTED=1\nOPENAI_API_KEY=keep-this-line\n"), "every other line as it was");
  assert.equal(text.match(/^AGENTMAIL_API_KEY=/gm).length, 1, "one line per setting");
  assert.ok(text.includes(`AGENTMAIL_API_KEY=${newer}\n`));
  assert.equal(envLocal.readEnvLocalValue(envFile, "AGENTMAIL_API_KEY"), newer);
  if (process.platform !== "win32") assert.equal(statSync(envFile).mode & 0o777, 0o600, "owner only, as it was");
  assert.ok(!readdirSync(join(tmp, "app")).some((f) => f.endsWith(".tmp")), "no .tmp file left");
  // A move that fails (the target is a folder): plain words, no path, no copy of the key left behind.
  const blocked = join(tmp, "blocked", ".env.local");
  mkdirSync(join(blocked, "x"), { recursive: true });
  assert.throws(() => envLocal.setEnvLocal(blocked, "HONCHO_API_KEY", KEYS.HONCHO_API_KEY), (e) => /couldn't save the key/.test(e.message) && !e.message.includes(tmp));
  assert.ok(!readdirSync(join(tmp, "blocked")).some((f) => f.endsWith(".tmp")), "no .tmp file after a failed move");
  // Saved but not what Bops started with: "Restart Bops to use it".
  const memory = (await call(route.GET)).json.services.find((s) => s.id === "memory");
  assert.equal(memory.status, "restart");
  assert.match(memory.words, /Restart Bops to use it/);
});

await test("Check: the saved key at the provider's fixed address; a turned-down key says 'Key saved but not working'", async () => {
  const seen = [];
  const answer = (status) => async (url, init) => (seen.push({ url, init }), new Response(JSON.stringify({ error: `upstream says ${init.headers.Authorization ?? init.headers["x-api-key"]}` }), { status }));
  let r = await services.checkService("memory", answer(200));
  assert.deepEqual([r.ok, r.status], [true, "works"]);
  assert.equal(seen[0].url, "https://api.honcho.dev/v3/workspaces/list?size=1");
  assert.equal(seen[0].init.redirect, "error", "a redirect can't carry the key elsewhere");
  assert.equal(seen[0].init.headers.Authorization, `Bearer ${KEYS.HONCHO_API_KEY}`, "the key goes to the provider, and only there");
  r = await services.checkService("apps", answer(401));
  assert.equal(r.status, "invalid");
  assert.equal(seen[1].url, "https://backend.composio.dev/api/v3.1/auth_configs?limit=1");
  assert.ok(!r.words.includes("upstream"), "never the provider's own words");
  const apps = (await call(route.GET)).json.services.find((s) => s.id === "apps");
  assert.equal(apps.status, "broken");
  assert.match(apps.words, /^Key saved but not working/);
  r = await services.checkService("mail", async () => Promise.reject(new Error(`boom ${KEYS.AGENTMAIL_API_KEY}`)));
  assert.equal(r.status, "unavailable");
  assert.notEqual((await call(route.GET)).json.services.find((s) => s.id === "mail").status, "broken", "unreachable isn't 'not working'");
  // A new key clears the last Check's verdict.
  assert.equal((await save("apps", "COMPOSIO_API_KEY", KEYS.COMPOSIO_API_KEY)).status, 200);
  assert.notEqual((await call(route.GET)).json.services.find((s) => s.id === "apps").status, "broken");
  // Zapier's own check reads what Bops started with: a value saved since says to restart first.
  r = await services.checkService("zapier");
  assert.match(r.words, /Restart Bops first/);
});

await test("signed in with Orgo: status from Bops Cloud, no boxes, no self-hosted-only rows", async () => {
  globalThis.__cloud = true;
  const v = await call(route.GET);
  globalThis.__cloud = false;
  assert.equal(v.json.mode, "cloud");
  assert.equal(v.json.editable, false);
  assert.deepEqual(v.json.services.map((s) => s.id), ["phone", "mail", "memory", "apps"]);
  assert.ok(v.json.services.every((s) => !s.fields && !/\.env\.local/.test(s.words)));
});

await test("$ (expanded by dotenv-expand), # and NUL refused in every kind of value; = in an address is quoted instead", async () => {
  const before = readFileSync(envFile, "utf8");
  const dollar = ["$", "HOME"].join("");
  const nul = String.fromCharCode(0);
  const bad = [
    ["memory", "HONCHO_API_KEY", `${KEYS.HONCHO_API_KEY}${dollar}`],
    ["memory", "HONCHO_API_KEY", `${KEYS.HONCHO_API_KEY}${nul}`],
    ["phone", "BOPS_AGENTPHONE_HOOK_URL", `https://hooks.example.com/${dollar}/agentphone`],
    ["phone", "BOPS_AGENTPHONE_HOOK_URL", `https://hooks.example.com/a${nul}b`],
    ["phone", "BOPS_AGENTPHONE_HOOK_URL", 'https://hooks.example.com/a"b'],
    ["zapier", "ZAPIER_MCP_URL", `https://mcp.zapier.com/api/mcp/s/${dollar}/mcp`],
    ["zapier", "ZAPIER_MCP_URL", "https://mcp.zapier.com/api/mcp/s/abc/mcp#x"],
    ["zapier", "ZAPIER_MCP_URL", `https://mcp.zapier.com/api/mcp/s/a${nul}b/mcp`],
    ["composio-account", "COMPOSIO_MCP_URL", `https://connect.composio.dev/mcp/${dollar}`],
    ["composio-account", "COMPOSIO_MCP_URL", "https://connect.composio.dev/mcp#x"],
    ["composio-account", "COMPOSIO_MCP_URL", `https://connect.composio.dev/mc${nul}p`],
    ["composio-account", "COMPOSIO_MCP_KEY", ["ck", "x".repeat(12) + dollar].join("_")],
  ];
  for (const [service, name, value] of bad) assert.equal((await save(service, name, value)).status, 400, `${name} ${JSON.stringify(value)}`);
  assert.equal(readFileSync(envFile, "utf8"), before);
  // The writer refuses them whoever calls it, even with a validator that lets anything through.
  for (const v of [`abc${dollar}def`, `abc${nul}def`, 'abc"def', "abc\\def"]) assert.throws(() => envLocal.setEnvLocal(envFile, "HONCHO_API_KEY", v, () => true), /doesn't look like a key/, JSON.stringify(v));
  // An address with a query string is written in double quotes, read back whole.
  const withQuery = "https://hooks.example.com/hooks/agentphone?team=main&x=1";
  assert.equal((await save("phone", "BOPS_AGENTPHONE_HOOK_URL", withQuery)).status, 200);
  assert.ok(readFileSync(envFile, "utf8").includes(`BOPS_AGENTPHONE_HOOK_URL="${withQuery}"\n`));
  assert.equal(envLocal.readEnvLocalValue(envFile, "BOPS_AGENTPHONE_HOOK_URL"), withQuery);
  assert.equal((await save("phone", "BOPS_AGENTPHONE_HOOK_URL", "https://hooks.example.com/hooks/agentphone")).status, 200);
});

await test("the file's own line endings and permissions are kept", async () => {
  const crlf = join(tmp, "crlf", ".env.local");
  mkdirSync(join(tmp, "crlf"), { recursive: true });
  writeFileSync(crlf, "# Windows\r\nBOPS_SELF_HOSTED=1\r\n", { mode: 0o644 });
  envLocal.setEnvLocal(crlf, "HONCHO_API_KEY", KEYS.HONCHO_API_KEY);
  assert.equal(readFileSync(crlf, "utf8"), `# Windows\r\nBOPS_SELF_HOSTED=1\r\nHONCHO_API_KEY=${KEYS.HONCHO_API_KEY}\r\n`);
  if (process.platform !== "win32") assert.equal(statSync(crlf).mode & 0o777, 0o644, "its permissions as they were");
  const fresh = join(tmp, "fresh", ".env.local");
  envLocal.setEnvLocal(fresh, "HONCHO_API_KEY", KEYS.HONCHO_API_KEY);
  assert.equal(readFileSync(fresh, "utf8"), `HONCHO_API_KEY=${KEYS.HONCHO_API_KEY}\n`);
  if (process.platform !== "win32") assert.equal(statSync(fresh).mode & 0o777, 0o600, "a new file is owner only");
});

await test("masking: the last four only for a key of 16 or more characters, also one from the running environment", async () => {
  assert.equal(envLocal.maskKey("x".repeat(15)), "saved");
  assert.equal(envLocal.maskKey(["k", "x".repeat(14), "Ab12"].join("")), "ends in Ab12");
  assert.equal(envLocal.maskKey(undefined), "");
  const short = fake("sh", "x".repeat(7)); // 10 characters
  assert.equal((await save("mail", "AGENTMAIL_API_KEY", short)).status, 200);
  let mail = (await call(route.GET)).json.services.find((s) => s.id === "mail");
  assert.equal(mail.fields[0].shown, "saved", "a short key shows none of itself");
  // A key Bops started with from its environment, not in .env.local: masked the same way.
  const fromEnv = fake("env", "only", "x".repeat(8), "Q7r6");
  const envOnly = join(tmp, "envonly", ".env.local");
  mkdirSync(join(tmp, "envonly"), { recursive: true });
  writeFileSync(envOnly, "BOPS_SELF_HOSTED=1\n");
  process.env.BOPS_ENV_LOCAL = envOnly;
  process.env.AGENTMAIL_API_KEY = fromEnv;
  try {
    mail = (await call(route.GET)).json.services.find((s) => s.id === "mail");
    assert.equal(mail.status, "on");
    assert.equal(mail.fields[0].shown, "ends in Q7r6");
    process.env.AGENTMAIL_API_KEY = "envshort1";
    mail = (await call(route.GET)).json.services.find((s) => s.id === "mail");
    assert.equal(mail.fields[0].shown, "saved");
  } finally {
    delete process.env.AGENTMAIL_API_KEY;
    process.env.BOPS_ENV_LOCAL = envFile;
  }
  globalThis.__more = [short, fromEnv, "envshort1"];
});

await test("AgentPhone: its panel is the owner's only; with the key alone it's set up to call and text out, and says incoming needs the address", async () => {
  const was = process.env.BOPS_ENV_LOCAL;
  const only = join(tmp, "only-key", ".env.local");
  mkdirSync(join(tmp, "only-key"), { recursive: true });
  writeFileSync(only, `AGENTPHONE_API_KEY=${KEYS.AGENTPHONE_API_KEY}\n`, { mode: 0o600 });
  process.env.BOPS_ENV_LOCAL = only;
  try {
    const mine = (await call(route.GET)).json.services.find((s) => s.id === "phone");
    assert.equal(mine.status, "restart", "saved, not what Bops started with");
    assert.ok(mine.phone, "the owner sees the AgentPhone panel");
    assert.equal(mine.phone.key, "ends in P1a2");
    for (const headers of [{ "x-bops-remote": "1" }, { cookie: "bops_remote=abc" }]) {
      const theirs = (await call(route.GET, { headers })).json.services.find((s) => s.id === "phone");
      assert.equal(theirs.phone, undefined, `no panel for ${JSON.stringify(headers)}`);
    }
    // Running with it (as after a restart): set up to place calls and texts, and incoming still needs the address.
    process.env.AGENTPHONE_API_KEY = KEYS.AGENTPHONE_API_KEY;
    const running = (await call(route.GET, { headers: { "x-bops-remote": "1" } })).json.services.find((s) => s.id === "phone");
    assert.equal(running.status, "on");
    assert.match(running.words, /^Set up to place calls and texts\. Texts and calls coming in still need the public address/);
  } finally {
    delete process.env.AGENTPHONE_API_KEY;
    process.env.BOPS_ENV_LOCAL = was;
  }
});

await test("keys never in any answer, log line or the state", async () => {
  const secrets = [...Object.values(KEYS), fake("fake", "mail", "y".repeat(8), "N9e0"), ZAPIER_URL, globalThis.__ck, ...(globalThis.__more ?? [])];
  const everything = [...answers, ...logs, JSON.stringify(fakeState)].join("\n");
  for (const k of secrets) assert.ok(!everything.includes(k), `a key leaked (one ending ${k.slice(-4)})`);
  assert.ok(answers.length > 20, "every answer above was looked at");
});

await test("the proxy keeps saving to this desktop's window: POST without it is refused before the route", async () => {
  assert.match(at("proxy.ts"), /from "@\/lib\/api-guard"|from "\.\/lib\/api-guard"/);
  const src = at("lib/api-guard.ts"); // (scripts/test-proxy.mjs runs its answers.)
  assert.match(src, /const desktop = \(\) => !!token && LOOPBACK\.has\(hostname\(host\)\) && !request\.headers\.has\("x-bops-remote"\) && cookieOf\(request, "bops_remote"\) === undefined && fromWindow\(request, token\);/);
  assert.match(src, /if \(path === "\/api\/services" && method !== "GET" && !desktop\(\)\)/);
});

await test("each 'not set up yet' note links to its own row in Services, never to .env.local", async () => {
  const app = at("components/app/bops-app.tsx");
  const reach = app.slice(app.indexOf("function SetUpHere"), app.indexOf("function ReachSettings"));
  for (const id of ["phone", "mail"]) assert.ok(reach.includes(`data-open-service="${id}"`) && reach.includes(`open("${id}")`), `How bots reach you / Email and phone: ${id}`);
  assert.match(reach, /openSettings\("services", \{ service \}\)/);
  assert.ok(app.includes('<SetUpHere service="mail"') && app.includes('<SetUpHere service="phone"'), "This PC's Email and Phone cards");
  assert.doesNotMatch(reach, /\.env\.local/, "(a) no note says edit .env.local");
  assert.doesNotMatch(app, /Off\. Add AGENT(PHONE|MAIL)_API_KEY/);
  assert.doesNotMatch(app, /See what&apos;s set up in/, "(c) the button goes to the right row now");
  const apps = at("components/app/apps.tsx");
  const off = apps.slice(apps.indexOf("function AppsOff"), apps.indexOf("/** An app's real logo"));
  assert.match(off, /openSettings\("services", \{ service: "apps" \}\)/);
  assert.doesNotMatch(off, /\.env\.local/);
  const mem = at("components/app/bot-memory.tsx");
  assert.match(mem, /openSettings\("services", \{ service: "memory" \}\)/);
  assert.doesNotMatch(mem.slice(mem.indexOf("data-memory-off"), mem.indexOf("data-memory-off") + 1500), /\.env\.local/);
  const card = at("components/app/connections-card.tsx");
  assert.match(card, /COMPOSIO_API_KEY: "apps", COMPOSIO_MCP_URL: "composio-account", ZAPIER_MCP_URL: "zapier"/, "the Connections card's rows");
  // The rows are there to land on: services.tsx gives each its id, and Settings passes the asked-for row as focus.
  const pane = at("components/app/services.tsx");
  assert.match(pane, /export const serviceAnchor = \(id: ServiceRow\) => `service-\$\{id\}`/);
  assert.match(pane, /id=\{serviceAnchor\(s\.id\)\}/);
  assert.match(app, /<ServicesSettings focus=\{service && atAt \? \{ id: service, at: atAt \} : undefined\} \/>/);
  // What isn't built yet goes through #84's in-progress badge and its registry, not a look of its own.
  assert.match(pane, /<InProgress id="phone-verify-codes">/);
  assert.match(pane, /<InProgress key=\{s\.id\} id="composio-for-you">/);
  const { FEATURES_IN_PROGRESS } = await import("../lib/feature-status.ts");
  const verify = FEATURES_IN_PROGRESS.find((f) => f.id === "phone-verify-codes");
  assert.deepEqual([verify?.state, verify?.percent], ["building", 0]);
  // (b) the memory route reads the cloud session before deciding memory is off.
  const memRoute = at("app/api/memory/route.ts");
  assert.ok(memRoute.indexOf("await cloudSession()") > 0 && memRoute.indexOf("await cloudSession()") < memRoute.indexOf("if (!memoryOn()) return Response.json({ off: true"));
});

rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);
