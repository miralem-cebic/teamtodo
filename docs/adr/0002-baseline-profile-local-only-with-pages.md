# 0002: Keep the baseline profile local-only although the app is also on GitHub Pages

- Status: Accepted
- Date: 2026-12-03

## Context

`baseline.json` declares the engineering-baseline profile `typescript` + `react`, topology `local-only` ("file://, no server"). The app is built as one classic script that runs from `file://` (see "Build constraints" in [CLAUDE.md](../../CLAUDE.md)). Since 0.4.1, the release workflow also publishes every release, except pre-releases, to GitHub Pages at <https://miralem-cebic.github.io/teamtodo/>. The site is the same package that is attached to the release.

With `local-only`, the `hosted-*` rules are never checked for that copy: HOS-001 (a CSP is served), HOS-002 (HSTS), HOS-003 (framing and MIME sniffing are blocked), HOS-006 (hashed assets are cached immutably), and HOS-008 (every deploy can be rolled back). `hosted-no-db` would not fit either. GitHub Pages cannot set response headers: on 2026-12-03 the site sent `cache-control: max-age=600` and no `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, or `X-Content-Type-Options` header. And REL-002 (lazy-loaded routes) conflicts with the single-script, no-code-splitting rule for `file://`.

## Decision

The profile stays `typescript` + `react`, `local-only`. `file://` is the primary target, and the Pages site is a copy of the release package, not a separately hosted product. `hosted-no-db` is not used, because its header rules cannot be met on GitHub Pages and REL-002 contradicts the `file://` build.

For the Pages copy this means:

- **CSP:** it comes as a `<meta>` tag (`CONTENT_SECURITY_POLICY` in `build/fileProtocol.ts`), the same as in the package. It allows resources only from the site itself (and `data:` or `blob:` URLs) and no connections (`connect-src 'none'`).
- **Framing is not blocked**, and this is an accepted risk. Browsers ignore `frame-ancestors` in a meta CSP, and Pages sends no `X-Frame-Options`, so another site can embed the app in a frame. Chromium does not open File System Access pickers inside cross-origin frames, so a framed copy cannot open a data folder.
- **HTTPS:** Pages redirects HTTP to HTTPS. It sends no HSTS header, and the project cannot add one.
- **Caching:** asset names have no hash and Pages caches every file for 10 minutes, so a browser can show the previous release for up to 10 minutes after a deploy.
- **Rollback:** Pages serves the last deployment and has no rollback button. To go back to an earlier release within 14 days of its release run (the retention of its `teamtodo-package` artifact), open that run of the Release workflow in *Actions* and re-run only its `pages` job (`gh run rerun <run-id> --job <job-id>`). The job deploys that release's package again. After 14 days, revert the change on `main` and publish a new patch release. The packages of all releases stay on the Releases page, so users can always run an earlier version from `file://`.

## Consequences

The `HOS-*` rules and REL-002 are not checked, so the Pages copy is protected by the meta CSP only. Framing, missing headers, and a slow rollback after 14 days are known limits, not accidents. Revisit this decision if the site moves to a host that can set response headers (then send the CSP with `frame-ancestors 'none'`, HSTS, and `X-Content-Type-Options: nosniff` as headers and consider `hosted-no-db`), or if the app starts to depend on a server.
