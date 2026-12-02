# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-02 10:08 UTC (four triggers stacked) (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: 29 of the audit's 39 failures pass on Windows; 2 need the test Postgres; 8 fail. Per-suite: tests/2026-11-23-0335-zai-task90-status.md (the 2026-12-02 10:25 section has bot-env's five-edit recipe). This run: bot-env two layers further - a python3 shim in fakebin (the runners exec python3; bops-ai-gate is #!/usr/bin/env python3) plus a 120 s key wait, and the KEY STEP NOW PASSES for every thread. It stops at the key gate: s_rookclaude's thread dies with 'couldn't start the key gate' (the gate runs under the shim by hand; in-thread its port file doesn't appear within bops-brain's 5 s wait). Reverted per green-only. **Where I stopped:** the gate's startup under MSYS (python startup time; whether the unreachable BOPS_GATE_UPSTREAM kills it before the port file). No PR (the lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed. Open with lead: isScript + onlyOurs; the audit workflow off main; the [llms] allowance; reviews of 921b35c and 1384288; the relay-fake form; the Armory hooks note.
**Blockers:** Linux verification (fork-ci-audit.yml not on main); the isScript and onlyOurs rulings.
**Updated (UTC):** 2026-12-02 10:25
