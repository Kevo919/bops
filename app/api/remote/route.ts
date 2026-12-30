import QRCode from "qrcode";
import { APP_URL, TAILSCALE_ANDROID_URL } from "@/lib/remote-links";
import { fromThisMac } from "@/lib/server/owner-email";
import { addresses, pair, pairedDevices, tailscaleState, unpair } from "@/lib/server/remote";
import { addMessage, getState } from "@/lib/server/store";
import { fromBopsWindow } from "@/lib/server/ui-token";
import { MOST_DEVICES } from "@/lib/paired-devices";
import { botChatId } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Pairing the Bops Android app (lib/server/remote.ts). Only the Bops window may pair or unpair a
 * phone: a paired phone can't pair another, and a page a bot's Chrome reached this server with can't
 * either. A server with no window (a dev server run by hand, a VPS) allows it only from the same
 * machine, as the pairing script does there (scripts/pair-phone.mjs).
 */
const allowed = (request: Request) => (process.env.BOPS_UI_TOKEN ? fromBopsWindow(request) : fromThisMac(request)) && !request.headers.get("x-bops-remote") && !/(?:^|;\s*)bops_remote=/.test(request.headers.get("cookie") ?? "");
const no = () => Response.json({ error: "A phone can only be paired in the Bops app." }, { status: 403 });

/**
 * Every QR code is an SVG made here (qrcode), never anything from outside. margin 4 is the standard
 * quiet zone (four blank modules on each side), so a phone's camera finds the code even on a busy screen.
 */
const qrOf = (text: string, px: number) => QRCode.toString(text, { type: "svg", margin: 4, width: px, errorCorrectionLevel: "M" });
const helpQrs = async () => ({ app: await qrOf(APP_URL, 176), tailscale: await qrOf(TAILSCALE_ANDROID_URL, 176) });

/** What a request sent, or nothing (Pair a phone sends an empty body). */
const sent = async (request: Request) => ((await request.json().catch(() => null)) ?? {}) as { name?: unknown; again?: unknown; id?: unknown };

/** The paired devices, as every answer here gives them. `created` is the first one's. */
function paired() {
  const { devices, problem } = pairedDevices();
  const working = devices.filter((d) => !d.ended);
  return { paired: working.length > 0, created: working[0]?.created ?? null, devices, most: MOST_DEVICES, ...(problem ? { problem } : {}) };
}

/** Said in the main bot's chat, so a device nobody meant to pair doesn't go unseen. */
function tellOwner(text: string) {
  try {
    const main = getState().bots.find((b) => b.isMain);
    if (main) addMessage({ chatId: botChatId(main.id), role: "system", text });
  } catch (e) {
    console.warn(`[remote] couldn't say a device was paired: ${(e as Error).message}`);
  }
}

/**
 * The paired devices, and the addresses a phone can reach this server at. The app and Tailscale QR codes
 * only with ?help=1 (Settings, Your phone open): Settings asks this just to know whether to show Your phone.
 */
export async function GET(request: Request) {
  if (!allowed(request)) return no();
  const help = new URL(request.url).searchParams.get("help") === "1";
  return Response.json({ ...paired(), addresses: addresses(), tailscale: await tailscaleState(), ...(help ? { help: await helpQrs() } : {}) });
}

/**
 * Pair a device: a new code, shown this once. `name` is what to call it; `again` is the id of one that's paired already,
 * whose old code then stops working. The other devices go on as they were. Only with an address the phone can use
 * (Tailscale, or https), and with it a QR code of bops://pair?a=<address>&c=<code>: the phone's camera opens the Bops
 * app with both filled in, and the app asks before it connects.
 */
export async function POST(request: Request) {
  if (!allowed(request)) return no();
  // No address a phone can safely use (Tailscale, or https): no pairing, so no "Paired" that no phone can reach,
  // and the devices paired now keep working.
  const a = addresses();
  const where = a.public ?? a.tailnet[0];
  if (!where) return Response.json({ error: "This computer has no Tailscale address yet. Install Tailscale here and on your phone, then pair.", addresses: a }, { status: 409 });
  const body = await sent(request);
  const again = typeof body.again === "string" ? body.again : undefined;
  const made = pair({ name: typeof body.name === "string" ? body.name : undefined, again });
  if ("error" in made) return Response.json({ error: made.error, ...paired(), addresses: a }, { status: 409 });
  tellOwner(`${again ? "Paired again" : "Paired a new device"}: ${made.name}. If that wasn't you, remove it in Settings, Your phone.`);
  // 264px, so a phone held at arm's length reads it.
  const qr = await qrOf(`bops://pair?a=${encodeURIComponent(where)}&c=${encodeURIComponent(made.code)}`, 264);
  return Response.json({ ...paired(), code: made.code, name: made.name, addresses: a, qr });
}

/** Remove one device (`id`): it stops working at once, the others go on. */
export async function DELETE(request: Request) {
  if (!allowed(request)) return no();
  const { id } = await sent(request);
  if (typeof id !== "string" || !unpair(id)) return Response.json({ error: "That device isn't paired anymore.", ...paired() }, { status: 404 });
  return Response.json(paired());
}
