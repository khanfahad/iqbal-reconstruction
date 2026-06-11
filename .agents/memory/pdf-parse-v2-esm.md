---
name: pdf-parse v2 ESM/Node.js incompatibility
description: pdf-parse v2 (pdfjs-dist-based) crashes in Node.js ESM servers due to missing DOMMatrix; use pdftotext CLI instead for server-side PDF text extraction.
---

# pdf-parse v2 ESM/Node.js incompatibility

## Rule
Do NOT use `pdf-parse` v2 in the api-server (or any Node.js ESM bundle). It internally imports `pdfjs-dist` which tries to instantiate `DOMMatrix` at module load time — this crashes immediately in Node.js with `ReferenceError: DOMMatrix is not defined`.

**Why:** pdfjs-dist v4+ assumes a browser/canvas environment even when loaded via Node.js. The `@napi-rs/canvas` polyfill is not installed in this environment.

**How to apply:** For any task requiring PDF text extraction in the server:
1. Use `pdftotext` CLI (available at `/nix/store/.../bin/pdftotext`) to extract text at build/setup time
2. Save the extracted text as a static JSON data file
3. Bundle the JSON into the server with esbuild (native JSON import: `import data from "./data/file.json"`)
4. Never import pdf-parse in any server-side code
