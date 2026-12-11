/**
 * Client-side exporters for the Concept Graph: Anki (tab-separated, UTF-8) and
 * Obsidian Markdown. Both work on whatever slice of the graph is passed in, so
 * the page can export either the full graph or the current filtered view.
 *
 * Kept free of React and browser APIs so the tests can run it under Node.
 */
import type { Comparison, DepthLevel, GraphEdge, GraphNode } from './graph';

export interface ExportInput {
  nodes: GraphNode[];
  edges: GraphEdge[];
  comparisons: Comparison[];
  /** All nodes, used to name edge endpoints that the slice does not contain. */
  allNodes: GraphNode[];
  depth: DepthLevel;
  /** Human-readable description of the filters, written into the export. */
  scope: string;
  generatedAt?: Date;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const DEPTH_TAG: Record<DepthLevel, string> = {
  intuition: 'depth-intuition',
  guidedText: 'depth-guided-text',
  scholarlyAudit: 'depth-scholarly-audit',
};
const DEPTH_NAME: Record<DepthLevel, string> = {
  intuition: 'Intuition',
  guidedText: 'Guided Text',
  scholarlyAudit: 'Scholarly Audit',
};
const STANCE_VERB: Record<GraphEdge['stance'], string> = {
  synthesizes: 'synthesizes (builds on / affirms)',
  critiques: 'critiques (challenges / moves beyond)',
  reframes: 'reframes (reinterprets through a Qur’anic, Iqbalian lens)',
};

export function cite(evidence: { lecture: number; paragraph: number }[]) {
  return evidence.map((e) => `Lecture ${ROMAN[e.lecture]}, ¶${e.paragraph + 1}`).join('; ');
}

/* ---------------- Anki ---------------- */

/**
 * One Anki field in HTML mode: HTML-escaped, tabs folded to spaces, line breaks
 * as <br>, so a field can never break the tab-separated row structure.
 */
export function ankiField(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\t/g, ' ')
    .replace(/\r\n?|\n/g, '<br>');
}

export function ankiTag(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function nodeTags(n: GraphNode, depth: DepthLevel) {
  const tags = ['iqbal-reconstruction', n.type, ...n.lectures.map((l) => `lecture-${l}`), DEPTH_TAG[depth]];
  if (n.tradition !== 'lecture') tags.push(n.tradition === 'core' ? 'core-concept' : n.tradition);
  return tags;
}

export interface AnkiCard {
  front: string;
  back: string;
  tags: string[];
}

export function ankiCards(input: ExportInput): AnkiCard[] {
  const { depth } = input;
  const name = new Map(input.allNodes.map((n) => [n.id, n]));
  const cards: AnkiCard[] = [];
  for (const n of input.nodes) {
    const front =
      n.type === 'lecture'
        ? `${n.label} — what is this lecture about?`
        : n.type === 'concept'
          ? `In Iqbal's Reconstruction, what is “${n.label}”?`
          : `What role does ${n.label}${n.dates ? ` (${n.dates})` : ''} play in Iqbal's Reconstruction?`;
    const lectures = `Lectures: ${n.lectures.map((l) => ROMAN[l]).join(', ')}`;
    const evidence = n.evidence.length ? `\nEvidence: ${cite(n.evidence)}` : '';
    cards.push({ front, back: `${n.depths[depth]}\n\n${lectures}${depth === 'scholarlyAudit' ? evidence : ''}`, tags: nodeTags(n, depth) });
  }
  for (const e of input.edges) {
    const s = name.get(e.source), t = name.get(e.target);
    if (!s || !t) continue;
    const back = `Iqbal's “${s.label}” ${STANCE_VERB[e.stance]} ${t.label}.\n\n${e.depths[depth]}\n\nEvidence: ${cite(e.evidence)}${e.certainty === 'interpretive' ? '\n(Interpretive link — verify against the text.)' : ''}`;
    const tags = ['iqbal-reconstruction', 'edge', e.stance, ...e.lectures.map((l) => `lecture-${l}`), DEPTH_TAG[depth], e.certainty];
    if (t.tradition === 'islamic' || t.tradition === 'western') tags.push(t.tradition);
    cards.push({ front: `How does Iqbal's “${s.label}” relate to ${t.label}?`, back, tags });
  }
  for (const c of input.comparisons) {
    const a = name.get(c.a), b = name.get(c.b);
    if (!a || !b) continue;
    const rows = c.aspects.map((x) => `${x.label}: ${a.label} — ${x.a} | ${b.label} — ${x.b}`).join('\n');
    cards.push({
      front: `Compare ${a.label} and ${b.label} as Iqbal reads them.`,
      back: `${c.depths[depth]}\n\n${rows}${c.certainty === 'interpretive' ? '\n(Interpretive pairing — not made directly by Iqbal.)' : ''}`,
      tags: ['iqbal-reconstruction', 'comparison', c.certainty, DEPTH_TAG[depth], ...new Set([a.tradition, b.tradition])],
    });
  }
  return cards.map((c) => ({ ...c, tags: [...new Set(c.tags.map(ankiTag))] }));
}

/** Anki 2.1.55+ "Notes in Plain Text" with header lines: Front, Back, Tags. */
export function toAnkiTsv(input: ExportInput): string {
  const header = ['#separator:tab', '#html:true', '#columns:Front\tBack\tTags', '#tags column:3'];
  const rows = ankiCards(input).map((c) => [ankiField(c.front), ankiField(c.back), c.tags.join(' ')].join('\t'));
  return [...header, ...rows].join('\n') + '\n';
}

/* ---------------- Obsidian ---------------- */

/** A wikilink target: Obsidian forbids [ ] | # ^ \ / : in note names. */
export function wikiName(label: string) {
  return label.replace(/[[\]|#^\\/:]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function wikilink(label: string) {
  return `[[${wikiName(label)}]]`;
}

/** JSON strings are valid YAML double-quoted scalars, so this never produces broken frontmatter. */
const yamlStr = (s: string) => JSON.stringify(s);

/** Every line of a callout body must start with "> ". */
function quoteBlock(text: string) {
  return text
    .split('\n')
    .map((l) => (l.trim() ? `> ${l}` : '>'))
    .join('\n');
}

function callout(question: string, answer: string) {
  return `> [!question]- ${question.replace(/\n/g, ' ')}\n${quoteBlock(answer)}`;
}

export function toObsidianMarkdown(input: ExportInput): string {
  const { depth } = input;
  const date = (input.generatedAt ?? new Date()).toISOString().slice(0, 10);
  const name = new Map(input.allNodes.map((n) => [n.id, n]));
  const lectures = [...new Set(input.nodes.flatMap((n) => n.lectures))].sort((a, b) => a - b);
  const fm = [
    '---',
    `title: ${yamlStr('Iqbal — Concept Graph & Interlocutor Map')}`,
    `source: ${yamlStr('Muhammad Iqbal, The Reconstruction of Religious Thought in Islam (1934)')}`,
    `edition: ${yamlStr('Iqbal Academy Pakistan edition, ed. M. Saeed Sheikh')}`,
    `scaffolding_level: ${yamlStr(DEPTH_NAME[depth])}`,
    `scope: ${yamlStr(input.scope)}`,
    `created: ${date}`,
    `lectures: [${lectures.join(', ')}]`,
    `tags: [${['iqbal', 'reconstruction', 'flashcards', DEPTH_TAG[depth]].map(yamlStr).join(', ')}]`,
    '---',
  ];
  const out: string[] = [fm.join('\n'), '', '# Iqbal — Concept Graph & Interlocutor Map', ''];
  out.push(
    `Scaffolding level: **${DEPTH_NAME[depth]}**. Scope: ${input.scope}. Paragraph numbers (¶) follow the interactive reader. Text in “curly quotes” is Iqbal's own wording; links marked *interpretive* are study constructs, not claims Iqbal makes directly.`,
    '',
  );

  const section = (title: string, nodes: GraphNode[]) => {
    if (!nodes.length) return;
    out.push(`## ${title}`, '');
    for (const n of nodes) {
      out.push(`### ${wikilink(n.label)}`, '');
      const meta = [`Lectures ${n.lectures.map((l) => ROMAN[l]).join(', ')}`];
      if (n.dates) meta.unshift(n.dates);
      out.push(`*${meta.join(' · ')}*`, '');
      out.push(callout(n.type === 'interlocutor' ? `Who is ${n.label} for Iqbal?` : `What is ${n.label}?`, n.depths[depth]), '');
      if (depth === 'scholarlyAudit' && n.evidence.length) out.push(`Evidence: ${cite(n.evidence)}`, '');
      const rel = input.edges.filter((e) => e.source === n.id || e.target === n.id);
      if (rel.length) {
        out.push('Links:');
        for (const e of rel) {
          const other = name.get(e.source === n.id ? e.target : e.source);
          if (other) out.push(`- ${e.source === n.id ? '→' : '←'} *${e.stance}* ${wikilink(other.label)} (${cite(e.evidence)})`);
        }
        out.push('');
      }
    }
  };
  section('Lectures', input.nodes.filter((n) => n.type === 'lecture'));
  section('Core concepts', input.nodes.filter((n) => n.type === 'concept'));
  section('Classical Islamic interlocutors', input.nodes.filter((n) => n.tradition === 'islamic'));
  section('Western philosophers and scientists', input.nodes.filter((n) => n.tradition === 'western'));

  if (input.edges.length) {
    out.push('## Relationships', '');
    for (const e of input.edges) {
      const s = name.get(e.source), t = name.get(e.target);
      if (!s || !t) continue;
      out.push(
        callout(`How does ${s.label} ${e.stance === 'synthesizes' ? 'build on' : e.stance === 'critiques' ? 'critique' : 'reframe'} ${t.label}?`,
          `${wikilink(s.label)} *${STANCE_VERB[e.stance]}* ${wikilink(t.label)}${e.certainty === 'interpretive' ? ' — *interpretive*' : ''}\n\n${e.depths[depth]}\n\nEvidence: ${cite(e.evidence)}`),
        '',
      );
    }
  }
  if (input.comparisons.length) {
    out.push('## Comparisons', '');
    for (const c of input.comparisons) {
      const a = name.get(c.a), b = name.get(c.b);
      if (!a || !b) continue;
      const table = [
        `| | ${wikilink(a.label)} | ${wikilink(b.label)} |`,
        '|---|---|---|',
        ...c.aspects.map((x) => `| ${x.label} | ${x.a.replace(/\|/g, '\\|')} | ${x.b.replace(/\|/g, '\\|')} |`),
      ].join('\n');
      out.push(callout(`Compare ${a.label} and ${b.label}`, `${c.depths[depth]}${c.certainty === 'interpretive' ? ' *(interpretive pairing)*' : ''}\n\n${table}`), '');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function download(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
