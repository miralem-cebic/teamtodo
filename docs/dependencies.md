# Dependencies

Every third-party package is attack surface and upgrade work. This register states why each one is worth it and which platform feature was considered instead (baseline rules GEN-012 and GEN-020).

When you add a dependency, add a row here in the same pull request. Check the platform first and write down why it is not enough. A runtime dependency must work inside the single `file://` bundle: no network access, no code splitting (see [Building for `file://`](../DEVELOPMENT.md#building-for-file)).

Owner of every entry: [@miralem-cebic](https://github.com/miralem-cebic) (see [CODEOWNERS](../.github/CODEOWNERS)).

## Runtime dependencies

These are bundled into the app and listed in the SBOM of each release.

| Package | Purpose | Used in | Platform alternative considered |
| --- | --- | --- | --- |
| `react`, `react-dom` | UI components, state hooks and rendering; `createPortal` for dialogs and popovers | the whole UI (`src/main.tsx` mounts it) | DOM APIs or Web Components. The UI is built on React components and hooks; replacing React would be a rewrite. |
| `zustand` | Small stores with `create`: app state and actions, preferences, session, inbox read state, drag state | `src/store/appStore.ts`, `src/store/prefs.ts`, `src/app/session.ts`, `src/features/inbox/inbox.ts`, `src/features/dnd/TaskDnd.tsx` | A hand-written store on React's `useSyncExternalStore`. Possible, but it would re-implement what `create` provides (subscriptions, selectors, `getState`/`setState` outside React) and need its own tests. |
| `date-fns` | Date arithmetic (`addDays`, `differenceInCalendarDays`, `nextMonday`), calendar ranges (start and end of week and month) and formatting with the locales of the five UI languages | `src/lib/dates.ts`, `src/lib/calendar.ts`, `src/i18n/index.ts` | `Date` and `Intl.DateTimeFormat`. `Intl` covers formatting, but week and month ranges and calendar-day differences would be hand-written helpers. Revisit when `Temporal` is available in the supported browsers. |
| `@dnd-kit/core` | Drag and drop for list, board, sections, subtasks and sidebar projects, with mouse and touch sensors and a drag overlay | `src/features/dnd/TaskDnd.tsx` | The HTML Drag and Drop API. It gives little control over the drag preview and the drop position, and touch support differs between browsers. Keyboard moves (Ctrl/⌘ + Shift + ↑/↓) are the app's own code. |
| `@fontsource/hanken-grotesk` | The Hanken Grotesk font (Latin, weights 400 to 700), embedded at build time | `src/styles/fonts.css` | A system font stack, which needs no package. Kept for a consistent look on every system; a web font service is not an option because the app makes no network requests. |

Transitive runtime packages: `@dnd-kit/accessibility` and `@dnd-kit/utilities` (from `@dnd-kit/core`), `scheduler` (from `react-dom`), `tslib` (from the `@dnd-kit` packages).

## Development dependencies

These are build, lint and test tools. They are not shipped and are left out of the SBOM.

| Package | Purpose |
| --- | --- |
| `typescript` | Type checking (`npm run typecheck`) |
| `vite`, `@vitejs/plugin-react` | Development server and the production build |
| `vitest` | Unit tests |
| `fast-check` | Property-based tests (`tests/unit/properties.test.ts`) |
| `@playwright/test` | End-to-end tests (`npm run test:e2e`) |
| `playwright-core` | Starts the browser for `npm run check:file` |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals` | Linting (`npm run lint`) |
| `@types/node`, `@types/react`, `@types/react-dom` | Type definitions |

## Removed

| Package | When | Why |
| --- | --- | --- |
| `@dnd-kit/sortable` | 2026-12 | Not imported anywhere; drag and drop uses `@dnd-kit/core` only. |
| `@dnd-kit/utilities` | 2026-12 | Not imported by the app. It stays installed as a dependency of `@dnd-kit/core`. |
