# Brief: update to the latest bronze-plate-harness

Lap: temp_job_harness-update-3 · Harness: v0.44.0 · Size: M (mechanical) · Owner test: none (rules, skills, tooling; no intended app change)

**Problem.** The fork stands at upstream 3bb3a95 (PR 42); upstream `main` is 12 commits further at ef9cc4e.

**Success check.** Every file in `git diff 3bb3a95 ef9cc4e` matches upstream, except the differences listed below, and all gates pass with upstream's stricter settings.

**In scope.** Upstream PRs 97-108 as a 3-way patch, and the fixes the stricter lint requires.
**Not.** Upstream's backlog and lap folders, any live GitHub / Cloudflare / Supabase setting, running `setup:github`, the app's own backlog.

| Edge | Relation |
|---|---|
| rules, skills, hooks, workflows, lint and type-check config, `scripts/` | ride: upstream's content |
| `tasks` (dev backlog page) | ride: upstream's content, the fork had no edits there |
| `auth` | ride: `mapAuthError` as a rule table with the fork's own messages, README line |
| `goal-tree` | ride: `GoalTile.tsx` only, split for the complexity limit, README line |

## Differences from upstream, on purpose

| File | Why |
|---|---|
| `README.md` | Point At's own; upstream's changes went to `documentation/DOC_HARNESS.md`, which also catches up the one line PR 42 missed |
| `useAuthSession.ts` | Both sides stopped creating guest sessions with the same behavior; the fork's version and owner-decision comment stay |
| `usePasswordRecovery.ts`, `EmailAuthForm.tsx`, `ResetPasswordPage.tsx` | Not taken: this app has no passwords (owner decision, `auth` README) |
| `harness-overview` | Not taken: the fork removed the feature |
| `package.json` | Keeps the fork's `sync-process-doc` test; no `test:plugin` (the plugin was removed in PR 26) |

Claim check: checked directly with git; no subagent run.
