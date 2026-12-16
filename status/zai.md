# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 09:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **32 of the audit's 39 failures pass on Windows** (30 wired in fork-ci-audit.yml; branch 09050dd). This run: the full web-check gate at the marathon's head — typegen exit 0, tsc exit 0, and lint had picked up the two-person stack's build artifacts under .scratch/ (6 "errors" in turbopack chunks, ~1076 warnings, all generated code); eslint now ignores .scratch/** like the other build outputs and lint is back to its exact baseline (0 errors, 35 warnings) — 09050dd. Remaining 7 reds all rulings-bound (isScript, onlyOurs, BOPS_RELAY_BIN, profiles' pause/slow-vault, bot-env's gate sweep) or Linux-only by nature (bops-repo-sh). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 37-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of TEN flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d, 09050dd).
**Updated (UTC):** 2026-12-16 09:15
