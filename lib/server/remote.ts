import "server-only";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ended, endsAt, hashCode, MOST_DEVICES, readDevices, readUsed, writeDevices, type LastUsed, type PairedDevice } from "@/lib/paired-devices";
import { dataRoot } from "./user-paths";

/**
 * The phones and tablets paired with this Bops (the Bops Android app): each reaches this server from another
 * device, over Tailscale or the internet, with a pairing code of its own. Only a hash of each code is kept here
 * (.data/remote.json, lib/paired-devices.ts), so the file can't be used to get in; the code itself is shown once, when
 * the user pairs, in the Bops window. Up to five. Pairing one again makes a new code for it and its old one stops
 * working at once; removing it does too, and leaves the others as they are. One that isn't used for 90 days ends.
 * proxy.ts checks the code on every request (the phone sends it as its bops_remote cookie) and notes when each device
 * was last used; what only the Bops window may do (Full access, a bot's settings) still needs the window.
 */

const file = () => join(dataRoot(), "remote.json");
const usedFile = () => join(dataRoot(), "remote-used.json");

function save(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, text, { mode: 0o600 });
  renameSync(tmp, path);
}

/** The devices as kept, or `broken` when the file is there and can't be read: then no device gets in. */
function read(): { devices: PairedDevice[]; broken: boolean } {
  if (!existsSync(file())) return { devices: [], broken: false };
  try {
    return { devices: readDevices(readFileSync(file(), "utf8")), broken: false };
  } catch {
    return { devices: [], broken: true };
  }
}
const readLastUsed = (): LastUsed => (existsSync(usedFile()) ? readUsed(readFileSync(usedFile(), "utf8")) : {});
/** Notes a use, or forgets a device's (null). */
function setUsed(changes: Record<string, number | null>) {
  const used = readLastUsed();
  for (const [id, at] of Object.entries(changes))
    if (at === null) delete used[id];
    else used[id] = at;
  save(usedFile(), JSON.stringify(used));
}
function keep(devices: PairedDevice[]) {
  if (devices.length) save(file(), writeDevices(devices));
  else rmSync(file(), { force: true });
}

/** A device as Settings shows it: never its hash. */
export type DeviceView = { id: string; name: string; created: number; used: number | null; ends: number; ended: boolean };

/** The paired devices, oldest first, and why there are none when their file can't be read. */
export function pairedDevices(): { devices: DeviceView[]; problem?: string } {
  const { devices, broken } = read();
  if (broken) return { devices: [], problem: "The list of paired devices can't be read, so none of them can connect. Pair each one again." };
  const now = Date.now();
  // One from before devices had an end date: its 90 days start now.
  const start = devices.filter((d) => endsAt(d, readLastUsed()) === null);
  if (start.length) setUsed(Object.fromEntries(start.map((d) => [d.id, now])));
  const used = readLastUsed();
  return {
    devices: devices.map((d) => ({ id: d.id, name: d.name, created: d.created, used: used[d.id] ?? null, ends: endsAt(d, used) ?? now, ended: ended(d, used, now) })),
  };
}

/** A name as typed, on one line and short; "Phone", "Phone 2" and so on when it's empty or taken by another device. */
function nameFor(asked: string | undefined, others: PairedDevice[]) {
  const name = (asked ?? "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 40).trim() || "Phone";
  const taken = new Set(others.map((d) => d.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) if (!taken.has(`${name} ${n}`.toLowerCase())) return `${name} ${n}`;
}

/**
 * A new code (256 random bits) for one more device, or for one that's paired already (`again`, its id: its old code stops
 * working at once). Devices that ended make room. `error`: nothing changed.
 */
export function pair(o: { name?: string; again?: string } = {}): { code: string; name: string } | { error: string } {
  const { devices, broken } = read();
  const used = readLastUsed();
  const now = Date.now();
  const old = o.again === undefined ? undefined : devices.find((d) => d.id === o.again);
  if (o.again !== undefined && !old) return { error: "That device isn't paired anymore." };
  const others = devices.filter((d) => d !== old && !ended(d, used, now));
  if (others.length >= MOST_DEVICES) return { error: `${MOST_DEVICES} devices are paired already. Remove one first.` };
  // A list that can't be read is set aside, not written over.
  if (broken) renameSync(file(), `${file()}.broken`);
  const code = randomBytes(32).toString("base64url");
  const name = nameFor(o.name?.trim() ? o.name : old?.name, others);
  keep([...others, { id: `d_${randomBytes(6).toString("hex")}`, name, hash: hashCode(code), created: now }]);
  const gone = devices.filter((d) => !others.includes(d) && Object.hasOwn(used, d.id));
  if (gone.length) setUsed(Object.fromEntries(gone.map((d) => [d.id, null])));
  return { code, name };
}

/** Removes one device: it stops working at once, the others go on. False when it isn't there. */
export function unpair(id: string): boolean {
  const { devices } = read();
  const left = devices.filter((d) => d.id !== id);
  if (left.length === devices.length) return false;
  keep(left);
  setUsed({ [id]: null });
  return true;
}

/**
 * Where a phone can reach this server: its Tailscale address first (100.64.0.0/10, reachable from
 * anywhere on the user's tailnet), then its home-network ones. The port is the server's.
 */
export function addresses(port = process.env.PORT ?? "3210") {
  const all = Object.values(networkInterfaces())
    .flat()
    .filter((a): a is NonNullable<typeof a> => !!a && a.family === "IPv4" && !a.internal)
    .map((a) => a.address);
  const tailnet = all.filter((a) => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(a));
  const home = all.filter((a) => !tailnet.includes(a) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a));
  const url = (a: string) => `http://${a}:${port}`;
  // Home-network addresses are listed for what they are, not offered to pair with: plain http on the
  // wifi would carry the pairing code where anyone on it could read it. Tailscale encrypts its own.
  return { tailnet: tailnet.map(url), home: home.map(url), public: process.env.BOPS_PUBLIC_URL?.startsWith("https://") ? process.env.BOPS_PUBLIC_URL : null };
}

/* ---------------- Tailscale's own state (the 22:29 report: installed and signed out reads as "install it") ---------------- */

export type TailscaleState = {
  /** The tailscale CLI was found on this computer. */
  installed: boolean;
  /** The CLI answered and its backend says a tailnet is connected (an address exists). */
  connected: boolean;
  /** The CLI answered but says a login is needed (the user's exact confusion: installed ≠ signed in). */
  needsLogin: boolean;
  /** The state string the CLI reported ("Running", "NeedsLogin", "Stopped", ...); absent when it didn't answer. */
  backend?: string;
};

const CANDIDATES =
  process.platform === "win32"
    ? [join(process.env.ProgramFiles ?? "C:\\Program Files", "Tailscale", "tailscale.exe"), join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Tailscale", "tailscale.exe")]
    : process.platform === "darwin"
      ? ["/Applications/Tailscale.app/Contents/MacOS/Tailscale", "/usr/local/bin/tailscale"]
      : ["/usr/bin/tailscale", "/usr/local/bin/tailscale"];

const cli = () => {
  for (const c of CANDIDATES) if (existsSync(c)) return c;
  return null;
};

let tailscaleCache: { at: number; state: TailscaleState } | null = null;
let tailscaleAsking: Promise<TailscaleState> | null = null;
const TAILSCALE_CACHE_MS = 10_000;
const TAILSCALE_TIMEOUT_MS = 4000;
const run = promisify(execFile);

const cached = (state: TailscaleState) => (tailscaleCache = { at: Date.now(), state }).state;

/** What this computer's Tailscale is doing, for the Phone card's step 2 to speak plainly: installed
 *  but signed out is the state users hit and the old copy got wrong (it said "install it"). Cached ten
 *  seconds: the card polls, and status is not free. Asked without blocking the server (the CLI can take
 *  seconds when its daemon is slow), with no console window on Windows, and once at a time: polls that
 *  come while it's being asked wait for the same answer. */
export function tailscaleState(): Promise<TailscaleState> {
  if (tailscaleCache && Date.now() - tailscaleCache.at < TAILSCALE_CACHE_MS) return Promise.resolve(tailscaleCache.state);
  if (tailscaleAsking) return tailscaleAsking;
  const bin = cli();
  if (!bin) return Promise.resolve(cached({ installed: false, connected: false, needsLogin: false }));
  // An interface check first: a 100.64/10 address means connected, whatever the CLI says after.
  if (addresses().tailnet.length) return Promise.resolve(cached({ installed: true, connected: true, needsLogin: false, backend: "Running" }));
  tailscaleAsking = (async () => {
    const state: TailscaleState = { installed: true, connected: false, needsLogin: false };
    try {
      const { stdout } = await run(bin, ["status", "--json"], { timeout: TAILSCALE_TIMEOUT_MS, encoding: "utf8", windowsHide: true });
      const j = JSON.parse(stdout) as { BackendState?: string };
      state.backend = j.BackendState;
      state.needsLogin = j.BackendState === "NeedsLogin";
    } catch {
      // The daemon may not be running at all; installed is still true and the wording covers it.
      state.backend = "unreachable";
    }
    return cached(state);
  })().finally(() => {
    tailscaleAsking = null;
  });
  return tailscaleAsking;
}
