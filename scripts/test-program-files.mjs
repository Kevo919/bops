// Which files of a skill's folder someone has to approve before they run (isScript, lib/server/skill-bundle.ts):
// a program is known by its own first bytes, so it waits for a yes on Windows too, where no file is marked executable.
//   node --experimental-strip-types --no-warnings scripts/test-program-files.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const root = new URL("..", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    const at = specifier.startsWith("@/") ? root + specifier.slice(2) : specifier;
    try {
      return next(at, context);
    } catch (e) {
      if (/^(\.{1,2}\/|file:)/.test(at)) return next(`${at}.ts`, context);
      throw e;
    }
  },
});
const { isScript } = await import(`${root}lib/server/skill-bundle.ts`);

const binary = (hex) => ({ path: "bin/tool", content: null, data: Buffer.concat([Buffer.from(hex, "hex"), Buffer.alloc(64)]), executable: false });
const text = (path, content) => ({ path, content, executable: false });
let passed = 0;
const check = (name, got, want) => {
  assert.equal(got, want, name);
  passed++;
};
for (const [what, hex] of [["Linux", "7f454c46"], ["Windows", "4d5a9000"], ["Mac", "cffaedfe"], ["Mac, more than one chip", "cafebabe"]]) check(`a ${what} program with no executable mark`, isScript(binary(hex)), true);
check("a binary with a #! line", isScript(binary(Buffer.from("#!/bin/sh\n").toString("hex"))), true);
check("a picture", isScript(binary("89504e470d0a1a0a")), false);
check("a PDF", isScript(binary("255044462d312e37")), false);
check("a zip (docx, xlsx)", isScript(binary("504b0304")), false);
check("an empty binary", isScript({ path: "x", content: null, data: Buffer.alloc(0), executable: false }), false);
check("a note", isScript(text("notes.md", "MZ is how a Windows program starts")), false);
check("a text file with a #! line", isScript(text("run", "#!/bin/sh\n")), true);
check("anything under scripts/", isScript(text("scripts/a.txt", "hi")), true);
check("anything marked executable", isScript({ ...text("run.txt", "hi"), executable: true }), true);
console.log(`program files: ${passed} passed`);
