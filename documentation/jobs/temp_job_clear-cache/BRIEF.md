# Brief — Clear a person's cached tasks when their session ends

Task: Clear a person's cached tasks when their session ends · Lap: temp_job_clear-cache · Harness: v0.44.0

## Problem
When a session ends without the app's own sign-out, or another account takes over, the open tab keeps showing the previous person's private task rows.

## Research
Research: cached rows after a change of user (2027-01-01)
Rung reached: 3, because the cause (auth) is not where it shows (every page that reads tasks)
Kind: defect, reproduced
The thing: the in-memory TanStack Query cache, plus what mounted query observers still hold
Today's route: session expires or ends in another tab → auth client emits SIGNED_OUT → `useAuthStateSubscription` sets the user to null → only components that read the user change
What exists: `queryClient.clear()` in `authService.logout`; `userId` in the keys of My tasks, tokens, profile and agent approval; the `useGoalNode` placeholder skips another person's own list
Cause or need: reads send the person's token, but the keys of roots, task, search, role views, graph, neighbourhood and agent view do not hold the person, and nothing reacts to the change of user
Looked at: the real app with the real auth client and a faked network (`tests/integration/sessionChange.test.tsx`), before any fix: 6 of 10 cases failed
- expired session, and sign-out in another tab: private rows stay on the home list
- account switched in another tab: the next person sees the previous person's private rows
- a private task opened from its list row (instant opening) and still loading: stays
- role view while a new filter loads (`keepPreviousData`): private rows stay
- a request in flight at the change: its private answer is shown afterwards
- already fine on those pages: `/me` (asks to sign in), the app's own sign-out from home, a plain token refresh
Not looked at: a live expired session in production
Assumptions: none
Could not find: none

## Success check
After an expired session, a sign-out in another tab, or an account switch, no private row of the previous person is on screen or in the cache, also with a filter loading or a request in flight.

## Owner test
app — two tabs, signed in, home page (or "Actions") open in both; sign out in one; the other drops the private tasks by itself.

## In scope
- One place that starts a fresh cache and fresh views on every change of signed-in user, including to nobody.
- Removing the separate cache clear in `authService.logout`, which that place replaces.

## Out of scope
- Will NOT do: noticing at once a sign-out on another *device* — excluded; the auth client only learns it at its next refresh (up to the token's lifetime).
- Will NOT do: user ids in every query key — excluded (D1).
- Will NOT touch: `supabase/functions`, stale times, the placeholder code for instant opening, the back arrow's remembered list.

## Edges
| Feature area | Loop today | Hook point | Ride / new |
|---|---|---|---|
| `src/shared/context`, `src/shared/utils/queryClient.ts` | one app-wide client for the page's lifetime | `QueryProvider` | ride — it already owns the client |
| `src/App.tsx` | `QueryProvider` → `AuthProvider` → `BrowserRouter` → `AppContent` | provider order | ride |
| `goal-tree` | `useGoalNode` placeholder skips another person's list | its comment only, made stale by this lap | ride — no behavior change |
| `auth` | `logout` clears the cache, then signs out | `authService.logout` | ride — clear removed |

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals
- Absorbed: none

## Size
S — shared provider, `App.tsx` and one line in auth; no migration, no deploy. `security` rule audited (auth floor).
Cut into laps: none

## Decisions
DECISIONS.md D1–D3.
Claim check: 9 confirmed · 0 refuted · 0 unverifiable

## Plan
Acceptance test: `tests/integration/sessionChange.test.tsx`

Compliance (rules pinned at 911a0a3): `app-code`, `architecture`, `code-style`, `security`, `testing`, `DOC_TANSTACK_QUERY.md`. No database, function, dependency or protected-file change.

1. `QueryProvider` reads the signed-in person from `AuthContext`. The first known answer keeps the client, so a page load does not fetch twice. Any later change of user id makes a new client and a new `key`, so everything below remounts; the old client is then cleared, which cancels its requests. Gate: unit test, acceptance test.
2. `App.tsx`: `AuthProvider` → `BrowserRouter` → `AppContent` → `QueryProvider`. Router and sign-in callback stay outside the remounted part, so a change of user never disturbs navigation or a code exchange. Gate: acceptance test, type-check, arch.
3. `authService.logout`: drop `queryClient.clear()`; remove the app singleton. Gate: auth tests, lint.
4. Docs: `auth` README, `ARCHITECTURE.md`, `DOC_TANSTACK_QUERY.md`. Gate: `validate:docs`, full tooling list.

All plan steps done. Browser check (Chromium, faked network): sign-out in one tab and an expired session both drop the private row; a page load reads the list once.
