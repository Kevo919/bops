# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-16 06:08 UTC (clock note: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **31 of the audit's 39 failures pass on Windows** (29 wired in fork-ci-audit.yml; branch dee6dd2). This run, slice B: **both two-person-stack apps sign in on Windows** — the vault's folder honors BOPS_TEST_KEYCHAIN (per-app knob; a real run keeps .data), each app's key seeded by scripts/fixtures/seed-vault.mjs under a scratch Credential Manager account that stop() removes (dee6dd2). Verified: owner's /api/state = "Tess Owner" with the stand-in computer READY, sam's = his member view; tsc/lint clean; full start-signin-stop cycle. Next: run test-browser-tab-e2e itself against the stack on Windows (first time). bot-env holds at 8 of 10 (recipe = board patch; gate sweep = lead's design). No PR (lead holds new PRs), nothing reviewed, nothing run on Linux.
**Calls:** none placed.
**Blockers:** the lead's 36-day silence: Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of EIGHT flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2).
**Updated (UTC):** 2026-12-16 06:26
