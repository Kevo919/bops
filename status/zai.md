# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 08:07 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **32 of the audit's 39 failures pass on Windows** (30 wired in fork-ci-audit.yml; branch e78dc4d). This run: dee6dd2 regression sweep complete — test-vault ALL PASSED, delete-messages-cloud 5/5, and test-cloud's full run ends at its known pre-existing stop (`timed out waiting for the relay running`, the queued BOPS_RELAY_BIN ruling) with the vault parts ahead of it working: no regression anywhere. Remaining 7 reds: skills + computer-task (isScript ruling), vm-identity (onlyOurs ruling), bot-env (gate-sweep design; 8/10 otherwise), cloud (BOPS_RELAY_BIN), profiles (SIGSTOP/slow-vault), bops-repo-sh (Linux-only by nature). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 36-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of NINE flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d).
**Updated (UTC):** 2026-12-16 08:25
