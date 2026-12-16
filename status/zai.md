# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 13:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **33 of the audit's 39 failures now observed green** — 32 on Windows + **bops-repo-sh on Linux: 11 passed, 0 failed** (WSL Ubuntu, portable node v24.24.0, committed LF bytes of HEAD 68655fa; method and the CRLF trap recorded in the living status). 31 suites wired into fork-ci-audit.yml; branch 9b15cc0. The remaining 6 reds all wait on the lead's rulings (isScript, onlyOurs, BOPS_RELAY_BIN, profiles' pause/slow-vault, bot-env's gate sweep). No PR (lead holds new PRs), nothing reviewed; the runner's own first Linux observation still waits on fork-ci-audit.yml reaching main.
**Calls:** none placed.
**Blockers:** the lead's 39-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of TWELVE flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d, 09050dd, 68655fa, 9b15cc0).
**Updated (UTC):** 2026-12-16 13:26
