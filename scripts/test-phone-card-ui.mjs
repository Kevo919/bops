// Tests for Settings, Your phone (components/app/setup.tsx PhoneCard): the list of paired devices, each with when it was
// last used and its own Pair again and Remove. Both lock that device out of Bops at once, so neither acts on its first
// click: each asks in place, with Keep beside it; Keep sends nothing; only the second, confirming click pairs again or
// removes, and only that device. Pair another asks what it is and leaves the rest alone; with five it's off. A first
// phone pairs on its first click (nothing to lose). A list the server can't read is said.
//
// Rendered into a DOM (linkedom) against a fake /api/remote: nothing reaches a server.
// Usage: node scripts/test-phone-card-ui.mjs   (not with --conditions=react-server: a client component)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) specifier = pathToFileURL(`${root}/${specifier.slice(2)}`).href;
    try {
      return next(specifier, context);
    } catch (e) {
      if (/^(\.{1,2}\/|\/|file:)/.test(specifier))
        for (const ext of [".ts", ".tsx"])
          try {
            return next(specifier + ext, context);
          } catch {}
      throw e;
    }
  },
  load(url, context, next) {
    if (url.endsWith(".css")) return { format: "module", source: "export default {};", shortCircuit: true };
    if (!url.endsWith(".tsx")) return next(url, context);
    const source = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false }, fileName: url });
    return { format: "module", source: out.outputText, shortCircuit: true };
  },
});
const emitWarning = process.emitWarning.bind(process);
process.emitWarning = (warning, ...rest) => (rest[0]?.code === "MODULE_TYPELESS_PACKAGE_JSON" ? undefined : emitWarning(warning, ...rest));

const { parseHTML } = await import("linkedom");
const { window: win } = parseHTML("<!doctype html><html><body></body></html>");
globalThis.window = win;
globalThis.document = win.document;
globalThis.location = { origin: "http://localhost:3210" };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userAgent: "test" } });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { createElement: h, act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { PhoneCard } = await import(pathToFileURL(`${root}/components/app/setup.tsx`).href);

// The fake server: the devices paired, and every change sent.
const NOW = Date.now();
const DAY = 24 * 60 * 60_000;
const device = (id, name, o = {}) => ({ id, name, created: NOW - 10 * DAY, used: NOW - 60_000, ends: NOW + 90 * DAY, ended: false, ...o });
const remote = { devices: [], most: 5, addresses: { tailnet: ["100.64.0.7"], home: [], public: null } };
const answer = () => ({ ...remote, paired: remote.devices.some((d) => !d.ended), created: remote.devices[0]?.created ?? null });
const sent = [];
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
let refuse = null;
globalThis.fetch = async (input, init = {}) => {
  const path = typeof input === "string" ? input : input.url;
  const method = init.method ?? "GET";
  if (path.split("?")[0] !== "/api/remote") return json({}, 404);
  if (method === "GET") return json(answer());
  const body = JSON.parse(init.body ?? "{}");
  sent.push([method, body]);
  if (refuse) return json({ error: refuse }, 409);
  if (method === "DELETE") {
    remote.devices = remote.devices.filter((d) => d.id !== body.id);
    return json(answer());
  }
  const again = remote.devices.find((d) => d.id === body.again);
  const name = again?.name ?? (body.name || "Phone");
  remote.devices = [...remote.devices.filter((d) => d !== again), device(`d_${sent.length}`, name, { used: null })];
  return json({ ...answer(), code: "pair-code-for-the-test", name, qr: null });
};
const reset = (...devices) => {
  sent.length = 0;
  refuse = null;
  delete remote.problem;
  remote.devices = devices;
};

let passed = 0;
const test = async (name, f) => {
  await f();
  passed++;
  console.log(`ok ${passed} - ${name}`);
};
const settle = () => new Promise((r) => setTimeout(r, 5));
async function mount() {
  const box = document.createElement("div");
  document.body.appendChild(box);
  const r = createRoot(box);
  await act(async () => {
    r.render(h(PhoneCard));
    await settle();
  });
  return { box, done: () => act(async () => r.unmount()).then(() => box.remove()) };
}
const buttons = (box) => [...box.querySelectorAll("button")].map((b) => b.textContent.trim());
const click = async (box, label) => {
  const b = [...box.querySelectorAll("button")].find((x) => x.textContent.trim() === label);
  assert.ok(b, `a ${label} button among ${buttons(box).join(", ")}`);
  await act(async () => {
    b.dispatchEvent(new win.Event("click", { bubbles: true }));
    await settle();
  });
};
const asked = (box) => box.querySelector('[role="alertdialog"]');
const row = (box, name) => box.querySelector(`[data-device="${name}"]`);
const PHONE = () => device("d_a", "Phone");
const TABLET = () => device("d_b", "Tablet", { used: Date.UTC(2026, 10, 3, 12), ends: Date.UTC(2027, 1, 1, 12) });

await test("each paired device is listed, with when it was last used and when it ends", async () => {
  reset(PHONE(), TABLET(), device("d_c", "New one", { used: null }), device("d_d", "Drawer", { ended: true }));
  const m = await mount();
  assert.equal(m.box.querySelectorAll('ul[aria-label="Paired devices"] > li').length, 4);
  assert.match(row(m.box, "Phone").textContent, /Last used just now\. Stops working on .+ if it isn't used before then\./);
  assert.ok(row(m.box, "Tablet").textContent.includes(`Last used ${new Date(TABLET().used).toLocaleDateString()}. Stops working on ${new Date(TABLET().ends).toLocaleDateString()}`));
  assert.match(row(m.box, "New one").textContent, /Not used yet/);
  assert.match(row(m.box, "Drawer").textContent, /Stopped after 90 days without use\. Pair it again to use it\./);
  assert.match(m.box.textContent, /3 devices paired, each with a code of its own/);
  assert.equal(m.box.querySelector("ol"), null, "the steps stay out of the way");
  await m.done();
});

await test("Remove asks first, and Keep leaves the device paired with nothing sent", async () => {
  reset(PHONE(), TABLET());
  const m = await mount();
  assert.deepEqual(buttons(row(m.box, "Tablet")), ["Pair again", "Remove"]);
  await click(row(m.box, "Tablet"), "Remove");
  assert.deepEqual(sent, [], "the first click sends nothing");
  assert.equal(asked(row(m.box, "Tablet")).getAttribute("aria-label"), "Remove Tablet");
  assert.match(asked(m.box).textContent, /Tablet stops reaching Bops at once/);
  assert.equal(asked(row(m.box, "Phone")), null, "only asked for that one");
  assert.deepEqual(buttons(row(m.box, "Tablet")), ["Remove", "Keep"]);
  await click(row(m.box, "Tablet"), "Keep");
  assert.deepEqual(sent, []);
  assert.equal(asked(m.box), null);
  assert.equal(remote.devices.length, 2);
  await m.done();
});

await test("Remove, then Remove, removes that device and leaves the other", async () => {
  reset(PHONE(), TABLET());
  const m = await mount();
  await click(row(m.box, "Tablet"), "Remove");
  await click(row(m.box, "Tablet"), "Remove");
  assert.deepEqual(sent, [["DELETE", { id: "d_b" }]]);
  assert.equal(row(m.box, "Tablet"), null);
  assert.ok(row(m.box, "Phone"));
  await click(row(m.box, "Phone"), "Remove");
  await click(row(m.box, "Phone"), "Remove");
  assert.deepEqual(buttons(m.box), ["Pair a phone"]);
  assert.ok(m.box.querySelector('ol[aria-label="Set up your phone"]'), "the steps are back");
  await m.done();
});

await test("a first phone pairs on the first click, and its code shows with its name", async () => {
  reset();
  const m = await mount();
  await click(m.box, "Pair a phone");
  assert.deepEqual(sent, [["POST", {}]]);
  assert.match(m.box.textContent, /pair-code-for-the-test/);
  assert.match(m.box.textContent, /This code is for Phone and is shown only now/);
  await m.done();
});

await test("Pair again asks first (that device stops working), Keep sends nothing, confirming pairs that one", async () => {
  reset(PHONE(), TABLET());
  const m = await mount();
  await click(row(m.box, "Tablet"), "Pair again");
  assert.deepEqual(sent, []);
  assert.equal(asked(m.box)?.getAttribute("aria-label"), "Pair Tablet again");
  assert.match(asked(m.box).textContent, /Tablet stops working at once/);
  await click(m.box, "Keep");
  assert.deepEqual(sent, []);
  await click(row(m.box, "Tablet"), "Pair again");
  await click(row(m.box, "Tablet"), "Pair again");
  assert.deepEqual(sent, [["POST", { again: "d_b" }]]);
  assert.match(m.box.textContent, /pair-code-for-the-test/);
  assert.match(m.box.textContent, /This code is for Tablet/);
  assert.ok(row(m.box, "Phone"), "the other one is still there");
  await m.done();
});

await test("Pair another asks what it is; Cancel sends nothing; Pair it adds one", async () => {
  reset(PHONE());
  const m = await mount();
  await click(m.box, "Pair another");
  assert.deepEqual(sent, []);
  const input = m.box.querySelector('form[aria-label="Pair another device"] input');
  assert.ok(input);
  await click(m.box, "Cancel");
  assert.equal(m.box.querySelector("form"), null);
  await click(m.box, "Pair another");
  await act(async () => {
    m.box.querySelector("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await settle();
  });
  assert.deepEqual(sent, [["POST", { name: "" }]]);
  assert.match(m.box.textContent, /pair-code-for-the-test/);
  assert.equal(remote.devices.length, 2);
  await m.done();
});

await test("with five paired, Pair another is off and says why; each can still be paired again", async () => {
  reset(...["Phone", "Phone 2", "Phone 3", "Tablet", "Tablet 2"].map((n, i) => device(`d_${i}`, n)));
  const m = await mount();
  const b = [...m.box.querySelectorAll("button")].find((x) => x.textContent.trim() === "Pair another");
  assert.ok(b.disabled);
  assert.match(b.getAttribute("title"), /5 devices are paired\. Remove one first\./);
  assert.ok([...m.box.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Pair again").every((x) => !x.disabled));
  await m.done();
});

await test("a list the server can't read is said, and so is a no", async () => {
  reset();
  remote.problem = "The list of paired devices can't be read, so none of them can connect. Pair each one again.";
  let m = await mount();
  assert.match(m.box.querySelector('[role="alert"]').textContent, /can't be read/);
  assert.deepEqual(buttons(m.box), ["Pair a phone"]);
  await m.done();
  reset(PHONE());
  refuse = "That device isn't paired anymore.";
  m = await mount();
  await click(row(m.box, "Phone"), "Remove");
  await click(row(m.box, "Phone"), "Remove");
  assert.match(m.box.querySelector('[role="alert"]').textContent, /isn't paired anymore/);
  await m.done();
});

await test("plain words: no dashes in what it shows and asks", async () => {
  reset(PHONE(), device("d_d", "Drawer", { ended: true }));
  const m = await mount();
  const DASHES = /[‒–—―]| - /;
  assert.doesNotMatch(m.box.textContent, DASHES);
  for (const label of ["Remove", "Pair again"]) {
    await click(row(m.box, "Phone"), label);
    assert.doesNotMatch(asked(m.box).textContent, DASHES);
    await click(m.box, "Keep");
  }
  await click(m.box, "Pair another");
  assert.doesNotMatch(m.box.textContent, DASHES);
  await m.done();
});

console.log(`phone card ui: ${passed} passed`);
