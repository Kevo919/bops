// A stand-in program for a test: `name` in folder `bin`, running the Node script `script` with the same words, input
// and output. Elsewhere it's a small shell script; Windows starts only real programs, so there it's a tiny one made with
// the compiler Windows brings. Answers its path.
import { execFileSync } from "node:child_process";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function standInProgram(bin, name, script) {
  if (process.platform !== "win32") {
    const at = join(bin, name);
    writeFileSync(at, `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`);
    chmodSync(at, 0o755);
    return at;
  }
  const at = join(bin, `${name}.exe`);
  const source = join(bin, `${name}.cs`);
  writeFileSync(
    source,
    `using System; using System.Diagnostics;
class P { static int Main() {
  char q = (char)34; string c = Environment.CommandLine; int i = c[0] == q ? c.IndexOf(q, 1) + 1 : c.IndexOf(' '); if (i < 0) i = c.Length;
  var s = new ProcessStartInfo(@"${process.execPath}", q + @"${script}" + q + c.Substring(i)); s.UseShellExecute = false;
  var p = Process.Start(s); p.WaitForExit(); return p.ExitCode; } }`,
  );
  execFileSync(
    join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
    ["-NoProfile", "-NonInteractive", "-Command", "Add-Type -Path $env:STAND_IN_CS -OutputAssembly $env:STAND_IN_EXE -OutputType ConsoleApplication"],
    { env: { ...process.env, STAND_IN_CS: source, STAND_IN_EXE: at }, stdio: ["ignore", "ignore", "inherit"] },
  );
  return at;
}
