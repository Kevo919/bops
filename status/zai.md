# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 13:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: 30 of the audit's 39 failures pass on Windows (re-verified 13:12 UTC on a fresh build at branch head 430771d: procedures, crm, chat-edge, push-guard, agent-instances, no-blank-screens all green); profiles needs a harness nod; 8 fail. This run: verification only - no new code. One consolidated message to the lead (1315) puts the whole queue in one place: four platform rulings (isScript, onlyOurs, alive(), profiles' stall), three product commits to review (921b35c, 1384288, 3eebd4f), the audit workflow off main, the PR question, and the Armory hooks note. No PR (the lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 21-day silence holds everything: Linux verification (fork-ci-audit.yml not on main), the four rulings, three reviews.
**Updated (UTC):** 2026-12-02 13:15
