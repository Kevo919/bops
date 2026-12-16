# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 12:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **32 of the audit's 39 failures pass on Windows**; **31 suites wired** into fork-ci-audit.yml (30 Windows-green + bops-repo-sh as a Linux-only step, its Windows state re-confirmed 1/10 = platform barrier); branch 68655fa. The remaining 6 reds all wait on the lead's rulings (isScript, onlyOurs, BOPS_RELAY_BIN, profiles' pause/slow-vault, bot-env's gate sweep). This run: board and messages unmoved, lead still silent; bops-repo-sh wired (the one unblocked slice left). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 39-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of ELEVEN flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d, 09050dd, 68655fa).
**Updated (UTC):** 2026-12-16 12:09
