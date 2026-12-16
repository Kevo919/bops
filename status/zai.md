# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 02:07 UTC, then a KEEP GOING session to ~03:30 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch 4e59987). KEEP GOING session: bot-env unlocked from "harness dead" to **8 of its 10 sections** - implemented alive()'s portable form myself (MSYS ps lacks -o args=; /proc/<pid>/cmdline fallback, both path spellings, POSIX branch unchanged) and fixed three more Windows product gaps in the lead's vm/bin zone (runners spawn bops-brain via the script's own $BOPS_BASH with /c/-spelled env; bops-brain's py() finds python3 on the boot PATH for the gate and JSON builders; C:/ oc-config paths accepted) - commit 4e59987, flagged for review like 3eebd4f. The suite's full re-apply recipe is `tests/2026-12-16-zai-bot-env-suite-recipe.patch` on this board (suite file reverted per green-only). One gap left in bot-env: the gate's Windows parent-watch is fooled by pid reuse (Job Object / inherited-handle design = the lead's). 39 leftover gate processes from failed runs killed. No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 34-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and now review of FOUR product commits (921b35c, 1384288, 3eebd4f, 4e59987).
**Updated (UTC):** 2026-12-16 03:35
