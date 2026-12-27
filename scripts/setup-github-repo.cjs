#!/usr/bin/env node
/**
 * Optional extra (DOC_DECISION_LOG no-github-clicks D1): applies GitHub settings that back up the
 * agent's own merge guard (.claude/rules/git-workflow.md § Guarding `main`) on a Model C repo:
 * squash-only merges with the PR title as commit, auto-delete of merged branches, and a `main`
 * ruleset with required `test` and `pr-title`. Nothing in onboarding or the loop runs or waits on
 * it; cloud sessions cannot write repo settings (proxy 403). This file is the one place that
 * turns those settings into API payloads.
 *
 * Usage (needs `gh`, authenticated; repo is read from the `origin` remote):
 *   node scripts/setup-github-repo.cjs --check   → report drift, write nothing
 *   node scripts/setup-github-repo.cjs           → apply what drifts, then check again
 *
 * Works the same on a personal account and in an organization; it uses repo-level settings only.
 * GitHub Free has rulesets on public repos only (github.com/pricing, "Repository rules"): on a
 * private repo without them the merge options are still set and the output says what is missing.
 *
 * Exit codes: 0 in sync (or mode A/B: nothing to do) · 1 drift left · 2 error · 3 no rights
 * (the signed-in account cannot change repo settings; an admin runs the same command).
 *
 * REST only (`gh api`): GraphQL is refused in cloud sessions.
 */

const { execFileSync } = require("child_process");
const path = require("path");
const { validateGitWorkflow } = require("./validate-git-workflow.cjs");

const REQUIRED_CHECKS = ["test", "pr-title"];
const ACTIONS_APP_SLUG = "github-actions";
const RULESET_NAME = "main";

/**
 * Merge options (PATCH /repos/{owner}/{repo}). In the settings page: squash merging only, its
 * default commit message from the pull request title, "Allow auto-merge" and "Automatically
 * delete head branches" on.
 */
const REPO_SETTINGS = {
  allow_squash_merge: true,
  allow_merge_commit: false,
  allow_rebase_merge: false,
  allow_auto_merge: true,
  delete_branch_on_merge: true,
  squash_merge_commit_title: "PR_TITLE",
};

/**
 * @param {string} remoteUrl https, ssh or proxy form, with or without `.git`
 * @returns {string | null} `owner/name`
 */
function parseRepoFromRemote(remoteUrl) {
  const match = /([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(String(remoteUrl).trim());
  return match ? `${match[1]}/${match[2]}` : null;
}

/**
 * @param {Record<string, unknown>} current GET /repos/{owner}/{repo}
 * @returns {string[]} one line per setting that differs
 */
function repoSettingsDrift(current) {
  return Object.entries(REPO_SETTINGS)
    .filter(([key, want]) => current[key] !== want)
    .map(
      ([key, want]) =>
        `${key}: is ${JSON.stringify(current[key])}, should be ${JSON.stringify(want)}`
    );
}

/**
 * @param {Record<string, unknown>} current GET /repos/{owner}/{repo}
 * @returns {Record<string, unknown> | null} only the keys that differ; null when in sync
 */
function buildRepoPatch(current) {
  /** @type {Record<string, unknown>} */
  const patch = {};
  for (const [key, want] of Object.entries(REPO_SETTINGS)) {
    if (current[key] !== want) patch[key] = want;
  }
  if (Object.keys(patch).length === 0) return null;
  if ("squash_merge_commit_title" in patch) {
    // The API takes title and message as a pair. PR_TITLE + BLANK is "Pull request title" in the
    // settings page: the squash commit is the PR title and nothing else.
    patch.squash_merge_commit_message = "BLANK";
  }
  return patch;
}

/**
 * @param {number} integrationId GitHub Actions app id, so only Actions can report the checks
 * @returns {{type: string, parameters?: Record<string, unknown>}[]}
 */
function buildRules(integrationId) {
  return [
    { type: "deletion" },
    { type: "non_fast_forward" },
    {
      type: "pull_request",
      parameters: {
        required_approving_review_count: 0,
        dismiss_stale_reviews_on_push: false,
        require_code_owner_review: false,
        require_last_push_approval: false,
        required_review_thread_resolution: false,
        allowed_merge_methods: ["squash"],
      },
    },
    {
      type: "required_status_checks",
      parameters: {
        strict_required_status_checks_policy: false,
        required_status_checks: REQUIRED_CHECKS.map((context) => ({
          context,
          integration_id: integrationId,
        })),
      },
    },
  ];
}

/**
 * Body for POST /rulesets (no existing ruleset) or PUT /rulesets/{id}. Rules of other types on
 * an existing ruleset are kept; the four this script owns are replaced.
 * @param {number} integrationId
 * @param {{rules?: {type: string}[]} | null} [existing]
 */
function buildRulesetPayload(integrationId, existing = null) {
  const owned = buildRules(integrationId);
  const ownedTypes = new Set(owned.map((rule) => rule.type));
  const kept = (existing?.rules || []).filter((rule) => !ownedTypes.has(rule.type));
  return {
    name: RULESET_NAME,
    target: "branch",
    enforcement: "active",
    bypass_actors: [],
    conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } },
    rules: [...owned, ...kept],
  };
}

/**
 * @param {any} ruleset GET /rulesets/{id}, or null when the repo has none for `main`
 * @param {number | null} integrationId null when it could not be looked up (source not compared)
 * @returns {string[]} one line per difference
 */
function rulesetDrift(ruleset, integrationId) {
  if (!ruleset) return [`no "${RULESET_NAME}" ruleset on the default branch`];
  const drift = [];
  if (ruleset.enforcement !== "active")
    drift.push(`enforcement: is "${ruleset.enforcement}", should be "active"`);
  if ((ruleset.bypass_actors || []).length > 0) drift.push("bypass actors: should be none");

  /** @type {Map<string, any>} */
  const byType = new Map((ruleset.rules || []).map((/** @type {any} */ rule) => [rule.type, rule]));
  for (const type of ["deletion", "non_fast_forward", "pull_request", "required_status_checks"]) {
    if (!byType.has(type)) drift.push(`rule "${type}": missing`);
  }

  const pr = byType.get("pull_request")?.parameters;
  if (pr) {
    const methods = [...(pr.allowed_merge_methods || [])].sort().join(",");
    if (methods !== "squash")
      drift.push(`pull_request merge methods: is [${methods}], should be [squash]`);
    if (pr.required_approving_review_count !== 0) {
      drift.push(`pull_request approvals: is ${pr.required_approving_review_count}, should be 0`);
    }
  }

  const checks = byType.get("required_status_checks")?.parameters;
  if (checks) {
    if (checks.strict_required_status_checks_policy !== false) {
      drift.push("required checks: branches should not need to be up to date");
    }
    for (const context of REQUIRED_CHECKS) {
      const found = (checks.required_status_checks || []).find(
        (/** @type {any} */ c) => c.context === context
      );
      if (!found) drift.push(`required check "${context}": missing`);
      else if (integrationId !== null && found.integration_id !== integrationId) {
        drift.push(`required check "${context}": source should be GitHub Actions`);
      }
    }
  }
  return drift;
}

/**
 * @param {{check_runs?: {app?: {slug?: string, id?: number}}[]}} checkRuns GET /commits/{ref}/check-runs
 * @returns {number | null}
 */
function findActionsIntegrationId(checkRuns) {
  const run = (checkRuns.check_runs || []).find((r) => r.app?.slug === ACTIONS_APP_SLUG);
  return run?.app?.id ?? null;
}

/** Said when GitHub refuses rulesets on a private repo although the account may change settings. */
const NO_RULESETS =
  "not available: this repo is private and its GitHub plan has no rulesets for private repos " +
  "(GitHub Free has them on public repos only). Make the repo public or upgrade the plan, then run " +
  "this again. Until then nothing on GitHub stops a direct push to main or a merge with failing checks";

/** @param {unknown} err */
function isRightsError(err) {
  return /HTTP 40[34]|Resource not accessible|Must have admin/i.test(
    String(/** @type {any} */ (err)?.stderr || err)
  );
}

/**
 * @param {string[]} args
 * @param {unknown} [body]
 * @returns {any}
 */
function ghApi(args, body) {
  const out = execFileSync(
    "gh",
    ["api", ...args, ...(body === undefined ? [] : ["--input", "-"])],
    {
      input: body === undefined ? undefined : JSON.stringify(body),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }
  );
  return out.trim() ? JSON.parse(out) : null;
}

/** @param {() => any} read */
function tryRead(read) {
  try {
    return read();
  } catch {
    return null;
  }
}

/**
 * @param {string} repo
 * @param {typeof ghApi} gh
 */
function readState(repo, gh) {
  const settings = gh([`repos/${repo}`]);
  // GitHub Free has rulesets on public repos only, so on a private repo this read can be refused.
  /** @type {any[] | null} */
  let list = null;
  try {
    list = gh([`repos/${repo}/rulesets?includes_parents=false`]) || [];
  } catch (err) {
    if (!(settings.private === true && isRightsError(err))) throw err;
  }
  const rulesetsUnavailable = list === null;
  const mine = (list || []).find((r) => r.name === RULESET_NAME && r.target === "branch");
  const ruleset = mine ? gh([`repos/${repo}/rulesets/${mine.id}`]) : null;
  // The Actions app id: from a check run on the default branch, else from the app's public page
  // (not reachable through every proxy).
  const integrationId =
    tryRead(() =>
      findActionsIntegrationId(gh([`repos/${repo}/commits/${settings.default_branch}/check-runs`]))
    ) ??
    tryRead(() => gh([`apps/${ACTIONS_APP_SLUG}`]).id) ??
    null;
  // A fork starts with workflows off; nothing runs until the owner enables them.
  const runs = tryRead(() => gh([`repos/${repo}/actions/runs?per_page=1`]));
  const actionsOffInFork = settings.fork === true && runs !== null && runs.total_count === 0;
  return { settings, ruleset, rulesetsUnavailable, integrationId, actionsOffInFork };
}

/**
 * @param {string} repo
 * @param {ReturnType<typeof readState>} state
 * @returns {string[]}
 */
function report(repo, state) {
  const paidHint =
    state.settings.private === true ? " (on a private repo this may need a paid GitHub plan)" : "";
  const lines = repoSettingsDrift(state.settings).map(
    (line) => `merge options — ${line}${line.startsWith("allow_auto_merge") ? paidHint : ""}`
  );
  if (state.rulesetsUnavailable) lines.push(`main ruleset — ${NO_RULESETS}`);
  else
    lines.push(
      ...rulesetDrift(state.ruleset, state.integrationId).map((line) => `main ruleset — ${line}`)
    );
  if (state.actionsOffInFork) {
    lines.push(
      `actions — no workflow has run and this repo is a fork: GitHub keeps workflows off in a fork until ` +
        `they are enabled at https://github.com/${repo}/actions`
    );
  }
  return lines;
}

/**
 * @param {string[]} argv
 * @param {{rootDir?: string, gh?: typeof ghApi, remoteUrl?: string, stdout?: (s: string) => void, stderr?: (s: string) => void}} [io]
 * @returns {number} exit code
 */
function runCli(argv, io = {}) {
  const stdout = io.stdout || ((s) => process.stdout.write(s));
  const stderr = io.stderr || ((s) => process.stderr.write(s));
  const gh = io.gh || ghApi;
  const checkOnly = argv.includes("--check");

  const mode = validateGitWorkflow(io.rootDir);
  if (!mode.ok) {
    stderr(`setup-github-repo: ${mode.error}\n`);
    return 2;
  }
  if (mode.mode !== "model-c") {
    stdout(
      `setup-github-repo: mode is ${mode.mode}; this script covers model-c only. ` +
        `Rulesets for A/B: .agents/skills/loop-ship/references/modes-ab.md\n`
    );
    return 0;
  }

  try {
    const remoteUrl =
      io.remoteUrl ??
      execFileSync("git", ["remote", "get-url", "origin"], {
        cwd: io.rootDir || path.resolve(__dirname, ".."),
        encoding: "utf8",
      });
    const repo = parseRepoFromRemote(remoteUrl);
    if (!repo) {
      stderr(`setup-github-repo: cannot read owner/name from origin (${remoteUrl.trim()})\n`);
      return 2;
    }

    let state = readState(repo, gh);
    /** @type {string | null} */
    let stopped = null;
    if (!checkOnly) {
      const noRights =
        `setup-github-repo: this account may not change the settings of ${repo}. ` +
        `A repo admin runs, in a clone of the repo with gh signed in:\n  pnpm setup:github\n`;
      // Merge options first: they work on every plan, also when the ruleset cannot be set.
      const patch = buildRepoPatch(state.settings);
      try {
        if (patch) gh(["-X", "PATCH", `repos/${repo}`], patch);
      } catch (err) {
        if (!isRightsError(err)) throw err;
        stderr(noRights);
        return 3;
      }
      const needsRuleset =
        !state.rulesetsUnavailable && rulesetDrift(state.ruleset, state.integrationId).length > 0;
      if (needsRuleset && state.integrationId === null) {
        stopped =
          "main ruleset — not set: cannot find the GitHub Actions app id because no workflow has run on " +
          "the default branch yet. Let one run finish, then run this again";
      } else if (needsRuleset) {
        const payload = buildRulesetPayload(
          /** @type {number} */ (state.integrationId),
          state.ruleset
        );
        try {
          if (state.ruleset)
            gh(["-X", "PUT", `repos/${repo}/rulesets/${state.ruleset.id}`], payload);
          else gh(["-X", "POST", `repos/${repo}/rulesets`], payload);
        } catch (err) {
          if (!isRightsError(err)) throw err;
          // The merge options went through, so on a private repo a refusal here is the plan.
          if (!(state.settings.private === true && state.settings.permissions?.admin === true)) {
            stderr(noRights);
            return 3;
          }
          stopped = `main ruleset — ${NO_RULESETS}`;
        }
      }
      state = readState(repo, gh);
    }

    const lines = report(repo, state);
    if (stopped) {
      const kept = lines.filter((line) => !line.startsWith("main ruleset — "));
      lines.length = 0;
      lines.push(...kept, stopped);
    }
    if (lines.length === 0) {
      stdout(`setup-github-repo: OK (${repo}: merge options and main ruleset match model-c)\n`);
      return 0;
    }
    stdout(
      `setup-github-repo: ${lines.length} difference(s) on ${repo}\n${lines.map((l) => `  - ${l}`).join("\n")}\n`
    );
    if (checkOnly) stdout("Apply with: pnpm setup:github\n");
    return 1;
  } catch (err) {
    stderr(
      `setup-github-repo: ${String(/** @type {any} */ (err)?.stderr || /** @type {any} */ (err)?.message || err).trim()}\n`
    );
    return 2;
  }
}

if (require.main === module) {
  process.exit(runCli(process.argv.slice(2)));
}

module.exports = {
  REPO_SETTINGS,
  REQUIRED_CHECKS,
  parseRepoFromRemote,
  repoSettingsDrift,
  buildRepoPatch,
  buildRulesetPayload,
  rulesetDrift,
  findActionsIntegrationId,
  isRightsError,
  runCli,
};
