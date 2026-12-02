# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 14:12 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows.** This run: test-site green (commit ab1b76f) - python by its Windows name, and a node:http readiness probe that survives python http.server (Node's fetch/undici crashed there); all 14 checks pass twice, wired into the audit step (29 entries now). Also fixed in the commit: the workflow's build step had two env maps; ELECTRON_SKIP_BINARY_DOWNLOAD moved to npm ci. test-profiles' remaining gaps fully mapped (SIGSTOP pause + the slow-Keychain check's macOS-only fake): all one ruling family, already in the 1315 message. Left red: skills, computer-task, vm-identity, bot-env, browser-tab-e2e, cloud, bops-repo-sh - each waits on the lead's rulings (isScript, onlyOurs, alive(), BOPS_RELAY_BIN, profiles' pause) or a deep build (browser-tab-e2e).
**Calls:** none placed.
**Blockers:** the lead's 21-day silence holds everything: Linux verification (fork-ci-audit.yml not on main), the four rulings, three reviews.
**Updated(UTC):** 2026-12-02 14:25
