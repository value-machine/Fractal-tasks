---
paths:
  - "**/migrations/**/*.sql"
---

# Database Migrations

**This rule covers SQL under a `migrations/` directory** (this fork: `supabase/migrations/`). It does not define how the React app reads or writes data (`.claude/rules/app-code.md`, `documentation/DOC_TANSTACK_QUERY.md`). Another database product is a different rule. Do not copy these migrations into that product so this rule will load.

After a schema change: ship the migration first, then update services, types and TanStack hooks if the app consumes the new shape.

## Environments and migrations

The harness starts with **one Supabase project** shared by local dev, previews and production (`documentation/DOC_CLOUDFLARE_WORKERS.md` § Staging backend). Every project or branch is built from the same `supabase/migrations/` files; never change the schema in a dashboard.

- **One project (default):** a migration is live as soon as it is applied. Test it on a scratch Postgres first, apply it when the lap is ready, and keep it backwards-compatible (add before you remove). Destructive or irreversible changes are an owner stop (`.claude/rules/agent-behavior.md` § When to ask).
- **Isolated staging (once the app has real users):** apply a PR's migrations to staging while the PR is open and test on the preview; apply them to production only after the PR merges, from the same files. Staging holds fake or seed data only; never copy production rows into it.
- The free plan has no point-in-time recovery, so backwards-compatibility is the rollback.

## Writing a migration

- **Replay-safe:** every statement runs cleanly on a fresh database and on one that already has the change (`IF NOT EXISTS`, `OR REPLACE`, `DROP … IF EXISTS`, `ON CONFLICT DO NOTHING`). A check inside a migration (optional data, an index that may not exist yet) reports with `RAISE NOTICE`, so it also passes on a fresh database; `RAISE EXCEPTION` is for real integrity or security violations.
- **Functions:** `SECURITY DEFINER` functions set `search_path = ''` and schema-qualify every name (`public.table_name`), as the shipped migrations do.

## New table checklist

When adding a table the frontend will query:

- [ ] `ALTER TABLE … ENABLE ROW LEVEL SECURITY` in the same migration
- [ ] RLS policies for each operation the app needs (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) — § RLS policy performance
- [ ] Indexes on columns used in filters, joins and sort, including every foreign key column
- [ ] Regenerate the TypeScript types after applying (Supabase connector `generate_typescript_types`, or the CLI) and type the client with them
- [ ] Verify policies with a non-service-role client (anon + authenticated), not only in the SQL editor as `postgres`

## RLS policy performance

- Wrap `auth.uid()` and `auth.jwt()` in a subquery: `(select auth.uid()) = user_id`. Bare calls are re-evaluated per row.
- One permissive policy per role and action: combine conditions with `OR` instead of adding a second policy.
- No `FOR ALL` policy beside per-operation policies; split it into `INSERT` / `UPDATE` / `DELETE`.
- **After applying, run the Supabase advisors (security and performance) and fix what they report.** The first apply of the signals tables still tripped the subquery rule and a missing foreign-key index with this rule loaded; the advisor caught both (signals-backend D9).
