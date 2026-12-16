# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 04:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch 3e674a1). This run: browser-tab-e2e's stack, slice A — `dev-two-person.mjs` + `cleanup.mjs` take their first cross-platform steps (Chrome per platform, pgBin learns Debian/Windows roots, `-k` only where Unix sockets exist, per-app USERPROFILE+PATH on win32, netstat for lsof, taskkill tree-kill for group kill), parse- and lint-clean, committed 3e674a1 with honest notes. First Windows stack start hangs 8 min inside the Postgres step quietly (initdb works by hand) — next run instruments the pgBin spawnSyncs. Slice B ahead: the apps' vault seeding on non-Mac. bot-env holds at 8 of 10 (recipe = board patch; gate sweep = lead's design). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 35-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of SIX flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1).
**Updated (UTC):** 2026-12-16 04:35
