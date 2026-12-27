# Concept Graph & Interlocutor Map

The route is `/graph`. It is linked from the home page and from three places in a lecture:

- the header, where it opens with that lecture only;
- the card of a word that has an entry on the map;
- a deeper note, which leads to the thinkers and ideas it is about, and to their comparison if there is one.

It leads back to the same places. A panel lists the deeper notes that take up its entry ("Go deeper"), and the arrow at the top left returns to the lecture the reader came from.

## What it shows

- **7 lecture nodes**, in the standard 1934 order (I–VII).
- **18 core concepts**.
- **20 interlocutors**: 11 classical Islamic and 9 Western.
- **47 typed, directional links**. Each one is *synthesizes* (solid line), *critiques* (dashed) or *reframes* (dotted). Each link has a rationale, cited paragraphs, and a certainty of `explicit` (stated by Iqbal) or `interpretive` (a study link, flagged "verify").
- **4 comparisons** in Compare mode: Ghazali–Kant, Rumi–Nietzsche, Ibn al-'Arabi–Sirhindi and Bergson–'Iraqi. Any other pair of interlocutors can be set side by side. Those get no summary, so that none is invented.

Every node, link and comparison carries three texts, named like the layers of a lecture: **In brief**, **Explained** and **Deeper**. In the data and the code they are still called `intuition`, `guidedText` and `scholarlyAudit`.
- The depth control is in the toolbar and in the detail panel. The chosen depth is remembered.
- At Deeper, the panel adds:
  - the linked reader notes from `explanations.json`, shown by key rather than copied, with variant spellings shown once;
  - the cited paragraphs, quoted live from the lecture files, each with a "Read in context" link.

There are filters for lecture, tradition (Islamic, Western, Core Concept), stance and keyword. The keyword search ignores diacritics.

The map opens at a scale at which names are at least 11 pixels tall. If the part that is shown can't fit the screen at that scale in its usual places, as with one lecture on a phone, it is laid out closer together (`layoutFor` in `src/lib/graph.ts`).

## Addresses

The map keeps its state in its address, except for the search, so that a link or the Back button finds it as it was:

| Address | Opens |
|---|---|
| `/graph?node=<id>` | a node |
| `/graph?link=<id>` | a link |
| `/graph?tab=compare&a=<id>&b=<id>` | a comparison of two interlocutors |
| `/graph?lecture=1,3&tradition=western&stance=critiques` | the map with filters, one or more values each |
| `…&from=<lecture>` or `…&from=<lecture>:<part>` | the same, with a way back to that lecture or to its deeper note |
| `/lecture/N?p=¶&map=<the map's query, encoded>` | a paragraph, with a way back to the map |
| `/lecture/N?note=<part>&map=…` | a deeper note, with a way back to the map |

`src/lib/way-back.ts` reads `from` and `map`.

## Exports

These are in the toolbar. They export the current filtered view or the full graph, at the current depth.

- **Anki `.tsv`**: UTF-8 with Anki's header lines (`#separator:tab`, `#html:true`, `#columns:Front	Back	Tags`, `#tags column:3`). Import it as the Basic note type.
  - There is one card per node, link and comparison.
  - Tags: `iqbal-reconstruction`, `lecture-N`, `islamic`/`western`/`core-concept`, the stance and certainty on links, and `depth-in-brief`/`depth-explained`/`depth-deeper`.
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
- **Deeper notes** name their entries in `map` (`src/data/guides/<n>.json`). `tests/validate-guides.mjs` checks that the entries exist.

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
