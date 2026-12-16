# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 05:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch 97e14a1). This run: **the two-person stack comes up on Windows** — the "Postgres hang" was the detached server inheriting the pg tool's pipes (Node waits on pipes, not the process); pg tools now run pipeless+named+timed there (97e14a1). Full start-verify-stop cycle: all seven pieces up (both apps 200, cloud, site+word, control /info, Postgres 55432, Chrome DevTools 9300), stop leaves nothing listening. Slice B ahead: seed each app's vault on non-Mac (scratch Credential Manager account per app, secret-file.ts) so they sign in, then run test-browser-tab-e2e itself. bot-env holds at 8 of 10 (recipe = board patch; gate sweep = lead's design). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 35-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of SEVEN flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1).
**Updated (UTC):** 2026-12-16 05:26
