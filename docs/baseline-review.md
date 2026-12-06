# Engineering baseline review

This file records what teamtodo decided for each [engineering baseline](https://github.com/miralem-cebic/engineering-baseline) rule that the checker cannot decide alone: the rules that were deferred when the baseline was adopted (#57), the `manual` rules, and the `strict` setting of the `conformance` job.

- **Reviewed:** 2026-12-03, against baseline 0.2.0 (the results for 0.1.1 are the same, except that GEN-021 is new in 0.2.0), on `main` at `a67410c`. Repeated on 2026-12-06 against baseline 0.6.0 on `main` at `83ce978`, see [Baseline 0.6.0](#baseline-060).
- **Status:** the review for 0.2.0 was accepted with #85. The repeat for 0.6.0 is proposed until the pull request that upgrades the baseline is merged.
- **Repeat** the manual reviews when `"baseline"` in `baseline.json` changes, or when a change touches the code that a review below names.

## Baseline 0.6.0

Checked on 2026-12-06 with the checker of `v0.6.0` (`54e2ab0`) on `main` at `83ce978`, after `npm ci --ignore-scripts` and without a token, as the `conformance` job runs it: `baseline check --strict` exits with 0.

- **Result:** 60 `must` rules pass and none fails. 9 rules are `manual` (reviewed below), and the 9 `REPO-*` rules are skipped because `baseline.json` no longer names the repository (see the last section).
- **Rules:** the profile selects the same 78 rules as in 0.2.0; 0.6.0 adds none for `typescript` + `react` + `local-only` and removes none. 39 of them are `must` now: 30 were `should` (AI-002 to AI-006, GEN-001, GEN-005 to GEN-010, LOC-005, PIPE-001 to PIPE-005, REL-004, SEC-001, SEC-003, TDD-003, TS-003 to TS-005, TS-007, TS-013 to TS-015, TS-020) and 9 were `proposed` (AI-007, AI-008, GEN-012, SEC-002, SEC-004, TDD-002, TS-008, TS-009, TS-016). All of them passed before.
- **Waivers** are removed in 0.6.0. A non-empty `waivers` list is a configuration error; teamtodo's list is empty, which is still accepted.
- **Manual rules:** their levels and texts are the same as in 0.2.0. The repeated reviews found no change in their results:
  - LOC-008: `src/`, `build/` and the built `dist/assets/app.js` still contain none of the network APIs listed below, and no dynamic `import()`.
  - LOC-006 and GEN-021: the same exceptions as before (`src/app/session.ts`; `date-fns` in three modules, zustand in five).
  - LOC-007 and TS-022: unchanged since the fixes in 0.5.0; the two open TS-022 items are still open.
  - TDD-004: the two fix pull requests since the first review add a test that reproduces the bug (see below).
  - GEN-020: [`docs/dependencies.md`](dependencies.md) still lists exactly the packages in `package.json`.
  - TS-023 and REL-005: unchanged; `app.js` is 554.6 kB.

The baseline's own measurement (`docs/conformance.md` in `v0.6.0`) comes to the same result for teamtodo: 0 failing `must` rules.

## Rules deferred in #57

Every rule is adopted, so `waivers` in `baseline.json` stays empty; since 0.6.0 it has to. The Level column shows the level when the rule was deferred. Since 0.6.0 all seven are `must`, and all pass. For TS-016 the checker checks that `@typescript-eslint/consistent-type-assertions` is on, so the partial adoption below meets it.

| Rule | Level | Decision | How |
| --- | --- | --- | --- |
| PIPE-005 | should | Adopted | The `e2e` job in `build.yml` runs the Playwright tests against the packaged zip (#73). |
| SEC-004 | proposed | Adopted | Every `uses:` line from another repository names a full commit with its tag in a comment, and a unit test enforces it (#77, #84). |
| SEC-002 | proposed | Adopted | Each release has a CycloneDX SBOM, `teamtodo-<version>.cdx.json` (#78). |
| GEN-012 | proposed | Adopted | [`docs/dependencies.md`](dependencies.md) (#83). |
| TS-008 | proposed | Adopted | `verbatimModuleSyntax` in `tsconfig.json` (#74). |
| TS-009 | proposed | Adopted | `noImplicitOverride` in `tsconfig.json` (#75). |
| TS-016 | proposed | Adopted in part | `@typescript-eslint/consistent-type-assertions` forbids `as` on object and array literals in `src` (#76). Forbidding `as` entirely is rejected for now: it found 88 assertions in 26 files, mostly DOM, File System Access and IndexedDB types, generic helpers and branded IDs. The assertions on parsed data are covered by TS-022 below. |

## Manual reviews

| Rule | Level | Result |
| --- | --- | --- |
| LOC-008 No network access in the code | must | Met |
| LOC-006 Browser file APIs live in one module | should | Partly met |
| LOC-007 Writes survive crashes | should | Met |
| TS-022 External data is validated at the boundary | should | Met (browser storage since the fix in 0.5.0) |
| TDD-004 Every bug fix starts with a failing test | should | Met as a review rule |
| GEN-020 Vendor and platform modules are preferred | should | Met |
| TS-023 Failures are values at module boundaries | proposed | Partly met, not extended |
| REL-005 Performance budgets are checked | proposed | Not adopted |
| GEN-021 Third-party libraries only behind a project-owned adapter (0.2.0) | proposed | Partly met, not adopted |

### LOC-008: No network access in the code (must)

**Met.** `src/` and `build/` contain no `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `RTCPeerConnection` or dynamic `import()`, and neither does the built `dist/assets/app.js`. `window.open` is used only for `blob:` URLs of attachments (`src/features/task-panel/Attachments.tsx`). Links in descriptions and comments are `http(s)` links that the user clicks; the code does not request them. The parse worker starts from a `blob:` URL. At run time, the Content Security Policy in `build/fileProtocol.ts` (`connect-src 'none'`) blocks requests anyway.

Possible follow-up: an ESLint `no-restricted-globals` rule for these APIs would make the review machine-checked.

### LOC-006: Browser file APIs live in one module (should)

**Partly met.** `src/data/fs/` holds the repository, the JSON file I/O, permissions and the stored folder handle. One exception: `src/app/session.ts` calls `window.showDirectoryPicker()` in `pickFolder()` and `getDirectoryHandle()` in `findWorkspaceFolder()`. `CLAUDE.md` already states the rule ("Only `src/data/fs/` talks to the File System Access API").

Proposed follow-up: move both calls into `src/data/fs/`, then add an ESLint rule that forbids these APIs outside it.

### LOC-007: Writes survive crashes (should)

**Met.** `src/data/persister.ts` writes the unsaved tasks to `localStorage` (`teamtodo.unsaved.v1`) when the page unloads, when a save fails, and when part of the UI crashes (`saveEmergencyCopy()` in `src/app/session.ts`). After the folder is opened again, `recoverEmergencyCopy()` restores a task only if it passes the same validation as a file (`migrate('task', …)`). `tests/e2e/crash.spec.ts` checks that the copy is written when the UI crashes.

The first review found no test for the restore. `tests/unit/emergencyCopy.test.ts` (0.5.0) adds one, and it found two ways to lose unsaved work: the copy replaced a task only when its newest field was newer than the folder's, so an unsaved edit was dropped when someone else had changed another field later, and an unsaved comment (which changes no field) was always dropped. The copy is now merged field by field with `mergeTask()`, like a change from another device.

### TS-022: External data is validated at the boundary (should)

**Met for the data folder.** Files are parsed into `unknown` and then upgraded and validated (`src/data/parse/parseFile.ts`, `src/data/migrations.ts`, `src/data/validate.ts`, `src/data/fs/FsRepository.ts`).

**Browser storage: not met at first, fixed for 0.5.0.** The first review found values from `localStorage` cast after `JSON.parse`: the inbox read state (`src/features/inbox/inbox.ts`), the seen notifications (`src/lib/notifications.ts`), the test-mode folder (`src/data/fs/storageFs.ts`) and the envelope of the emergency copy (`src/app/session.ts`). A malformed value could throw: `loadInboxRead()` passed `read` to `new Set()` outside its `try` block. The settings in `src/store/prefs.ts` had the same cast and were missed in the first review; a stored `"view": null` stopped the app at start. All five now parse into `unknown` and check the shape with small guards (`parseStored`, `isRecord` and `stringItems` in `src/lib/storage.ts`); a malformed value falls back to its default. The unused `readJson<T>()` was removed. Tests: `tests/unit/browserStorage.test.ts`.

**Still open:**

- `migrate<T>()` returns `as T` with a `T` that the caller chooses. Typing it per file kind would remove those casts.
- `runReadBackup()` in `src/data/fs/FsRepository.ts` casts the envelope of a backup file (`schemaVersion`, the lists). Every record inside is validated, but a damaged envelope fails with a `TypeError` instead of `InvalidFileError`.

### TDD-004: Every bug fix starts with a failing test (should)

**Met as a review rule.** `CLAUDE.md` requires it ("A bug fix starts with a test that reproduces the bug"), and the pull request template asks for tests. The history does not show whether a test was red first: a `fix:` commit holds the test and the fix together. Of the five `fix:` commits on `main` at the first review, three change a test. `c095d3b` (typed text after accepting a mention) and `80aa1fb` (the `check:file` locale) do not. Since then, two fix pull requests were merged, #86 (TS-022) and #87 (LOC-007); both add a test that reproduces the bug (`tests/unit/browserStorage.test.ts`, `tests/unit/emergencyCopy.test.ts`).

Proposal: reviewers check that a fix PR adds a test that fails without the fix, or says why that is not possible.

### GEN-020: Vendor and platform modules are preferred (should)

**Met.** [`docs/dependencies.md`](dependencies.md) records the platform alternative considered for each runtime dependency. Writing it removed two unused packages. A pull request that adds a dependency adds a row there.

### TS-023: Failures are values at module boundaries (proposed)

**Partly met, not extended.** `Result` (`src/data/result.ts`) is used where files are parsed (`src/data/parse/`). `migrate()`, validation and the `Repository` methods throw typed errors (`InvalidFileError`, `InvalidRecordError`). Proposal: keep this split and revisit it when the `Repository` interface changes.

### REL-005: Performance budgets are checked (proposed)

**Not adopted.** `tests/unit/memory.test.ts` checks a memory budget for writing backups and runs in CI. `npm run bench` measures a 10,000-task workspace but only prints the times and does not run in CI. There is no budget for bundle size or start-up time; `dist/assets/app.js` is 554.6 kB (553 kB at the first review), and Vite warns above 500 kB. Proposal: no budget for now. If one is wanted, the cheapest is a size limit for `app.js` in `npm run check:file`.

### GEN-021: Third-party libraries only behind a project-owned adapter (proposed, new in 0.2.0)

**Partly met, not adopted.** `@dnd-kit/core` is imported only in `src/features/dnd/TaskDnd.tsx`, and `@fontsource/hanken-grotesk` only in `src/styles/fonts.css`. `date-fns` is imported in three modules (`src/lib/dates.ts`, `src/lib/calendar.ts`, `src/i18n/index.ts`), and zustand's `create` in five stores. React is the app framework, which the rule exempts. Proposal: not adopted now. The cheapest step towards it is to import `date-fns` only in `src/lib/dates.ts`.

## Strict mode of the conformance job

**Proposed decision: `strict: true`, from the pull request that adds this file.**

- Until #73, PIPE-005 was the only failing `should` rule. With the `e2e` job, `baseline check --strict` exits with 0 on `main` (baseline 0.2.0); no `should` rule fails, and none is waived.
- In strict mode, a new `should` failure turns the `conformance` job red instead of passing unnoticed. `must` rules fail the job in both modes. `proposed`, `manual` and `skip` results never do, and neither does an `error` on a `proposed` rule; the manual rules are covered by this review.
- Since 0.6.0, every automatic rule is `must`, so `--strict` no longer changes the result for them. The `should` rules left for teamtodo are `manual` and never fail the job. `strict: true` stays: it costs nothing and catches a `should` rule if a later version adds one.
- `conformance` is not a required status check (see "Engineering baseline" in `CONTRIBUTING.md`), so a red job is visible but does not block a merge. Making it required is a separate decision, best taken after the job has stayed green for a while.
- To keep the job informational instead, set `strict: false` again; the reviews above stay valid either way.

The nine `REPO-*` rules read the live repository settings and need a token with admin rights. The `conformance` job passes none, so since 0.5.0 they were reported as `error` (⚠ could not be evaluated) on every run instead of `skip`. With the upgrade to 0.6.0, `"repo"` was removed from `baseline.json`, so they are skipped; the settings are checked against the list in `CONTRIBUTING.md` instead ("The baseline's settings script and `REPO-*` rules"). They are `proposed`, so they never failed the job. #79 recorded how teamtodo handled them before (#54).
