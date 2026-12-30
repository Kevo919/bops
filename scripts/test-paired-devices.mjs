// Paired phones and tablets, each with a code of its own (lib/paired-devices.ts, lib/server/remote.ts, lib/api-guard.ts,
// app/api/remote/route.ts, scripts/pair-phone.mjs): one from before reads as the first device and keeps working, two
// work at once, removing or pairing one again leaves the other in, five at most, 90 days without use, a wait after 20
// wrong codes from one address (never for a good code or the Bops window), a list that can't be read lets nobody in and
// Settings hears why, the owner is told, and going back to a Bops that kept one phone still finds the newest.
// Everything is in a folder of its own; the main bot's chat is a stand in, and nothing reaches the network.
// Usage: node --conditions=react-server scripts/test-paired-devices.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
const dir = mkdtempSync(join(tmpdir(), "bops-paired-"));
mkdirSync(join(dir, ".data"));
process.chdir(dir);
for (const k of Object.keys(process.env)) if (k.startsWith("BOPS_")) delete process.env[k];
const TOKEN = "t".repeat(64);
process.env.BOPS_UI_TOKEN = TOKEN;
process.env.BOPS_PUBLIC_URL = "https://bops.example.com";

const stub = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
globalThis.__told = [];
const STUBS = {
  "@/lib/server/store": stub("export const getState = () => ({ bots: [{ id: 'max', isMain: false }, { id: 'boppy', isMain: true }] }); export const addMessage = (m) => globalThis.__told.push(m);"),
  "@/lib/server/owner-email": stub("export const fromThisMac = () => false;"),
  qrcode: stub("export default { toString: async (text) => `<svg data-text=\"${text}\"></svg>` };"),
};
registerHooks({
  resolve(specifier, context, next) {
    if (STUBS[specifier]) return { url: STUBS[specifier], shortCircuit: true };
    if (specifier.startsWith("@/")) specifier = pathToFileURL(`${root}/${specifier.slice(2)}`).href;
    try {
      return next(specifier, context);
    } catch (e) {
      if (/^(\.{1,2}\/|\/|file:)/.test(specifier))
        try {
          return next(`${specifier}.ts`, context);
        } catch {}
      throw e;
    }
  },
});
const at = (p) => import(pathToFileURL(join(root, p)).href);
const route = await at("app/api/remote/route.ts");
const { pairedDevices } = await at("lib/server/remote.ts");
const { refused } = await at("lib/api-guard.ts");

const FILE = join(dir, ".data", "remote.json");
const USED = join(dir, ".data", "remote-used.json");
const DAY = 24 * 60 * 60_000;
const sha = (t) => createHash("sha256").update(t).digest("hex");
const window_ = { cookie: `bops_window=${TOKEN}` };
const ask = async (method, body, headers = window_) => {
  const res = await route[method](new Request("http://localhost:3210/api/remote", { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) }));
  return { status: res.status, ...(await res.json()) };
};
/** A call from a phone, as the Bops app sends it: another address, its code in a cookie. */
const call = (code, { from, header, path = "/api/state", cookie = "" } = {}) =>
  refused(new Request(`http://100.64.0.7:3210${path}`, { headers: { host: "100.64.0.7:3210", ...(header ? { "x-bops-remote": code } : { cookie: `${cookie}bops_remote=${code}` }), ...(from ? { "x-forwarded-for": from } : {}) } }));
const works = (code) => call(code) === null;
// (The clock the guard and the server read. The files' own times are the computer's.)
const realNow = Date.now;
let ahead = 0;
Date.now = () => realNow() + ahead;
const fresh = () => {
  for (const f of [FILE, USED, `${FILE}.broken`]) rmSync(f, { force: true });
  globalThis.__told.length = 0;
};

let passed = 0;
const test = async (name, f) => {
  await f();
  passed++;
  console.log(`ok ${passed} - ${name}`);
};

await test("a phone paired before keeps working, and shows as the first device", async () => {
  const code = "an-old-phone-code-0123456789abcdefghijklmnop";
  writeFileSync(FILE, JSON.stringify({ hash: sha(code), created: realNow() - 400 * DAY }));
  assert.ok(works(code), "though it was paired more than 90 days ago: its days count from now");
  const r = await ask("GET");
  assert.equal(r.paired, true);
  assert.deepEqual(r.devices.map((d) => [d.name, d.ended]), [["Phone", false]]);
  assert.ok(r.devices[0].ends > Date.now() + 89 * DAY);
  assert.ok(!JSON.stringify(r).includes(sha(code)), "never its hash");
  // One more joins it, and it's still in.
  const second = await ask("POST", {});
  assert.equal(second.name, "Phone 2");
  assert.ok(works(code) && works(second.code));
});

await test("one from before that's only looked at in Settings starts its 90 days there", async () => {
  fresh();
  const code = "another-old-phone-code-0123456789abcdefghijk";
  writeFileSync(FILE, JSON.stringify({ hash: sha(code), created: 1 }));
  assert.equal(pairedDevices().devices[0].ended, false);
  ahead = 91 * DAY;
  assert.equal(pairedDevices().devices[0].ended, true);
  assert.ok(!works(code));
  ahead = 0;
});

await test("two devices at once; removing one leaves the other in", async () => {
  fresh();
  const a = await ask("POST", { name: "Kitchen  tablet\n" });
  const b = await ask("POST", {});
  assert.deepEqual([a.name, b.name], ["Kitchen tablet", "Phone"]);
  assert.match(a.code, /^[\w-]{43}$/, "256 bits, as before");
  assert.notEqual(a.code, b.code);
  assert.ok(works(a.code) && works(b.code));
  assert.equal(call(b.code, { header: true }), null, "in its header too");
  const id = b.devices.find((d) => d.name === "Kitchen tablet").id;
  const left = await ask("DELETE", { id });
  assert.deepEqual(left.devices.map((d) => d.name), ["Phone"]);
  assert.ok(!works(a.code), "at once");
  assert.ok(works(b.code));
  assert.equal((await ask("DELETE", { id })).status, 404, "already gone");
  assert.equal((await ask("DELETE")).status, 404, "nothing named, nothing removed");
  assert.ok(works(b.code));
  await ask("DELETE", { id: left.devices[0].id });
  assert.ok(!works(b.code));
  assert.equal(existsSync(FILE), false);
  assert.equal((await ask("GET")).paired, false);
});

await test("pairing one again: its old code stops, its name stays, the other goes on", async () => {
  fresh();
  const a = await ask("POST", { name: "Tablet" });
  const b = await ask("POST", {});
  const again = await ask("POST", { again: b.devices.find((d) => d.name === "Tablet").id });
  assert.equal(again.name, "Tablet");
  assert.equal(again.devices.length, 2);
  assert.ok(!works(a.code) && works(again.code) && works(b.code));
  const none = await ask("POST", { again: "d_nobody" });
  assert.equal(none.status, 409);
  assert.equal(none.code, undefined);
});

await test("five at most, and the same name twice gets a number", async () => {
  fresh();
  const names = [];
  const codes = [];
  for (let i = 0; i < 5; i++) {
    const r = await ask("POST", { name: "Phone" });
    names.push(r.name);
    codes.push(r.code);
  }
  assert.deepEqual(names, ["Phone", "Phone 2", "Phone 3", "Phone 4", "Phone 5"]);
  const sixth = await ask("POST", {});
  assert.equal(sixth.status, 409);
  assert.match(sixth.error, /5 devices are paired already\. Remove one first\./);
  assert.equal(sixth.code, undefined);
  assert.ok(codes.every(works), "all five go on");
  assert.ok((await ask("POST", { again: sixth.devices[0].id })).code, "one of the five can still be paired again");
});

await test("90 days without use ends a device; one that's used goes on; an ended one makes room", async () => {
  fresh();
  const used = await ask("POST", { name: "Used" });
  const drawer = await ask("POST", { name: "Drawer" });
  assert.ok(works(drawer.code));
  for (const d of [60, 120, 180]) {
    ahead = d * DAY;
    assert.ok(works(used.code), `day ${d}`);
  }
  assert.ok(!works(drawer.code), "not since the first day");
  const r = await ask("GET");
  assert.deepEqual(r.devices.map((d) => [d.name, d.ended]), [["Used", false], ["Drawer", true]]);
  assert.equal(r.paired, true);
  const more = await ask("POST", {});
  assert.deepEqual(more.devices.map((d) => d.name), ["Used", "Phone"]);
  ahead = 0;
});

await test("a use is noted, at most every ten minutes, in a file of its own", async () => {
  fresh();
  const a = await ask("POST", {});
  assert.equal(a.devices[0].used, null);
  const before = readFileSync(FILE, "utf8");
  assert.ok(works(a.code));
  const first = pairedDevices().devices[0].used;
  assert.ok(first > 0);
  ahead = 5 * 60_000;
  assert.ok(works(a.code));
  assert.equal(pairedDevices().devices[0].used, first);
  ahead = 11 * 60_000;
  assert.ok(works(a.code));
  assert.ok(pairedDevices().devices[0].used > first);
  assert.equal(readFileSync(FILE, "utf8"), before, "the devices' own file isn't written by a use");
  ahead = 0;
});

await test("a list that can't be read: nobody gets in, Settings says why, and pairing starts a new one", async () => {
  for (const broken of ["", "{", "null", "[]", '{"devices":{}}', '{"hash":"short"}', '{"devices":[{"id":"d_1","name":"Phone","hash":"short","created":1}]}']) {
    fresh();
    const a = await ask("POST", {});
    assert.ok(works(a.code));
    writeFileSync(FILE, broken);
    assert.ok(!works(a.code), broken);
    const r = await ask("GET");
    assert.equal(r.paired, false);
    assert.match(r.problem, /can't be read, so none of them can connect\. Pair each one again\./);
    const next = await ask("POST", {});
    assert.equal(next.problem, undefined);
    assert.ok(works(next.code) && !works(a.code));
    assert.equal(readFileSync(`${FILE}.broken`, "utf8"), broken, "set aside, not written over");
  }
  // One bad device in a list of two: neither, never half a list.
  fresh();
  const a = await ask("POST", {});
  const kept = JSON.parse(readFileSync(FILE, "utf8"));
  writeFileSync(FILE, JSON.stringify({ ...kept, devices: [...kept.devices, { id: "d_2" }] }));
  assert.ok(!works(a.code));
  // The notes of when each was used can't be read: devices go on, counted from when they were paired.
  fresh();
  const b = await ask("POST", {});
  writeFileSync(USED, "{");
  assert.ok(works(b.code));
});

await test("20 wrong codes from one address in ten minutes: a minute's wait, for that address's wrong codes only", async () => {
  fresh();
  const good = await ask("POST", {});
  const guess = (i) => `wrong-code-${String(i).padStart(40, "0")}`;
  ahead = 60 * DAY; // away from the other tests' wrong codes
  for (let i = 0; i < 20; i++) assert.equal(call(guess(i), { from: "100.64.0.9" }).status, 403, `wrong code ${i + 1}`);
  const wait = call(guess(20), { from: "100.64.0.9" });
  assert.equal(wait.status, 429);
  assert.match((await wait.json()).error, /Wait a minute/);
  assert.ok(Number(wait.headers.get("retry-after")) <= 60 && Number(wait.headers.get("retry-after")) > 0);
  assert.equal(call(guess(21), { from: "100.64.0.10" }).status, 403, "another address isn't waiting");
  assert.equal(call(good.code, { from: "100.64.0.9" }), null, "a good code from the same address gets in");
  const own = refused(new Request("http://localhost:3210/api/state", { headers: { host: "localhost:3210", "x-forwarded-for": "100.64.0.9", cookie: `bops_window=${TOKEN}` } }));
  assert.equal(own, null, "the Bops window never waits");
  ahead += 61_000;
  assert.equal(call(guess(22), { from: "100.64.0.9" }).status, 403, "a minute later it's the usual no");
  // Slowly, never 20 within ten minutes: no wait.
  for (let i = 0; i < 60; i++) {
    ahead += 31_000;
    assert.equal(call(guess(100 + i), { from: "100.64.0.11" }).status, 403, `slow ${i}`);
  }
  // A call with no code at all isn't a guess.
  for (let i = 0; i < 30; i++) assert.equal(refused(new Request("http://100.64.0.7:3210/api/state", { headers: { host: "100.64.0.7:3210", "x-forwarded-for": "100.64.0.12" } })).status, 403);
  ahead = 0;
});

await test("what a device may do is as it was: never the desktop's own places, and it can't pair or remove", async () => {
  fresh();
  const a = await ask("POST", {});
  assert.equal(call(a.code, { path: "/api/local-subscriptions" }).status, 403);
  assert.equal(call(a.code, { path: "/api/agent-instances" }).status, 403);
  for (const method of ["GET", "POST", "DELETE"]) {
    assert.equal((await ask(method, undefined, { cookie: `bops_remote=${a.code}` })).status, 403);
    assert.equal((await ask(method, undefined, { cookie: `bops_window=${TOKEN}; bops_remote=${a.code}` })).status, 403);
  }
  assert.ok(works(a.code));
});

await test("the owner is told in the main bot's chat, never with the code", async () => {
  fresh();
  const a = await ask("POST", { name: "Tablet" });
  await ask("POST", { again: a.devices[0].id });
  assert.deepEqual(globalThis.__told.map((m) => [m.chatId, m.role, m.text]), [
    ["bot:boppy", "system", "Paired a new device: Tablet. If that wasn't you, remove it in Settings, Your phone."],
    ["bot:boppy", "system", "Paired again: Tablet. If that wasn't you, remove it in Settings, Your phone."],
  ]);
  assert.ok(!JSON.stringify(globalThis.__told).includes(a.code));
});

await test("going back to a Bops that kept one phone finds the newest device, in the file as it read it", async () => {
  fresh();
  await ask("POST", {});
  ahead = 1000;
  const newest = await ask("POST", {});
  ahead = 0;
  const old = JSON.parse(readFileSync(FILE, "utf8"));
  assert.equal(old.hash, sha(newest.code));
  assert.ok(Number.isFinite(old.created));
  assert.ok(!readFileSync(FILE, "utf8").includes(newest.code), "only hashes");
  if (process.platform !== "win32") assert.equal(statSync(FILE).mode & 0o777, 0o600);
});

await test("the pairing script for a server with no window writes the same list", async () => {
  fresh();
  const script = (...args) => execFileSync(process.execPath, [join(root, "scripts", "pair-phone.mjs"), ...args], { cwd: dir, encoding: "utf8" });
  const codeIn = (out) => /^ {2}(\S{43})$/m.exec(out)[1];
  const old = "an-old-phone-code-0123456789abcdefghijklmnop";
  writeFileSync(FILE, JSON.stringify({ hash: sha(old), created: 1 }));
  const id = pairedDevices().devices[0].id;
  const one = codeIn(script());
  const two = codeIn(script("--name", "Tablet"));
  assert.ok(works(old) && works(one) && works(two), "all three");
  const { devices } = await ask("GET");
  assert.deepEqual(devices.map((d) => d.name), ["Phone", "Phone 2", "Tablet"]);
  assert.equal(devices[0].id, id, "the first keeps the id the server gave it");
  assert.match(script("--list"), /^Phone: last used \d{4}-\d\d-\d\d\nPhone 2: last used /);
  script("--off", "phone 2");
  assert.ok(works(old) && !works(one) && works(two));
  const nobody = spawnSync(process.execPath, [join(root, "scripts", "pair-phone.mjs"), "--off", "Nobody"], { cwd: dir, encoding: "utf8" });
  assert.equal(nobody.status, 1);
  assert.ok(works(two));
  script();
  script();
  script();
  const sixth = spawnSync(process.execPath, [join(root, "scripts", "pair-phone.mjs")], { cwd: dir, encoding: "utf8" });
  assert.equal(sixth.status, 1);
  assert.match(sixth.stderr, /5 devices are paired already/);
  script("--off");
  assert.ok(!works(old) && !works(two));
  assert.equal(existsSync(FILE), false);
  writeFileSync(FILE, "{");
  const after = codeIn(script());
  assert.ok(works(after));
  assert.equal(readFileSync(`${FILE}.broken`, "utf8"), "{");
});

await test("a changed list counts at once, even one written with the same time", async () => {
  fresh();
  const a = await ask("POST", {});
  assert.ok(works(a.code));
  const { atime, mtime } = statSync(FILE);
  const b = await ask("POST", { again: a.devices[0].id });
  utimesSync(FILE, atime, mtime);
  assert.ok(!works(a.code) && works(b.code));
});

process.chdir(root);
rmSync(dir, { recursive: true, force: true });
console.log(`paired devices: ${passed} passed`);
