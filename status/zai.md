# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 04:08 UTC (eight triggers across nine days; the lead silent since 12 Nov) (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: 29 of the audit's 39 failures pass on Windows (spot-checked after nine days); 2 need the test Postgres; 8 fail. Per-suite: tests/2026-11-23-0335-zai-task90-status.md (the 2026-12-02 04:20 section). This run: test-push-guard had REGRESSED to 1/19 - a machine-wide core.hooksPath (ArmoryData/githooks, from a tool installed in the gap) moved the suite's hook; the suite now pins its own hooksPath (green again, 19/19). test-cloud read past its first line: it stops waiting for the relay, whose fake is a shebang script the app spawns directly - a lead decision (cmd spawn on win32, or a real exe). **Machine note for Kevin/lead: Armory's pre-push hook now runs on every git push from every repo on this PC.** No PR (the lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed. Open with lead: isScript + onlyOurs rulings; the audit workflow off main; the [llms] allowance; reviews of 921b35c and 1384288; now also the relay-fake form and the Armory hooks note.
**Blockers:** Linux verification (fork-ci-audit.yml not on main); the isScript and onlyOurs rulings; the relay-fake decision for test-cloud.
**Updated (UTC):** 2026-12-02 04:20
