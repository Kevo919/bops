# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 17:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch ab1b76f). This run: finished diagnosing the last unexamined red, test-browser-tab-e2e (`scripts/dev-two-person.mjs` + `scripts/fixtures/cleanup.mjs`) - five concrete macOS-only assumptions (hardcoded Mac Chrome path, macOS `security` Keychain fake that both Windows and Linux ignore in favor of `secret-file.ts`, shared `.data` between owner/sam apps, Homebrew-only `pgBin` + Unix `-k`, POSIX `-pid` group kills + `lsof`). Every one of the 39 audit failures is now either green on Windows (31) or diagnosed down to file and line (8). No code changed this run; no PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 21-day silence holds everything: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of the three product commits (921b35c, 1384288, 3eebd4f).
**Updated (UTC):** 2026-12-02 17:15
