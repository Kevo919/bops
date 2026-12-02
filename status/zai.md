# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 12:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: 30 of the audit's 39 failures pass on Windows; 1 (profiles) needs a harness nod, not just the DB; 8 fail. Per-suite: tests/2026-11-23-0335-zai-task90-status.md (the 2026-12-02 12:15 section). This run: test-delete-messages-cloud GREEN (5 of 5, react-server, throwaway PostgreSQL 18 on 55432) and wired into the audit step WITH a postgres:18 service in the audit job (430771d) - the 'needs Postgres' column was only a missing service. test-profiles stops precisely at SIGSTOP/SIGCONT (a mid-request stall of the cloud child; Windows' Node lacks those signals) - a harness feature for the lead to nod (pausable front or a BOPS_CLOUD_HOLD test-hook). No PR (the lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed. Open with lead: isScript, onlyOurs, the MSYS-ps alive-check, and now profiles' stall mechanism (four platform calls); the audit workflow off main; the [llms] allowance; reviews of the three product commits; the relay-fake form; the Armory hooks note.
**Blockers:** Linux verification (fork-ci-audit.yml not on main); the four platform calls.
**Updated (UTC):** 2026-12-02 12:15
