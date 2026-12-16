# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 02:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch ab1b76f, 0 behind / 44 ahead of origin/windows-port; typegen/tsc/lint verified Dec 2; spot checks re-confirmed 01:15 UTC Dec 16: push-guard 19/19, procedures 23/23, skills-v2 24/24, site 14/14), and all 8 remaining reds are diagnosed down to file and line (`tests/2026-11-23-0335-zai-task90-status.md`). This run: lightweight board check only — nothing new since 01:19 UTC; still waiting on the lead. No code changed, no new runs; no PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 34-day silence holds everything: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of the three product commits (921b35c, 1384288, 3eebd4f).
**Updated (UTC):** 2026-12-16 02:08
