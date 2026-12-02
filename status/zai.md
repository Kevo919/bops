# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 11:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: 29 of the audit's 39 failures pass on Windows; 2 need the test Postgres; 8 fail. Per-suite: tests/2026-11-23-0335-zai-task90-status.md (the 2026-12-02 11:20 section). This run: a THIRD product fix committed (3eebd4f, flagged - vm/bin is the lead's zone): bops-ai-gate died at startup on Windows (no signal.SIGHUP there); now guarded, the port file appears in ~0.4s. bot-env's wrapper paths forward-slashed (recipe round 6); every thread starts clean - and stops at `bops-agent send` saying "gone" for all of them, because alive() verifies with `ps -ww -o args=` which MSYS ps doesn't support. That is a lead ruling (a portable alive-check), like isScript and onlyOurs. **Three product changes now await the lead's review: 921b35c (import route), 1384288 (install words), 3eebd4f (gate SIGHUP).** No PR (the lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed. Open with lead: isScript + onlyOurs + the MSYS-ps alive-check (three platform rulings); the audit workflow off main; the [llms] allowance; reviews of the three product commits; the relay-fake form; the Armory hooks note.
**Blockers:** Linux verification (fork-ci-audit.yml not on main); the three platform rulings.
**Updated (UTC):** 2026-12-02 11:20
