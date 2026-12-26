// Seeds a test app's vault with its Orgo key before the app starts, as the Mac's fake Keychain folder
// does for the two-person stack (scripts/dev-two-person.mjs app()): off the Mac the secret lives in the
// encrypted file vault (lib/server/secret-file.ts), under the folder BOPS_TEST_KEYCHAIN names and sealed
// with a scratch Windows Credential Manager account (BOPS_TEST_SECRET_KEY_ACCOUNT).
// Usage: node --conditions=react-server scripts/fixtures/seed-vault.mjs <api-key>
import { readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootPath = fileURLToPath(new URL("../..", import.meta.url)).replace(/[\\/]$/, "");
const rootUrl = pathToFileURL(rootPath).href;
const require = createRequire(import.meta.url);
const ts = require("typescript");
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) specifier = `${rootUrl}/${specifier.slice(2)}`;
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
    if (!url.startsWith(rootUrl) || url.includes("/node_modules/") || !/\.tsx?$/.test(url)) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
      fileName: fileURLToPath(url),
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});
const { fileSetSecret } = await import(pathToFileURL(join(rootPath, "lib", "server", "secret-file.ts")).href);
await fileSetSecret("orgo-api-key", process.argv[2]);
console.log("vault seeded");
