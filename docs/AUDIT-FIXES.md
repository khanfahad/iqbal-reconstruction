# Phase 0 audit: fixes

Scope: the Vite + React reader in `artifacts/reader` and the Cloudflare Workers config in `wrangler.jsonc`, audited at commit `78ebbdd`.

## How the audit was done

- `pnpm run typecheck` and `pnpm run build` were run at the start. Both passed.
- The production build was served the way `wrangler.jsonc` serves it: static assets, with `index.html` returned for any unknown path. A local server in `tests/serve.mjs` does this.
- Headless Chromium visited `/`, the Preface, Lectures I–VII, `/lecture/99` and an unknown route. Each was checked at 1280 px and 375 px wide, in light and dark mode. The checks looked for:
  - console errors and page errors
  - failed requests
  - horizontal overflow
  - term panels, footnote panels and the explanations toggle
- The data files were checked: interpretation keys, footnote markers against footnote bodies, and empty paragraphs.
- The live site (`iqbal-reconstruction.khanfahad.workers.dev`) could not be reached from the build environment, so every result here comes from the local build.

The baseline was clean: no console errors, no failed requests, no overflow, and no broken data. The real problems found are listed below. Each fix has a regression check in `tests/test-audit-fixes.mjs` or `tests/test-browser.mjs`.

## Fixes

| # | Problem | Fix | Files |
|---|---|---|---|
| F1 | Inter and Lora were loaded from Google Fonts. The reader broke typography offline and made a third-party request on every visit. | Self-hosted with `@fontsource/inter` and `@fontsource/lora`, the same weights as before (Lora italic included). The CDN `<link>`s were removed. Font files are now fingerprinted build assets. | `index.html`, `src/main.tsx`, `package.json`, `pnpm-lock.yaml` |
| F2 | The catch-all 404 page was the scaffold placeholder. It said "Did you forget to add the page to the router?", used hard-coded light grey colours (it ignored dark mode), had no way back, and set no title. | Rewrote it in the reader's style: theme tokens, a plain message, a "Return to Library" link and a page title. | `src/pages/not-found.tsx` |
| F3 | `/lecture/99` (an unknown lecture) left the tab titled with the plain book title. | The title now reads "Lecture not found — …". | `src/pages/LectureReader.tsx` |
| F4 | The saved reading position stored `scrollTop / scrollHeight`, but the progress bar uses `scrollTop / (scrollHeight − clientHeight)`. The stored fraction therefore under-reported progress, so a reader at the end never reached the "finished" threshold of 0.97 used by "Continue reading". The fallback restore path used the same wrong denominator. | Both now use the scrollable height, so the saved fraction equals the progress bar. | `src/pages/LectureReader.tsx`, `src/lib/place.ts` |
| F5 | `og:image` and `twitter:image` were relative (`/opengraph.jpg`). Most link-preview crawlers ignore relative image URLs. | Made both absolute on the deployed host. If the site moves to a custom domain, update these two lines. | `index.html` |
| F6 | No cache headers. Vite's fingerprinted `/assets/*` files were served with default short caching. | Added `public/_headers` (Workers static-assets syntax): `/assets/*` is cached for a year as immutable. HTML is left to revalidate. `nosniff` and a referrer policy were also added. | `public/_headers` |
| F7 | A trailing slash (`/lecture/3/`) matched no route and showed the 404 page. | `App.tsx` now redirects any path ending in `/` to its canonical form, keeping the query string. | `src/App.tsx` |
| F8 | No way to link to a paragraph. The Concept Graph's citations need one. | `?p=N` (1-based, matching the ¶ numbers shown in the graph) scrolls to that paragraph and briefly highlights it. It is a fade of the background colour, without movement. | `src/pages/LectureReader.tsx`, `src/lib/place.ts` |

## Checked and left as is

- **`wrangler.jsonc`**:
  - The assets directory matches Vite's `outDir` (`dist/public`).
  - `not_found_handling: single-page-application` is correct for client-side routes.
  - There is no build step in the config. `dist` is git-ignored, so a deploy must run `pnpm --filter @workspace/reader build` first. That happens either in the Cloudflare dashboard's build command or before `wrangler deploy`. The dashboard can't be seen from here, so this needs checking. If deploys are made with `wrangler deploy` from a fresh clone, add `"build": { "command": "pnpm install --frozen-lockfile && pnpm --filter @workspace/reader build" }`.
- **Vite build warning**: `src/components/ui/tooltip.tsx … Can't resolve original location of error`. This is Rollup reporting the `"use client"` directive in the shadcn component. It is harmless and was already present before these changes.
- **`replit.md`**: has stale template placeholders. It is documentation only, with no effect on the app.
- **Data**: no orphaned interpretation keys, no missing or unused footnotes, and no empty paragraphs.
