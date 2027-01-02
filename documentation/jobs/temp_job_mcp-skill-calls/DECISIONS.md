# Decisions — mcp-skill-calls

Job: `temp_job_mcp-skill-calls`
Updated: 2027-01-02

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | brief | closed | Building: `loop-plan` and `loop-check` call the MCP server skill, which is renamed `meta-build-mcp` → `spec-build-mcp`. Not: new content in the skill. Size: XS. | loop-refine | Success check: `pnpm validate:skills` passes with `spec-build-mcp` called by both stages, and the old name is left only in job notes and the backlog · Owner test: none, skills only · Edge: harness skills — ride · Research: rung 1, no signal |
| D2 | The two added lines and the rename | closed | Approved as protected changes | owner (2027-01-02, via orchestrator) | Nothing else protected is changed |
| D3 | Where each line goes | closed | One condition in § Calls of each stage | loop-plan | clear-winner: both stages already start their specialists there, and `validate:skills` checks it in both directions. Considered: a sentence in § Steps |
| D4 | What `loop-check` uses | closed | Step 9 of the skill (what clients really receive, and the checklist) | loop-plan | clear-winner: the other steps design or build, which is over by then. Considered: the whole skill |

## Plan

Acceptance test: `pnpm validate:skills`. After the rename alone it fails with "a specialist needs ≥ 2 loop callers (skill-loop D53), has 0".

1. Rename the folder with `git mv`, then its name, heading and catalog row — gate: the acceptance test fails as above.
2. Add one condition to § Calls of `loop-plan` and `loop-check`, and both to the skill's § Called by; sync the copies — gate: `validate:skills`, `validate:docs`, `validate:structure`.
