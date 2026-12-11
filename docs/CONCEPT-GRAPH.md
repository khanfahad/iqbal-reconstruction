# Concept Graph & Interlocutor Map

The route is `/graph`. It is linked from the home page and from every lecture's header, where it opens pre-filtered to that lecture.

## What it shows

- **7 lecture nodes**, in the standard 1934 order (I–VII).
- **18 core concepts**.
- **20 interlocutors**: 11 classical Islamic and 9 Western.
- **47 typed, directional links**. Each one is *synthesizes* (solid line), *critiques* (dashed) or *reframes* (dotted). Each link has a rationale, cited paragraphs, and a certainty of `explicit` (stated by Iqbal) or `interpretive` (a study link, flagged "verify").
- **4 comparisons** in Compare mode: Ghazali–Kant, Rumi–Nietzsche, Ibn al-'Arabi–Sirhindi and Bergson–'Iraqi. Any other pair of interlocutors can be set side by side. Those get no summary, so that none is invented.

Every node, link and comparison carries three texts: **Intuition**, **Guided Text** and **Scholarly Audit**.
- The depth control is in the toolbar and in the detail panel. The chosen depth is remembered.
- At Scholarly Audit, the panel adds:
  - the linked reader notes from `explanations.json`, shown by key rather than copied, with variant spellings shown once;
  - the cited paragraphs, quoted live from the lecture files, each with a "Read in context" link (`/lecture/N?p=¶`).

There are filters for lecture, tradition (Islamic, Western, Core Concept), stance and keyword. The keyword search ignores diacritics. `?node=<id>` links to a node, and `?lecture=N` opens filtered.

## Exports

These are in the toolbar. They export the current filtered view or the full graph, at the current depth.

- **Anki `.tsv`**: UTF-8 with Anki's header lines (`#separator:tab`, `#html:true`, `#columns:Front	Back	Tags`, `#tags column:3`). Import it as the Basic note type.
  - There is one card per node, link and comparison.
  - Tags: `iqbal-reconstruction`, `lecture-N`, `islamic`/`western`/`core-concept`, the stance and certainty on links, and `depth-intuition`/`depth-guided-text`/`depth-scholarly-audit`.
  - Fields are HTML-escaped, so a tab or line break in the text can't break a row.
- **Obsidian `.md`**: YAML frontmatter with title, source, edition, `scaffolding_level`, scope, date, lectures and tags.
  - Sections cover lectures, concepts, interlocutors, relationships and comparisons.
  - Q&A uses collapsible `> [!question]-` callouts.
  - Every concept and thinker is a `[[wikilink]]`, so the notes join an existing vault.

Both exporters live in `src/lib/graph-export.ts`. That file has no React or DOM code, so it is unit-tested under Node. No CDN is used, and everything works offline.

## Data and verification

The data is in `src/data/iqbal-graph-data.json`; `src/lib/graph.ts` holds its types, filters and the deterministic layout.

- Paragraph references are 0-based indexes into `src/data/lectures/<n>.json`. They are shown as ¶ index + 1, so they match the reader.
- **Quotations:** any text in “curly quotes” is verbatim. `tests/validate-graph.mjs` checks every quote against the cited paragraphs. Everything else is a labelled summary.
- **Appearances:** each interlocutor's lecture list must equal the lectures where the repo's text names them. It is cross-checked by name against the Iqbal Academy Pakistan edition PDF in `attached_assets/`, using `pdftotext`.
- **Links to `explanations.json`:** every link must point to an existing entry.

### Flags (couldn't be confirmed in the text, or need care)

- **Khudi** and **'Ishq / 'Aql** are poetry terms. They do not occur in the lectures, which say "ego", "intuition" and "thought". They are used only as labels, and are flagged.
- **Wahdat al-Wujud** is not named in the lectures. Iqbal speaks of "pantheistic Sufism".
- **"Immortality is not a right but an achievement"** does not occur. The graph quotes Iqbal's own sentence instead (Lecture IV): “Personal immortality, then, is not ours as of right; it is to be achieved by personal effort.”
- **'Iraqi**: the editor's notes (Lecture III n. 34; Lecture VII n. 5) say the treatise Iqbal ascribes to 'Iraqi is by 'Ayn al-Qudat Hamadani.
- **Sirhindi**: the "Sirhind" in Lecture II refers to the poet Nasir 'Ali, not the Shaykh. Sirhindi is explicit only in Lecture VII.
- **Miskawayh**: Iqbal's evolutionary reading of him is his own, and is debated.
- **Interpretive links**: Spiritual Democracy → Tauhid, and Critique of Pantheism → Sirhindi.
- **Interpretive comparisons**: Rumi–Nietzsche, Ibn al-'Arabi–Sirhindi (a constructed pairing; the Wujud/Shuhud contrast is outside the text) and Bergson–'Iraqi. Only Ghazali–Kant is Iqbal's own comparison (Lecture I).
- **No page numbers** are given anywhere. Citations use lecture and paragraph, because the repo's text and the PDF paginate differently.

## Tests

Run `pnpm test` (or `node tests/run-all.mjs --build`). The output is in `tests/TEST-OUTPUT.txt`.
- The browser suite needs `playwright-core` and Chromium. Set `PLAYWRIGHT_CORE` or `CHROMIUM_PATH` if they aren't installed locally.
