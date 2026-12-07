---
paths:
  - "src/**"
---

# Application code (`src/`)

What applies when reading or editing application source. Folder meanings, path aliases and the proactive design checks stay in `.claude/rules/architecture.md`; naming stays in `.claude/rules/code-style.md` § Naming.

## Code placement

If code doesn't meet a layer's criteria, move it down a layer.

- **Components:** JSX, handlers that call other functions, local UI state only. No data fetching, business logic, or complex math.
- **Hooks:** logic that needs React lifecycle (`useEffect`, `useState`, `useContext`).
- **Services / utils:** everything else, in plain `.ts` — testable without a DOM.
- **Imports go downward only:** `pages → components → hooks → services → utils → types` (dependency-cruiser enforces it).
- **Barrels:** none in `pages/`; never import your own module's `index.ts` from inside the module (cycles).
- **Helper extraction from a service:** shared types live in a `types/` file; helpers import types from there and never import runtime code from the service they support (prevents cycles while reducing complexity).

**Decision order:** pure calculation → `features/*/services/` (or `shared/utils/` with 2+ consumers) · data/API access → `features/*/services/` (or `shared/services/`) · React state/effects → `features/*/hooks/` (or `shared/hooks/`) · generic UI → `components/common/` · connects features or defines a URL → `pages/`.

## Edge-case placement

Name any new symbol per `.claude/rules/code-style.md` § Naming.

- Layout state hooks (sidebar, scroll) → `shared/hooks/`; layouts consume, not own, them.
- A page that needs its own hooks/services → promote it to a feature; pages stay thin.
- Validation schemas → `features/*/types/*.schema.ts`; generic validators → `shared/utils/validation/`.
- State: feature slices `features/*/store/`, composition `store/index.ts`, cross-feature `shared/context/`.
- Route guards → `routes/guards/`, using `src/features/auth/hooks/useAuth.ts` (no second auth hook in `shared/hooks/`).
- Notifications/toasts → one `features/notifications/`, not split across common + shared.
- Error boundaries → `components/common/ErrorBoundary/`; reporting service → `shared/services/`.
- Keyboard shortcuts: global → one hook in `shared/hooks/`; feature → `features/*/hooks/`.
- Cross-feature transforms: the consumer owns it; 2+ consumers → `shared/utils/transformers/`.
- API normalizers: with the API call in `features/*/services/`; only truly shared ones in `shared/services/`.
- App-wide feature context: provider in `features/*/context/`, exported via the feature barrel, composed in `App.tsx`.
- Drag & drop: infrastructure in `shared/context/` + `shared/hooks/`; domain actions in the feature's hooks.
- Shared dimensions/positions: one source of truth (usually the parent, via props; context when widely shared) — no duplicated magic numbers.

## Feature granularity / bounded context

**One feature = one bounded domain concept** (one reason to change, one vocabulary). Layer rules alone don't stop a monolithic feature. If you can name two independent domain concepts in one feature (e.g. game _world_, _combat_, _inventory_), split them; move cross-cutting engine code to `src/shared/`.

- **Agent obligation:** before creating files for new work, enumerate the domain concepts and split in the plan when there is more than one or the projected size exceeds budgets — don't wait to be asked.
- **Budgets (SSOT `featureBudgets.config.cjs`):** `defaults.maxFilesPerLayer`, `defaults.maxFilesPerFeature`, `overrides.<feature>` (non-empty `reason` required), `baseline.<feature>` (grandfathered; regenerate with `pnpm validate:feature-size:baseline`).
- **Cross-feature imports:** never deep-import another feature's internals; use its barrel (`index.ts`) or `api/` layer, or extract to `src/shared/` (dependency-cruiser `no-cross-feature-internals*`).

## Plain optimistic + server-canonical response (TanStack Query)

Default for mutations that must feel instant: optimistic `onMutate` with rollback, then `setQueryData` with the mutation's canonical result — no `invalidateQueries`/`refetch` on the happy path (flashes). Playbook, exceptions, example (SSOT): `documentation/DOC_TANSTACK_QUERY.md` § Plain optimistic + server-canonical response.

## TypeScript

- `any` and un-awaited promises are lint errors (`pnpm lint`). Last resort for a third-party gap: `// eslint-disable-next-line @typescript-eslint/no-explicit-any` with a one-line justification; mark an intentionally un-awaited promise with `void`.
- Explicit return types on exported and async functions; JSDoc on exported functions and types (explain *why*, not *what*).
- Services are pure functions — no React hooks.
- `import type` for types; prefer named exports. Before importing a package, confirm it is in `package.json` — types for wrapped libraries often come from the wrapper (e.g. TipTap via `@tiptap/react`).

## Reuse and extraction

- Search for an existing component/hook/utility before adding one, and say which ones you checked.
- When extracting to a new file, trace **every** usage of each moved state, setter, and function (watch error-clearing callbacks, resets, and setters used in handlers): each either moves with the extraction or is exposed in its return value/props. Then confirm every reference in the original file still resolves.

## Styling scope

Pick the scope of a styling change yourself — global tokens by default, since that is the usual intent — and state the scope you used when reporting the change. Ask only per `.claude/rules/agent-behavior.md` § When to ask (for example, when it conflicts with a recorded design decision).

| Scope | Where | Use for |
|-------|-------|---------|
| Global tokens | DTCG token files in `src/shared/theme/tokens/` → `pnpm tokens:build` (guide: `documentation/DOC_THEMING.md`) | Colors, radius, fonts, shadows, motion |
| Component | Kit variants (`cva`) in `src/components/common/<Name>/<Name>.tsx` | How every usage of a kit component (or one variant) looks |
| Instance | `className` on one usage (merge with `cn()`) | Layout and spacing only (margin, padding, position, width) — never colors or typography |

`radix-ui` is imported only by kit components in `src/components/common/` (enforced: `stack-port-radix`, `pnpm arch:check`).

## Complexity

ESLint warns above the thresholds in `eslint.config.js` (3 parameters → use an options object). Reduce with early returns, helper extraction and options objects; workflow: `.agents/skills/spec-optimize-performance/SKILL.md`.

## API Troubleshooting

- Request errors: log the request (method, URL, params, headers without auth, body) before sending. Data issues: log the raw response. Redact tokens and PII, and ask the user for these logs.
- A response that always holds a round number of records (25, 50, 100, …) whatever the filter: suspect a pagination limit before the filter logic.
