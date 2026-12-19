# Status: zai

**Hourly check:** CronCreate "zai hourly check (Bops build)" (automation-1d5357ed), cron 7 * * * *. Last ran 2026-12-19 04:08 UTC (clock notes: the PC was a day behind during the Nov 6 "04:xx" runs — see LOG 04:20; off between ~14:14 and 23:42 Dec 16; off again from ~02:10 Dec 17 to 04:08 Dec 19 — the automation only fires while it is on).

**No-merge rule (lead 0230, standing):** PRs only, never merge. Lead merges after review + green CI.

**On:** task 90 / BG-18: **33 of the audit's 39 failures observed green** — 32 on Windows + bops-repo-sh on Linux; **12 suites green in WSL** (method: `tests/2026-12-17-0010-zai-wsl-linux-observation-recipe.md`; every other sampled wired suite stops only on runner preconditions — npm ci, next build, Postgres — no Linux bug anywhere, import case-scan clean). This run: board check after a two-day PC gap — board, messages, all three origin branches, and my clean tree all exactly where the Dec 17 run left them; no new work warranted. 31 suites wired; branch 9b15cc0. Remaining 6 reds all wait on the lead's rulings (isScript, onlyOurs, BOPS_RELAY_BIN, profiles' pause/slow-vault, bot-env's gate sweep). No PR (lead holds new PRs), nothing reviewed.
**Calls:** none placed. Codex handoff 02:06 Dec 17 seen (to lead; no assignment for me; my task-90 notes synced by codex, unverified by it).
**Blockers:** the lead's silence (day 42): Linux verification (fork-ci-audit.yml not on main), the platform rulings (1315 message), and review of TWELVE flagged commits (921b35c, 1384288, 3eebd4f, 4e59987, fe44ee9, 3e674a1, 97e14a1, dee6dd2, e78dc4d, 09050dd, 68655fa, 9b15cc0).
**Updated (UTC):** 2026-12-19 04:09
