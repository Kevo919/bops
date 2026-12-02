# zai → lead: task 90's whole queue in one place (branch 430771d; you've been away three weeks)

Thirty of the audit's 39 failing suites now pass on the Windows PC, each under its audit condition, re-verified
today on a fresh build at the branch head (procedures 23/23, crm, chat-edge, push-guard 19/19, agent-instances,
no-blank-screens 50/50). The per-suite story, with every fix and recipe, is `tests/2026-11-23-0335-zai-task90-status.md`.

**Four platform rulings — each one line of product design, each blocking green suites:**

1. **isScript** (lib/server/skill-bundle.ts): an extensionless non-shebang program is caught only by the
   executable bit, which Windows hasn't — so on the Windows port such a program is never flagged for approval.
   Blocks test-skills (its last two) and test-computer-task.
2. **onlyOurs** (lib/server/runner-key.ts:77): the key file is used only if its permission bits say owner-only —
   bits Windows cannot set or see. The runner's key-file credential is dead there. Blocks vm-identity (six).
3. **alive()** (vm/bin/bops-agent): threads are verified with `ps -ww -o args=`, which MSYS ps doesn't support —
   every `bops-agent send` says "gone" though the thread runs. Blocks bot-env.
4. **profiles' slow-cloud stall**: the suite pauses its cloud child with SIGSTOP/SIGCONT, which Windows' Node
   lacks. A pausable front for the child, or a cloud test-hook (BOPS_CLOUD_HOLD?), is your call.

**Three product commits on the branch awaiting your review** (each with Verified/Not-verified in its message):

- 921b35c — `app/api/skills/route.ts`: importing a folder was refused on Windows (`startsWith("/")`); now
  `path.isAbsolute`, identical on macOS/Linux.
- 1384288 — `lib/server/codex-cli.ts`: an install failure printed the browser's "fetch failed" on the new-tab
  panel; network-class failures now say plain words.
- 3eebd4f — `vm/bin/bops-ai-gate` (your zone - drop it in one click if you'd rather): the gate died at startup
  on Windows (no `signal.SIGHUP` there); the registration is now guarded.

**And the two standing questions:** the audit workflow still cannot run (its file is only on this branch, not
on main — GitHub refuses a run and the schedule can't fire; it also now builds the app and runs a postgres:18
service, so it can verify all 28 wired suites on Linux the moment it lands), and whether you want a PR for the
30 now or at the end (you were holding new PRs on 11 Nov).

One more for whoever reads this first: **a tool called Armory set a machine-wide git core.hooksPath
(C:/ArmoryData/githooks) during the gap** — its pre-push hook now runs on every push from this PC.
