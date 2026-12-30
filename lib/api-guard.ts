import { timingSafeEqual } from "node:crypto";
import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ended, hashCode, readDevices, readUsed, type LastUsed, type PairedDevice } from "./paired-devices";
import { routineHookPath } from "./routine-hook";

/**
 * Who may call Bops' API. The server answers on every address the Mac has, but only the app on this
 * Mac may drive it: anyone else on the same wifi could otherwise sign it out and back in to their own
 * Orgo account, and any web page in the user's browser could post to it.
 *
 * - A request addressed to another host (a LAN or tailnet address, or a DNS-rebound name) may only
 *   reach the paths the tailnet calls, each of which proves itself (the bot's secret, the webhook
 *   signature): bot computers' app calls and the webhook relay (edge/).
 * - A request from a web page must come from the app's own origin.
 *
 * The Host header is the caller's to set, so this stops browsers, not a determined caller on the
 * same network. That needs the server bound to loopback, and then another way in for the tailnet
 * paths above.
 *
 * On the Mac app, only the Bops window may use the API, reads included: desktop/main.cjs gives this
 * server a token (BOPS_UI_TOKEN) and the window an httpOnly cookie with it, so every request must carry
 * it (lib/server/ui-token.ts). A page that reached this server some other way (a bot's Chrome on this
 * Mac, after a redirect) has the same origin but not the cookie, so it can neither act nor read (a bot
 * computer's VNC password, the Mac's windows, the chats). What else may come without it: the paths
 * that prove themselves (the tailnet's above, the cloud tunnel's with its own token), the app's
 * health (main.cjs asks it before the window loads), and bots' pages, read in a tab of their own or
 * the browser (made by bots, served sandboxed, nothing of the user's in them but what a bot put there).
 * A hosted server, or a dev server run outside the app, has no token, and this doesn't apply.
 *
 * A hosted server (BOPS_DATABASE_URL) is reached by its own name, so that name is the app's too:
 * BOPS_PUBLIC_HOST lists it (names, comma separated; behind a reverse proxy that rewrites Host, the
 * public name the browser uses). Without it, a hosted server takes any Host and keeps the origin check.
 */

/*
 * A paired phone (the Bops Android app, lib/server/remote.ts) carries its own pairing code as the bops_remote
 * cookie (or x-bops-remote). Up to five devices, each with a code of its own; their hashes are in .data/remote.json
 * (lib/paired-devices.ts), read again whenever that file changes, so removing one or pairing it again locks its old code
 * out at once. One that isn't used for 90 days stops working. With a code, a request may come from any address (the
 * phone reaches this server over Tailscale or the internet), and counts as the app's own for the window check below;
 * what only the Bops window may do still asks again in its route.
 * BOPS_REQUIRE_REMOTE=1 (a server on the internet, such as a VPS) lets nothing else in.
 */
const inData = (name: string) => join(process.cwd(), ".data", name);
/** A file of .data as it was last read, read again when it changed. Missing, or one `read` throws on: `none`. */
function kept<T>(name: string, read: (text: string) => T, none: T) {
  let stamp = "";
  let value = none;
  return () => {
    let now = "";
    try {
      const st = statSync(inData(name));
      now = `${st.mtimeMs}:${st.size}:${st.ino}`;
    } catch {}
    if (now === stamp) return value;
    stamp = now;
    value = none;
    try {
      if (now) value = read(readFileSync(inData(name), "utf8"));
    } catch {
      // Not read again until it changes.
    }
    return value;
  };
}
const devices = kept<PairedDevice[]>("remote.json", readDevices, []);
const lastUsed = kept<LastUsed>("remote-used.json", readUsed, {});
/** A use is noted at most this often: enough for "Last used" and for the 90 days, without a write for every call. */
const NOTE_EVERY_MS = 10 * 60_000;
/** What this server noted itself, for when the file can't be written. */
const noted = new Map<string, number>();
function noteUse(id: string, now: number) {
  if (now - Math.max(lastUsed()[id] ?? 0, noted.get(id) ?? 0) < NOTE_EVERY_MS) return;
  noted.set(id, now);
  try {
    const tmp = inData(`remote-used.json.${process.pid}.tmp`);
    writeFileSync(tmp, JSON.stringify({ ...lastUsed(), [id]: now }), { mode: 0o600 });
    renameSync(tmp, inData("remote-used.json"));
  } catch {
    // The use still counts while this server runs (noted).
  }
}
/** A cookie's value as the request carries it (the first of that name), or undefined. */
const cookieOf = (request: Request, name: string) => new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(request.headers.get("cookie") ?? "")?.[1];
const codeOf = (request: Request) => cookieOf(request, "bops_remote") ?? request.headers.get("x-bops-remote") ?? "";
function fromPhone(request: Request) {
  const code = codeOf(request);
  if (code.length < 32) return false;
  const got = Buffer.from(hashCode(code));
  // Every device is looked at every time, each in constant time: how long it takes says nothing about which one it was.
  let found: PairedDevice | undefined;
  for (const d of devices()) if (timingSafeEqual(got, Buffer.from(d.hash))) found = d;
  if (!found) return false;
  const now = Date.now();
  const used = { ...lastUsed() };
  if (noted.has(found.id)) used[found.id] = Math.max(used[found.id] ?? 0, noted.get(found.id)!);
  if (ended(found, used, now)) return false;
  noteUse(found.id, now);
  return true;
}

/*
 * Wrong codes: after 20 from one address in 10 minutes, that address hears "wait a minute" instead of the usual no.
 * Only for calls that are turned down anyway: a device with a good code is never kept out by another one's wrong codes
 * (behind Tailscale's own proxy, every device comes from the same address), and the Bops window isn't counted.
 */
const WRONG_MOST = 20;
const WRONG_WITHIN_MS = 10 * 60_000;
const WRONG_WAIT_MS = 60_000;
const wrong = new Map<string, { since: number; count: number; until: number }>();
/** How long this address has to wait now, in ms, after one more wrong code from it (0: it doesn't). */
function wrongCode(address: string, now: number): number {
  const w = wrong.get(address) ?? { since: now, count: 0, until: 0 };
  if (w.until > now) return w.until - now;
  if (now - w.since >= WRONG_WITHIN_MS) Object.assign(w, { since: now, count: 0 });
  w.count++;
  if (w.count > WRONG_MOST) Object.assign(w, { since: now, count: 0, until: now + WRONG_WAIT_MS });
  // The address that came last goes last, and only the newest 500 are kept.
  wrong.delete(address);
  wrong.set(address, w);
  if (wrong.size > 500) wrong.delete(wrong.keys().next().value!);
  return w.until > now ? w.until - now : 0;
}
const REQUIRE_REMOTE = process.env.BOPS_REQUIRE_REMOTE === "1";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const TAILNET_PATHS = new Set(["/api/apps/call", "/api/phone/agentphone", "/api/phone/openai", "/api/channels/slack/events"]);
/** Handed over by Bops Cloud's tunnel (lib/server/cloud-tunnel.ts), which proves itself with its own token. */
const TUNNEL_PATHS = new Set(["/api/cloud/event"]);
const READS = new Set(["GET", "HEAD"]);
/**
 * Reads anyone on this Mac's loopback may make: the app's health, bots' pages, the page of an app a bot
 * made (its code, which may hold what the chat gave it to start with, but never what it keeps: an id of
 * 128 random bits, made-apps.ts; it loads in a session of its own that has no window token,
 * desktop/app-frames.cjs), files bots linked once the user opened them (unguessable ids), and documents a
 * bot made for the owner (docs.ts: plain Office files built by Bops' own code, served as attachments
 * with nosniff; their ids are 64 random bits, and the route itself answers 404 for anything but
 * /^docs_[a-f0-9]{16}$/). A download link is clicked as a navigation, which the shell's download
 * handler or a new tab may make without the window's cookie - same as pages and files, it must not 403.
 */
const OPEN_READS = (path: string) =>
  path === "/api/health" || path.startsWith("/api/pages/") || path.startsWith("/api/files/") || path.startsWith("/api/docs/") || /^\/api\/made-apps\/[^/]+\/view$/.test(path);

/** The window's token, from its cookie or (desktop/main.cjs's own calls) its header, the same in constant time. */
function fromWindow(request: Request, want: string) {
  const got = cookieOf(request, "bops_window") ?? request.headers.get("x-bops-window") ?? "";
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

const hostname = (host: string) => host.replace(/:\d+$/, "").toLowerCase();

const PUBLIC = new Set(
  (process.env.BOPS_PUBLIC_HOST ?? "")
    .split(",")
    .map((h) => hostname(h.trim()))
    .filter(Boolean),
);
const HOSTED = !!process.env.BOPS_DATABASE_URL;

/** A name the app is served under: this Mac's loopback, or a hosted server's own. */
const ours = (name: string) => LOOPBACK.has(name) || PUBLIC.has(name) || (HOSTED && !PUBLIC.size);

/** Why this call to the API is turned down (its answer), or null when it may go on. */
export function refused(request: Request): Response | null {
  const phone = fromPhone(request);
  const no = turnedDown(request, phone);
  const token = process.env.BOPS_UI_TOKEN;
  if (!no || phone || !codeOf(request) || (token && fromWindow(request, token))) return no;
  const wait = wrongCode((request.headers.get("x-forwarded-for") ?? "").split(",").at(-1)!.trim() || "unknown", Date.now());
  return wait ? Response.json({ error: "Too many wrong pairing codes. Wait a minute, then try again." }, { status: 429, headers: { "retry-after": String(Math.ceil(wait / 1000)) } }) : no;
}

function turnedDown(request: Request, phone: boolean): Response | null {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  const path = new URL(request.url).pathname;
  const method = request.method.toUpperCase();
  if (!phone && !ours(hostname(host)) && !TAILNET_PATHS.has(path) && !routineHookPath(method, path)) return new Response("Not allowed", { status: 403 });
  if (origin) {
    let from = "";
    try {
      from = new URL(origin).host;
    } catch {}
    // (A sandboxed page, like the ones bots make, sends "null": not the app either.)
    if (from.toLowerCase() !== host.toLowerCase() && !PUBLIC.has(hostname(from))) return new Response("Not allowed", { status: 403 });
  }
  const token = process.env.BOPS_UI_TOKEN;
  // What only this desktop's own window may do: never a paired phone, a hosted browser or another address.
  const desktop = () => !!token && LOOPBACK.has(hostname(host)) && !request.headers.has("x-bops-remote") && cookieOf(request, "bops_remote") === undefined && fromWindow(request, token);
  // Local CLI accounts belong to this desktop, never to a paired phone or hosted browser.
  if ((path === "/api/local-subscriptions" || path === "/api/pc-task-runner") && !desktop()) return Response.json({ error: "Local subscriptions are only available in the desktop app." }, { status: 403 });
  // Service keys (Settings, Services) are saved and checked from this desktop's window only; anyone else reads status.
  if (path === "/api/services" && method !== "GET" && !desktop()) return Response.json({ error: "Only the owner can add keys, in the Bops app on this PC." }, { status: 403 });
  // Agents you run (Settings): the owner's own agents, seen and changed from this desktop's window only, by anyone's method.
  if (path === "/api/agent-instances" && !desktop()) return Response.json({ error: "Only the owner can see and change the agents you run, in the Bops app on this PC." }, { status: 403 });
  const open = routineHookPath(method, path) || TAILNET_PATHS.has(path) || TUNNEL_PATHS.has(path) || method === "OPTIONS" || (READS.has(method) && OPEN_READS(path));
  if (token && !open && !phone && !fromWindow(request, token)) return Response.json({ error: "Only the Bops app can do that." }, { status: 403 });
  // On the internet (BOPS_REQUIRE_REMOTE=1): only the paired phone, and the paths that prove themselves. Not "this
  // machine" by its Host header, which any caller can set; a VPS pairs with scripts/pair-phone.mjs instead.
  if (REQUIRE_REMOTE && !phone && !open) return Response.json({ error: "Pair this device in the Bops app first." }, { status: 401 });
  return null;
}
