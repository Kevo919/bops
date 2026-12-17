# WSL Linux observation recipe (zai, task 90)

How the Linux-side observations recorded in `2026-11-23-0335-zai-task90-status.md` were made, so
nobody re-pays the tuition. Scope: observing a suite the way the fork-ci-audit runner will see it,
without waiting for `fork-ci-audit.yml` to land on main.

## The five rules

1. **One `wsl.exe` invocation does everything.** The WSL VM idles out (~a minute) between calls and
   `/tmp` is wiped: download node, extract the tree, and run the suites in a single `bash -c`.
2. **Observe committed bytes, not the PC's working tree.** The Windows checkout is CRLF
   (`i/lf w/crlf`); Linux bash on CRLF fails every check with red herrings: `set: pipefail: invalid
   option name`, `umask: 077: octal number out of range`, `$'\r': command not found`. And plain
   `git archive` honors `core.autocrlf` too - use:
   `git -c core.autocrlf=false -c core.eol=lf archive HEAD -o /tmp/bops-lf.tar`
3. **Portable, checksum-verified node, matching CI's version** (24): fetch
   `node-v24.x.y-linux-x64.tar.gz` + `SHASUMS256.txt` from `https://nodejs.org/dist/latest-v24.x/`,
   `sha256sum -c`, extract under `/tmp`. No system changes; `/tmp` self-cleans when the VM idles.
4. **Print every result; never let `set -e` near a result loop.** A failing suite inside `$(...)`
   aborts the whole script silently. `set -e` for setup, `set +e` before the loop. On failure print
   the *head* of the output (Node names the missing module up top); the tail is stack frames.
5. **Timeouts per suite, honestly generous.** push-guard takes ~6 minutes even on Windows; a 60s
   timeout reads as a failure that isn't.

## Two shapes

**Archive shape** (most suites): extract the LF tarball to `/tmp/obs`, `cd` in, run
`node [--conditions=react-server] scripts/test-X.mjs` exactly as the workflow's entry spells it.

**Shared-clone shape** (suites that clone their own repo - push-guard does): the archive has no
`.git`. Instead: `git clone --shared /mnt/c/<real checkout> /tmp/pgrepo`, set a scratch git identity,
run the suite from inside the clone. The Linux clone materializes LF from the index.

## What it can and cannot reach

Can: suites needing only node builtins (even through `registerHooks` + type-stripping of app TS, when
the imported graph itself avoids npm packages). Observed green this way: bops-repo-sh, app-labels,
vault, asks, chain, crawl-low-1/2, cursor-path, page-script, permission, state-merge, push-guard.

Cannot (needs the runner's own `npm ci` / `npx next build` / Postgres service; failures are
precondition-shaped, not Linux bugs): anything importing `pg`, `openai`, `server-only`, `typescript`
(via transpiling hooks), or reading `.next` build output. Duplicating `npm ci` + `next build` in WSL
is a heavy job that re-derives what the workflow itself does - don't; land the workflow instead.

## Bookkeeping

Record each observation in the living status file with: suites + exact counts, node version, HEAD
observed, and which shape was used. Never promote a precondition-failure to "Linux-broken" without
ruling the precondition out first.
