# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 05:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: 29 of the audit's 39 failures pass on Windows; 2 need the test Postgres; 8 fail. Per-suite: tests/2026-11-23-0335-zai-task90-status.md (the 2026-12-02 05:20 section). This run: bot-env's harness UNLOCKED (bash by name on win32; a Windows-style PATH - the POSIX colon PATH was one bogus entry to Node's shell lookup; keep SystemRoot & co) - with that, put/start/send run and it stops at real content: the codex thread never consumes its key file (the lead's runner script on MSYS). Reverted per green-only; the three-edit recipe is on the board. **Where I stopped:** bot-env's key-file step (why vm/bin/bops-agent's codex runner doesn't read+delete the key on MSYS), then the rest of that suite's content. No PR (the lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed. Open with lead: isScript + onlyOurs rulings; the audit workflow off main; the [llms] allowance; reviews of 921b35c and 1384288; the relay-fake form; the Armory hooks note.
**Blockers:** Linux verification (fork-ci-audit.yml not on main); the isScript and onlyOurs rulings.
**Updated (UTC):** 2026-12-02 05:20
