# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/reader` — the static reading site (Vite + React), deployed from `artifacts/reader/dist/public`.
- `artifacts/reader/src/data/lectures/<n>.json` — Iqbal's text, one entry per paragraph, plus footnotes (`0` is the preface).
- `artifacts/reader/src/data/interpretations/<n>.json` — the explanation shown under each passage, keyed by paragraph index.
  An explanation keyed `K` is shown after paragraph `K` and covers `K` plus any unexplained paragraphs directly before it
  (a lead-in and the verse it introduces, the lines of one poem). To group paragraphs into one passage, give only the last
  one a key. Explanations are plain text; a blank line starts a new paragraph. See `artifacts/reader/src/lib/passages.ts`.
- `artifacts/reader/src/data/guides/<n>.json` — how a lecture divides into parts, with a short version (`brief`) and a deeper
  note (`deeper`) for each. They make up the layers "In brief" and "Deeper"; the text and the explanations above are the two
  between. Words in “curly double quotes” must stand word for word in the lectures; `node tests/validate-guides.mjs` checks
  that. `reviewed` says whether a scholar has checked a text, and the site tells the reader when nobody has.
- `artifacts/reader/src/data/explanations.json` — the tap-to-open notes on people, concepts and ideas, keyed `<word>|<lecture>`
  or `<word>|generic`. The first paragraph says who or what it is, the second how Iqbal uses it. A word can be tapped only if
  it is listed in `artifacts/reader/src/lib/terms.ts`.
- `docs/CONCEPT-GRAPH.md` — the map of people and ideas: its data, its views and its exports.

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- For a few minutes after each publication some Cloudflare servers answer requests for new files with the start page, marked to be kept for a year. The inline script in `artifacts/reader/index.html` repairs this in the visitor's browser and loads the page once more; keep it inline, because a file of its own could go missing in the same way.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
