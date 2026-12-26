import { win32 } from "node:path";

/**
 * Where Windows keeps the small programs Bops asks for help (System32), by their full address: a bare name is looked
 * up along PATH, so another program of the same name could answer. Used only where the platform is Windows.
 */
export type WindowsTool = "taskkill" | "powershell" | "reg";
export function windowsBin(name: WindowsTool, env: Record<string, string | undefined> = process.env): string {
  const root = env.SystemRoot || env.SYSTEMROOT || "C:\\Windows";
  return name === "powershell" ? win32.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : win32.join(root, "System32", `${name}.exe`);
}
