#!/usr/bin/env node
// Pair the Bops Android app with a Bops server that has no desktop window (a VPS such as Hostinger's):
// prints a new pairing code and writes its hash to .data/remote.json (lib/server/remote.ts does the same
// for the window's "Pair a phone"; the file is described in lib/paired-devices.ts). Up to five devices,
// each with a code of its own: pairing one more leaves the others as they are.
//   node scripts/pair-phone.mjs                    pair one more device ("Phone", "Phone 2", ...)
//   node scripts/pair-phone.mjs --name "Tablet"    the same, with a name
//   node scripts/pair-phone.mjs --list             the paired devices, and when each was last used
//   node scripts/pair-phone.mjs --off "Tablet"     remove one: it stops working at once
//   node scripts/pair-phone.mjs --off              remove them all
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MOST = 5;
const ENDS_MS = 90 * 24 * 60 * 60_000;
const dir = join(process.cwd(), ".data");
const file = join(dir, "remote.json");
const sha = (text) => createHash("sha256").update(text, "utf8").digest("hex");
const args = process.argv.slice(2);
/** What follows `flag` (undefined: the flag isn't there; "": nothing follows it). */
const after = (flag) => (args.includes(flag) ? (args[args.indexOf(flag) + 1] ?? "").trim() : undefined);
const stop = (text) => {
  console.error(text);
  process.exit(1);
};

let devices = [];
if (existsSync(file))
  try {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    // A file from before there could be more than one: its one phone, by the id the server gives it.
    devices = raw.devices ?? [{ id: `d_${sha(raw.hash).slice(0, 12)}`, name: "Phone", hash: raw.hash, created: raw.created ?? 0, before: true }];
    if (!Array.isArray(devices) || !devices.every((d) => d?.id && typeof d.name === "string" && /^[0-9a-f]{64}$/.test(d.hash))) throw new Error();
  } catch {
    if (args.includes("--list")) stop("The list of paired devices can't be read, so none of them can connect. Pair each one again.");
    renameSync(file, `${file}.broken`);
    console.log("The list of paired devices couldn't be read. It's set aside as remote.json.broken: pair each one again.\n");
    devices = [];
  }
let used = {};
try {
  used = JSON.parse(readFileSync(join(dir, "remote-used.json"), "utf8")) ?? {};
} catch {}
const last = (d) => (Number.isFinite(used[d.id]) ? used[d.id] : null);
const ended = (d) => (last(d) !== null || !d.before) && Math.max(last(d) ?? 0, d.created) + ENDS_MS <= Date.now();

function save(list) {
  if (!list.length) return rmSync(file, { force: true });
  const newest = list.reduce((a, b) => (b.created >= a.created ? b : a));
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify({ hash: newest.hash, created: newest.created, devices: list }), { mode: 0o600 });
  renameSync(`${file}.tmp`, file);
}

if (args.includes("--list")) {
  const day = (at) => new Date(at).toISOString().slice(0, 10);
  if (!devices.length) console.log("No device is paired.");
  for (const d of devices) console.log(`${d.name}: ${last(d) ? `last used ${day(last(d))}` : "no use noted yet"}${ended(d) ? ", stopped after 90 days without use" : ""}`);
} else if (args.includes("--off")) {
  const name = after("--off");
  const left = name ? devices.filter((d) => d.name.toLowerCase() !== name.toLowerCase()) : [];
  if (name && left.length === devices.length) stop(`No device is called "${name}". See them with --list.`);
  save(left);
  console.log(name ? `Removed ${name}: it can't reach this Bops anymore.` : "Unpaired: no phone can reach this Bops anymore.");
} else {
  const others = devices.filter((d) => !ended(d));
  if (others.length >= MOST) stop(`${MOST} devices are paired already. Remove one first, with --off and its name (--list shows them).`);
  const wanted = (after("--name") || "Phone").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 40).trim() || "Phone";
  const taken = new Set(others.map((d) => d.name.toLowerCase()));
  let name = wanted;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${wanted} ${n}`;
  const code = randomBytes(32).toString("base64url");
  save([...others, { id: `d_${randomBytes(6).toString("hex")}`, name, hash: sha(code), created: Date.now() }]);
  console.log(`Pairing code for ${name} (enter it in the Bops app on it; it's shown only now):\n\n  ${code}\n`);
}
