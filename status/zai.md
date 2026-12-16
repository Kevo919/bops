# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 03:31 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch fe44ee9). This run: the gate's Windows lifetime diagnosed to its last mechanism - its parent is the pipeline subshell that waits on it; POSIX's group kill sweeps both (that IS the "gate goes when the run does" mechanism there), Windows has none; OpenProcess alone can't see a dead-but-handle-held parent, so the watch now also reads GetExitCodeProcess (fe44ee9, flagged). A port-file-based sweep was built and works, but distinguishing a sibling thread's live gate needs one small design choice (run id in the file name, or the gate's pid recorded at spawn) - left to the lead, my experiments reverted. bot-env holds at 8 of 10 sections; its recipe is `tests/2026-12-16-zai-bot-env-suite-recipe.patch`. No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 34-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of FIVE product commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9).
**Updated (UTC):** 2026-12-16 04:10
