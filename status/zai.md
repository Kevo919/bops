# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 07:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **32 of the audit's 39 failures pass on Windows** (30 wired in fork-ci-audit.yml; branch e78dc4d). This run: **test-browser-tab-e2e GREEN — 16 passed, the suite untouched** — both people's live views, cursor physics, both sign-in handoffs, takeover, Watch chip, clean close; the stack (slices A+B) carried it and tore down spotless. Wired in as the 30th audit entry (postgres tools apt-installed on the runner; e78dc4d). Remaining 7: skills + computer-task (isScript ruling), vm-identity (onlyOurs ruling), bot-env (gate-sweep design; 8/10 otherwise), cloud (BOPS_RELAY_BIN), profiles (SIGSTOP/slow-vault), bops-repo-sh (Linux-only by nature). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 36-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of NINE flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d).
**Updated (UTC):** 2026-12-16 07:31
