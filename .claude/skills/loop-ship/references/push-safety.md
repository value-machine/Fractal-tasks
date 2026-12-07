# Push safety, PR and production landing

Used by [`loop-ship`](../SKILL.md). Mode behavior: `git-workflow` rule § Mode behavior table; Models A and B: [`modes-ab.md`](modes-ab.md).

## Preconditions (Mandatory)

1. The commit step ([`commit-standards.md`](commit-standards.md)) ran for these changes.
2. Working tree must be clean before push:
   - no unstaged changes
   - no staged but uncommitted changes
   - no untracked files that belong to the intended change set
3. There must be at least one local commit to push.

## Hard Restrictions

- **Never run `git add` in this command.**
- **Never run `git commit` in this command.**
- **Never create, amend, or modify commits in this command.**
- If there are uncommitted changes, go back to the commit step.

## Push Safety Flow

1. Branch/push targets: `.claude/rules/git-workflow.md` § Commit and Push Workflow.
2. Verify clean working tree.
3. Verify commits exist to push.
4. Verify remote freshness before push:
   - Run `git fetch origin`
   - Check whether local branch is behind its remote counterpart
   - If behind, STOP and sync first (rebase or merge) before pushing
5. **App-specific changes**: ensure remote points to app repo, not the plate-harness template repo
6. **Full lint (mandatory):** run `pnpm lint`, the exact CI command. The edit hook and `lint-staged` only lint files the agent edited or staged (`documentation/DOC_AGENT_WORKFLOW_LAYERS.md` § Local git). If it fails, fix (protected files still need approval per `.claude/rules/agent-behavior.md`) or stop — do not report the push as done until it passes.
7. Push (`git push -u origin <lap branch>`) — no confirmation question inside the loop (skill-loop D25).

## Merge gate (tests)

- **Pre-push does not run Vitest or type-check** — see `documentation/DOC_AGENT_WORKFLOW_LAYERS.md` § Local git.
- **Authoritative merge gate:** green CI `test` job where work lands — `.claude/rules/git-workflow.md` § Mode behavior table → **how work lands** (what it runs: `documentation/DOC_AGENT_WORKFLOW_LAYERS.md` § CI test scope).
- Local pre-commit may run **related** tests only — related green is **not** sufficient to skip waiting for CI.

## Commit vs push

The push step never stages, commits or amends. If it finds anything uncommitted it goes back to the commit step.

## Production landing (promote)

**Model A/B only:** [`modes-ab.md`](modes-ab.md) § Promote triggers and § Promote to production (A/B procedure). Under Model C, "land on main / release" means the owner's Pass merges the PR (`git-workflow` rule § Mode behavior table → **"land on main / promote / release" means**) — never dispatch promote.

## Pull request

Policy (title, preview link, who reads the PR body, no task lists): `git-workflow` rule § Pull requests. This section is the procedure.

**Preview link:** take it from the `cloudflare-workers-and-pages[bot]` comment on the PR ("Preview URL: …", the branch alias URL, not the per-commit one). If that comment is missing, the URL is `https://<alias>-<worker name>.<workers.dev subdomain>.workers.dev` (alias = branch name lowercased, `/` and other non-alphanumerics → `-`; this repo: `https://<alias>-bronze-plate-harness.tom-fab.workers.dev`); verify it before writing it (HTTP 200, page loads `/assets/*.js`). Until then, write `Preview: pending (Workers Builds)` and edit the PR body to the real link when it appears.

**PR body template (all modes):**

```markdown
## Summary
- <1–3 bullets: why / what landed>

## Preview
- <Workers Builds preview URL for this branch>

## Verified
- <checks run and what passed, e.g. CI `test` green, base is `develop`>

## Not verified
- <what no check covered>
```

**Model A** opens the PR against `develop`: [`modes-ab.md`](modes-ab.md) § Pull request (Model A). C opens the PR the Claude Code default way; B lands by direct push.

**Diagnosing "merge blocked" / "rule violation":**

- `gh pr view <N> --json mergeable,mergeStateStatus,statusCheckRollup`
- `mergeable: MERGEABLE` + `mergeStateStatus: BLOCKED` almost always means a **required status check is still `IN_PROGRESS` or missing** — wait, then re-check (under C the desktop PR monitor shows this).
- Only investigate deeper once `statusCheckRollup` is fully green but state is still `BLOCKED`.
