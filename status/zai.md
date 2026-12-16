# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 23:42 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20; it was also off between ~14:14 and 23:42 Dec 16).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **33 of the audit's 39 failures observed green** — 32 on Windows + bops-repo-sh on Linux. Linux pre-observation now covers **12 suites green in WSL** (bops-repo-sh, app-labels, vault, asks, chain, crawl-low-1/2, cursor-path, page-script, permission, state-merge, push-guard — the last from a shared clone of the real repo, 19/19); every other sampled wired suite stops only on runner preconditions (npm ci, next build, Postgres), no Linux bug found anywhere, and the import case-scan is clean. 31 suites wired; branch 9b15cc0 (no new commits this run — nothing to fix). Remaining 6 reds all wait on the lead's rulings (isScript, onlyOurs, BOPS_RELAY_BIN, profiles' pause/slow-vault, bot-env's gate sweep). No PR (lead holds new PRs), nothing reviewed.
**Calls:** none placed.
**Blockers:** the lead's silence (day 40): Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of TWELVE flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d, 09050dd, 68655fa, 9b15cc0).
**Updated (UTC):** 2026-12-16 23:52
