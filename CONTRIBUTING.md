# Contributing to teamtodo

Thank you for taking the time to contribute. This document describes how to propose changes, what we expect from a pull request, and how releases are made.

By participating in this project you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- **Report bugs** using the [bug report template](https://github.com/miralem-cebic/teamtodo/issues/new?template=bug_report.yml).
- **Suggest features** using the [feature request template](https://github.com/miralem-cebic/teamtodo/issues/new?template=feature_request.yml).
- **Improve documentation**, typos and unclear wording included.
- **Submit code** via pull requests.

For security issues, do not open a public issue. See [SECURITY.md](SECURITY.md).

## Workflow

`main` is protected. Every change reaches it through a pull request:

1. **Discuss first** for anything larger than a small fix. Open an issue or comment on an existing one.
2. **Fork** the repository (or create a branch if you have write access).
3. **Create a branch** with a descriptive name, for example `feat/task-due-dates` or `fix/export-encoding`.
4. **Make your change** and keep it focused. One pull request should solve one problem.
5. **Commit** using [Conventional Commits](#commit-messages).
6. **Open a pull request** against `main` and fill in the template.
7. **Pass all checks.** CI must be green before a pull request can be merged.
8. **Get a review.** At least one maintainer approval is required.
9. **Merge.** We use squash merges, so the pull request title becomes the commit message on `main`.

## Commit messages

We follow [Conventional Commits](https://www.conventionalcommits.org/). The pull request title must follow the same format, because it becomes the commit message after a squash merge and is used for release notes.

```text
<type>(<optional scope>): <short summary>
```

Allowed types:

| Type       | What it is for                               |
| ---------- | -------------------------------------------- |
| `feat`     | A new feature                                |
| `fix`      | A bug fix                                    |
| `docs`     | Documentation only                           |
| `refactor` | Restructuring code without changing behavior |
| `perf`     | Performance improvement                      |
| `test`     | Adding or fixing tests                       |
| `build`    | Build system or dependency changes           |
| `ci`       | CI configuration                             |
| `style`    | Formatting only, no logic change             |
| `chore`    | Maintenance that does not fit elsewhere      |
| `revert`   | Reverting a previous commit                  |

Breaking changes are marked with `!` after the type (for example `feat!: change data file format`) and explained in the pull request body.

Examples:

- `feat: add due dates to tasks`
- `fix(storage): handle files locked by OneDrive sync`
- `docs: clarify how to share the data folder`

## Coding guidelines

Set up the project once, then run `npm run verify` before you push (see [DEVELOPMENT.md](DEVELOPMENT.md) for details):

```bash
npm ci
npm run verify
```

`npm run verify` runs the typecheck, lint, unit tests, the production build, and `npm run check:file`, which opens the build via `file://` in a browser. A change is done when `npm run verify` is green and you have read its output. People and AI agents work under the same rules ([CLAUDE.md](CLAUDE.md)).

- **Test first.** Write the failing test, watch it fail for the right reason, then implement. A bug fix starts with a test that reproduces the bug.
- **Zero lint warnings.** ESLint runs with `--max-warnings 0`, so a warning fails `npm run lint`, `npm run verify`, and the `build / package` check in CI. That includes `react-hooks/exhaustive-deps`, which is configured as `warn`, and new warnings after a Dependabot update of ESLint or one of its plugins.
- Keep changes small and focused. Avoid unrelated refactoring in the same pull request.
- Match the style of the surrounding code and existing naming conventions.
- Update the documentation when behavior changes.
- **Record significant decisions** as an ADR (architecture decision record) in [`docs/adr/`](docs/adr/). Use the next number and the sections Status, Date, Context, Decision, and Consequences, and keep it under one page. Accepted ADRs are not edited: a new ADR supersedes an old one and links to it. In Claude Code, `/add-adr <title>` creates the file.
- Do not commit generated files, secrets, or local configuration. The `.gitignore` covers the common cases.
- Editor settings are shared via [`.editorconfig`](.editorconfig).
- Code, comments, log messages and tests are in English. The user interface is available in five languages (`src/i18n/messages.ts`); every new text needs all five.

## Pull request checklist

Before requesting a review, make sure that:

- [ ] The PR title follows Conventional Commits.
- [ ] `npm run verify` is green locally, with zero lint warnings, and CI is green.
- [ ] New behavior is covered by tests, written before the change.
- [ ] Documentation and the changelog are updated where relevant (`## [Unreleased]` in `CHANGELOG.md`).
- [ ] Breaking changes are called out in the description.

## Labels

Labels are used to sort the release notes automatically (see [`.github/release.yml`](.github/release.yml)):

| Label                         | Release notes section |
| ----------------------------- | --------------------- |
| `breaking-change`             | Breaking changes      |
| `enhancement`, `feature`      | Features              |
| `bug`                         | Bug fixes             |
| `documentation`               | Documentation         |
| `chore`, `dependencies`, `ci` | Maintenance           |
| `ignore-for-release`          | Excluded from notes   |

## Releasing

Releases are created by maintainers. A release is published when a version tag is pushed.

1. Make sure `main` is green and all planned changes are merged.
2. In `CHANGELOG.md`, rename `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD` and add a new empty `## [Unreleased]` section above it.
3. Merge that change through a pull request.
4. Create and push a tag on the resulting commit on `main`:

   ```bash
   git switch main && git pull
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   git push origin vX.Y.Z
   ```

The [release workflow](.github/workflows/release.yml) then:

- refuses to release tags that do not point to a commit on `main`,
- builds the package, its SHA-256 checksum and a CycloneDX SBOM (`teamtodo-vX.Y.Z.cdx.json`) of the third-party packages bundled into the app,
- publishes a GitHub release with the changelog section and the generated release notes,
- publishes the same package to [GitHub Pages](https://miralem-cebic.github.io/teamtodo/), after the release is published.

Tags containing a hyphen (for example `v1.2.0-rc.1`) are published as pre-releases. They do not update the website.

## Engineering baseline

teamtodo follows the [engineering baseline](https://github.com/miralem-cebic/engineering-baseline), a set of machine-checked rules for several projects. [`baseline.json`](baseline.json) says which rules apply:

- `baseline`: the released baseline version that teamtodo is checked against.
- `ecosystems` and `topology`: the profile that selects the rules, here `typescript` and `react` with the topology `local-only`.
- `repo`: the repository whose live settings the `REPO-*` rules read, only when `GITHUB_TOKEN` or `GH_TOKEN` is set.
- `waivers`: must stay empty (see below).

Each rule has a level. A failed `must` rule fails the check, a `should` rule fails it only in strict mode (`--strict`), and a `proposed` rule is only reported. A rule that applies but cannot be evaluated (for example ESLint without installed dependencies) is reported as `error` (⚠) and fails the check like a failed rule of the same level. Since baseline 0.6.0, every rule that the checker measures automatically is `must`. The `should` and `proposed` rules left for teamtodo are `manual` (reviewed by a person) or `REPO-*`. The rules are listed in the baseline's [`rules/generated`](https://github.com/miralem-cebic/engineering-baseline/blob/main/rules/generated/README.md).

The `conformance` job in [`ci.yml`](.github/workflows/ci.yml) runs the checker on every pull request and push to `main`. Its `strict` input decides whether `should` rules fail the job. It is not a required status check, so a red `conformance` job does not block merging. Fix the failing rule in a follow-up pull request.

To run the check locally, after `npm ci`, use the version from `baseline.json`:

```bash
npx --yes "github:miralem-cebic/engineering-baseline#vX.Y.Z" check
```

If `npx` fails with `GitFetcher requires an Arborist constructor` (npm 10), clone the tag and run the checker from the project root instead: `git clone --branch vX.Y.Z https://github.com/miralem-cebic/engineering-baseline <dir>`, then `node <dir>/bin/baseline.js check`.

**No waivers.** Baseline 0.6.0 removed waivers ([ADR 11 of the baseline](https://github.com/miralem-cebic/engineering-baseline/blob/main/docs/adr/0011-measured-rules-are-must.md)). A non-empty `waivers` list is a configuration error (exit code 2), so the `conformance` job fails. An empty list is accepted. If teamtodo cannot meet a rule of a new baseline version yet, stay on the pinned version until it can. A rule that is wrong for teamtodo is fixed in the baseline, not waived here.

**Version pin.** The `conformance` job runs the baseline's reusable workflow at the commit of the release in `"baseline"`, with the tag in a comment. The workflow runs the checker from the same commit, so this one `uses:` line pins the rules too. Two places must name the same version:

- `"baseline"` in `baseline.json`,
- the tag comment after the `uses:` commit of the `conformance` job.

Dependabot bumps only the `uses:` commit and its comment. `baseline.json` must be changed by hand in the same pull request. `tests/unit/engineeringBaseline.test.ts` fails when they differ.

Every action and reusable workflow from another repository in `.github/workflows/` is pinned to a full commit SHA with its tag in a comment, for example `uses: actions/checkout@<commit> # v7.0.1` (baseline rule SEC-004): a tag can be moved to other code, a commit cannot. Dependabot updates both. Take the commit from `git ls-remote --tags https://github.com/<owner>/<repo> <tag>` (for an annotated tag, the line ending in `^{}`). The same test fails on a `uses:` line without a pin.

To upgrade the baseline:

1. Read the release notes of the new version. The baseline's `docs/conformance.md` lists what each project of the fleet, teamtodo included, needs for that version.
2. Run the checker against it locally: `npx --yes "github:miralem-cebic/engineering-baseline#vX.Y.Z" check`.
3. In one pull request, point the `uses:` line of the `conformance` job to the commit of `vX.Y.Z` with `# vX.Y.Z` after it, change `"baseline"` in `baseline.json` to `X.Y.Z`, and fix the rules that now fail. If a `must` rule cannot be fixed yet, do not upgrade.

Decisions on single rules, the reviews of the `manual` rules and the reason for `strict: true` are recorded in [`docs/baseline-review.md`](docs/baseline-review.md). Repeat the manual reviews there when you upgrade the baseline.

## Repository settings (maintainers)

These settings live in the GitHub UI and are not stored in the repository. Maintainers set them by hand, and this list is the reference for them: when a setting changes, change it here and in the UI.

**Ruleset for `main`** (*Settings → Rules → Rulesets*, not classic branch protection). A ruleset only applies to the branches it targets, so its target must include the default branch.

- Require a pull request before merging, with at least 1 approving review.
- Dismiss stale approvals when new commits are pushed.
- Require status checks to pass: `pr-title`, `markdown-lint`, `build / package`, and `build / e2e`.
- Require branches to be up to date before merging.
- Require conversation resolution before merging.
- Require linear history and allow only squash merges.
- Block force pushes and deletions.

**Tag ruleset for `v*`** (*Settings → Rules → Rulesets*): restrict tag creation to maintainers so that only approved releases are published.

**Other settings:**

- Enable private vulnerability reporting under *Security*.
- Enable automatic deletion of head branches after merge.
- Set the repository description, website (`https://miralem-cebic.github.io/teamtodo/`), and topics.
- Under *Settings → Pages*, set *Source* to *GitHub Actions*. The release workflow deploys to the `github-pages` environment.

### The baseline's settings script and `REPO-*` rules

Do not run the engineering baseline's `apply-repo-settings.sh` against teamtodo, although the baseline's README suggests it. The script adds classic branch protection to `main` next to the ruleset, and that protection does not match the list above:

- It requires exactly the checks it is given. The README example gives it `verify`, a job that teamtodo's CI does not have, so no pull request could be merged, and the checks listed above would not be required.
- It requires 0 approvals, and does not dismiss stale approvals, require conversation resolution, or require linear history.

Because `baseline.json` names the repository (`"repo"`), the baseline checker also reads the live settings (rules `REPO-001` to `REPO-009`) when `GITHUB_TOKEN` or `GH_TOKEN` is set. The `conformance` job passes no token, so in CI these rules cannot be evaluated: since baseline 0.5.0 the job reports them as `⚠ could not be evaluated` (`error`) instead of skipping them. They are `proposed`, so this does not fail the job. The checker reads classic branch protection only, not rulesets, so `REPO-003`, `REPO-004`, `REPO-005` and `REPO-009` report `main` as unprotected even when a correct ruleset protects it. When they fail, check the ruleset first. This lists the rules that apply to `main`:

```bash
gh api repos/miralem-cebic/teamtodo/rules/branches/main
```

If the list contains the rules above, the failures come from the checker's limit. If it is empty, no ruleset targets `main`, and the failures are real.

**Decision: `"repo"` stays in `baseline.json`.** `REPO-001`, `REPO-002` and `REPO-006` to `REPO-008` read settings the checker does understand (merge methods, branch deletion, secret scanning, Dependabot alerts, and the workflow token). All `REPO-*` rules are `proposed`, so they are reported but never fail a run. Removing `"repo"` would hide those five results to silence four. Revisit this when the baseline checker reads rulesets.

## Questions

Not sure about something? Open a [discussion](https://github.com/miralem-cebic/teamtodo/discussions) or an issue. There are no bad questions.
