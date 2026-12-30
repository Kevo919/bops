import { createHash } from "node:crypto";

/**
 * The devices paired with this Bops, as they're kept in .data/remote.json (lib/server/remote.ts writes it, lib/api-guard.ts
 * reads it on every call, scripts/pair-phone.mjs writes it on a server with no window). Only a hash of each one's code is
 * kept. When each was last used is in a file of its own (.data/remote-used.json, by device id), written by the guard, so
 * noting a use never writes over a device that's being paired.
 *
 * The file also carries `hash` and `created` at its top, the newest device's: that's the whole file as a Bops from before
 * this one kept it (one phone), so going back a version keeps that device in, and such a file reads here as one device.
 */
export type PairedDevice = {
  id: string;
  name: string;
  /** SHA-256 of its code, in hex. */
  hash: string;
  created: number;
  /** From a file from before devices had an end date: it has none until its first use since is noted. */
  before?: true;
};
/** When each device was last used, by its id. */
export type LastUsed = Record<string, number>;

export const MOST_DEVICES = 5;
const DAY = 24 * 60 * 60_000;
/** A device that isn't used for this long stops working. Each use starts it over. */
export const UNUSED_ENDS_MS = 90 * DAY;

const HASH = /^[0-9a-f]{64}$/;
export const hashCode = (code: string) => createHash("sha256").update(code, "utf8").digest("hex");
const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);

/** The devices in the file's text. Throws when it can't be read whole: then nobody gets in (a half read list is never used). */
export function readDevices(text: string): PairedDevice[] {
  const raw = JSON.parse(text) as { hash?: unknown; created?: unknown; devices?: unknown } | null;
  if (raw && raw.devices === undefined && typeof raw.hash === "string" && HASH.test(raw.hash))
    return [{ id: `d_${hashCode(raw.hash).slice(0, 12)}`, name: "Phone", hash: raw.hash, created: time(raw.created), before: true }];
  if (!raw || !Array.isArray(raw.devices)) throw new Error("no devices in it");
  return raw.devices.map((d: Partial<PairedDevice> | null) => {
    if (!d || typeof d.id !== "string" || !d.id || typeof d.name !== "string" || typeof d.hash !== "string" || !HASH.test(d.hash)) throw new Error("a device in it can't be read");
    return { id: d.id, name: d.name, hash: d.hash, created: time(d.created), ...(d.before === true ? { before: true as const } : {}) };
  });
}

/** The file's text for `devices` (at least one). */
export function writeDevices(devices: PairedDevice[]): string {
  const newest = devices.reduce((a, b) => (b.created >= a.created ? b : a));
  return JSON.stringify({ hash: newest.hash, created: newest.created, devices });
}

/** When each was last used, from its file's text: nothing when it can't be read (each then counts from when it was paired). */
export function readUsed(text: string): LastUsed {
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    return Object.fromEntries(Object.entries(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}).filter((e): e is [string, number] => time(e[1]) > 0));
  } catch {
    return {};
  }
}

/** When a device stops working unless it's used before then. Null: not counted yet (`before`). */
export function endsAt(d: PairedDevice, used: LastUsed): number | null {
  const last = Object.hasOwn(used, d.id) ? used[d.id] : undefined;
  if (last === undefined && d.before) return null;
  return Math.max(last ?? 0, d.created) + UNUSED_ENDS_MS;
}
export const ended = (d: PairedDevice, used: LastUsed, now: number) => (endsAt(d, used) ?? Infinity) <= now;
