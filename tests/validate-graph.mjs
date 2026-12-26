// Validates src/data/iqbal-graph-data.json against the reader's own data:
// schema, ids, links to explanations.json, evidence paragraphs, verbatim quotations,
// lecture appearances, and (when pdftotext is available) the Iqbal Academy PDF.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DATA, ROOT, fold, loadLectures, readJson, suite } from './lib.mjs';

export function run() {
  const t = suite('Graph data (iqbal-graph-data.json)');
  const g = readJson(path.join(DATA, 'iqbal-graph-data.json'));
  const ex = readJson(path.join(DATA, 'explanations.json'));
  const lectures = loadLectures();
  const para = (l, p) => lectures[l]?.body?.paragraphs?.[p] ?? lectures[l]?.paragraphs?.[p];
  const paras = (l) => lectures[l].paragraphs;

  const STANCES = new Set(['synthesizes', 'critiques', 'reframes']);
  const TYPES = new Set(['lecture', 'concept', 'interlocutor']);
  const TRAD = { lecture: ['lecture'], concept: ['core'], interlocutor: ['islamic', 'western'] };
  const LEVELS = ['intuition', 'guidedText', 'scholarlyAudit'];

  const byId = new Map();
  for (const n of g.nodes) {
    t.ok(!byId.has(n.id), `unique node id ${n.id}`);
    byId.set(n.id, n);
  }
  const count = (type, trad) => g.nodes.filter((n) => n.type === type && (!trad || n.tradition === trad)).length;
  t.ok(count('lecture') === 7, '7 lecture nodes', String(count('lecture')));
  t.ok(count('concept') >= 15 && count('concept') <= 20, '15–20 concept nodes', String(count('concept')));
  t.ok(count('interlocutor', 'islamic') === 11, '11 classical Islamic interlocutors', String(count('interlocutor', 'islamic')));
  t.ok(count('interlocutor', 'western') === 9, '9 Western interlocutors', String(count('interlocutor', 'western')));
  t.ok(JSON.stringify(g.nodes.filter((n) => n.type === 'lecture').map((n) => n.order1934)) === '[1,2,3,4,5,6,7]', 'lectures in 1934 order 1–7');

  const checkDepths = (obj, label) => {
    for (const lv of LEVELS) t.ok(typeof obj.depths?.[lv] === 'string' && obj.depths[lv].trim().length > 10, `${label}: ${lv} populated`);
  };
  const checkEvidence = (evs, label) => {
    for (const e of evs ?? []) t.ok(typeof para(e.lecture, e.paragraph) === 'string', `${label}: evidence L${e.lecture}¶${e.paragraph} exists`);
  };
  // Every “…” in the two reader-facing levels must be verbatim in the given source paragraphs.
  const checkQuotes = (texts, sourceParas, label) => {
    const hay = fold(sourceParas.join(' '));
    for (const text of texts) {
      for (const m of text.matchAll(/“([^”]+)”/g)) {
        const parts = m[1].split(/\s*…\s*/).filter(Boolean);
        for (const part of parts) t.ok(hay.includes(fold(part)), `${label}: quotation is verbatim`, `“${part.slice(0, 70)}”`);
      }
    }
  };

  for (const n of g.nodes) {
    t.ok(TYPES.has(n.type), `${n.id}: known type`);
    t.ok(TRAD[n.type]?.includes(n.tradition), `${n.id}: tradition fits type`);
    t.ok(Array.isArray(n.lectures) && n.lectures.length > 0 && n.lectures.every((l) => l >= 1 && l <= 7), `${n.id}: lecture ids 1–7`);
    checkDepths(n, n.id);
    checkEvidence(n.evidence, n.id);
    for (const k of n.explanationKeys ?? []) t.ok(k in ex, `${n.id}: explanation key "${k}" exists in explanations.json`);
    if (n.type === 'concept') {
      const re = new RegExp(n.evidenceTerms, 'i');
      for (const e of n.evidence) t.ok(re.test(fold(para(e.lecture, e.paragraph))) || re.test(para(e.lecture, e.paragraph)), `${n.id}: evidence L${e.lecture}¶${e.paragraph} is about the concept`);
      checkQuotes([n.depths.intuition, n.depths.guidedText], n.evidence.map((e) => para(e.lecture, e.paragraph)), n.id);
    }
    if (n.type === 'interlocutor') {
      const re = new RegExp(n.nameForms);
      const found = [1, 2, 3, 4, 5, 6, 7].filter((l) => paras(l).some((p) => re.test(p) || re.test(fold(p).replace(/\b\w/g, (c) => c.toUpperCase()))));
      t.ok(JSON.stringify(found) === JSON.stringify(n.lectures), `${n.id}: lecture appearances match the text`, `listed ${n.lectures} found ${found}`);
      checkQuotes([n.depths.intuition, n.depths.guidedText], n.lectures.flatMap(paras), n.id);
    }
  }

  const degree = new Map();
  for (const e of g.edges) {
    const s = byId.get(e.source), d = byId.get(e.target);
    t.ok(s && d, `${e.id}: endpoints exist`);
    t.ok(STANCES.has(e.stance), `${e.id}: stance is one of synthesizes/critiques/reframes`);
    t.ok(['explicit', 'interpretive'].includes(e.certainty), `${e.id}: certainty flagged`);
    t.ok(e.evidence?.length > 0, `${e.id}: has evidence`);
    checkDepths(e, e.id);
    checkEvidence(e.evidence, e.id);
    if (!s || !d) continue;
    degree.set(s.id, (degree.get(s.id) ?? 0) + 1);
    degree.set(d.id, (degree.get(d.id) ?? 0) + 1);
    t.ok(JSON.stringify(e.lectures) === JSON.stringify([...new Set(e.evidence.map((x) => x.lecture))].sort()), `${e.id}: lectures match evidence`);
    if (d.type === 'interlocutor') {
      const re = new RegExp(d.nameForms);
      t.ok(e.evidence.some((x) => re.test(para(x.lecture, x.paragraph))), `${e.id}: ${d.label} is named in the evidence`);
      t.ok(e.lectures.every((l) => d.lectures.includes(l)), `${e.id}: lectures are among ${d.id}'s appearances`);
    }
    checkQuotes([e.depths.intuition, e.depths.guidedText], e.evidence.map((x) => para(x.lecture, x.paragraph)), e.id);
  }
  for (const n of g.nodes) {
    if (n.type === 'lecture') {
      t.ok(g.nodes.some((c) => c.type === 'concept' && c.lectures.includes(n.lecture)), `${n.id}: not an orphan (has concepts)`);
    } else t.ok((degree.get(n.id) ?? 0) > 0, `${n.id}: not an orphan (has stance edges)`);
  }
  for (const s of ['synthesizes', 'critiques', 'reframes']) t.ok(g.edges.some((e) => e.stance === s), `at least one ${s} edge`);

  for (const c of g.comparisons) {
    t.ok(byId.get(c.a)?.type === 'interlocutor' && byId.get(c.b)?.type === 'interlocutor', `comparison ${c.id}: both sides are interlocutors`);
    checkDepths(c, `comparison ${c.id}`);
    checkEvidence(c.evidence, `comparison ${c.id}`);
    const src = c.evidence.map((x) => para(x.lecture, x.paragraph));
    checkQuotes([c.depths.intuition, c.depths.guidedText, ...c.aspects.flatMap((a) => [a.a, a.b])], src, `comparison ${c.id}`);
  }
  const pairs = g.comparisons.map((c) => [c.a, c.b].join('|'));
  for (const p of ['ghazali|kant', 'rumi|nietzsche', 'ibn-arabi|sirhindi', 'bergson|iraqi']) t.ok(pairs.includes(p), `comparison ${p} present`);

  // Cross-check every interlocutor's lecture appearances against the Iqbal Academy PDF.
  const pdf = fs.readdirSync(path.join(ROOT, 'attached_assets')).find((f) => /^The_Reconstruction.*\.pdf$/.test(f));
  let pdfText = null;
  try {
    pdfText = execFileSync('pdftotext', ['-layout', path.join(ROOT, 'attached_assets', pdf), '-'], { maxBuffer: 64 << 20 }).toString();
  } catch {
    t.ok(true, 'PDF cross-check skipped (pdftotext not installed)');
  }
  if (pdfText) {
    const heads = [/^\s*KNOWLEDGE AND RELIGIOUS EXPERIENCE\s*$/m, /^\s*THE PHILOSOPHICAL TEST OF THE\s*$/m, /^\s*THE CONCEPTION OF GOD AND THE\s*$/m,
      /^\s*THE HUMAN EGO.{1,3}HIS FREEDOM AND\s*$/m, /^\s*THE SPIRIT OF MUSLIM CULTURE\s*$/m, /^\s*THE PRINCIPLE OF MOVEMENT IN THE\s*$/m,
      /^\s*IS RELIGION POSSIBLE\?/m, /^\s*NOTES AND REFERENCES\s*$/m];
    const starts = heads.map((re) => {
      const m = pdfText.slice(4000).match(re);
      return m ? m.index + 4000 : -1;
    });
    t.ok(starts.every((s, i) => s > 0 && (i === 0 || s > starts[i - 1])), 'PDF: found all seven lecture headings in order');
    const section = (l) => pdfText.slice(starts[l - 1], starts[l]).replace(/-\n\s*/g, '').replace(/\s+/g, ' ');
    for (const n of g.nodes.filter((x) => x.type === 'interlocutor')) {
      const re = new RegExp(n.nameForms);
      for (const l of n.lectures) {
        const sec = section(l);
        t.ok(re.test(sec) || re.test(fold(sec).replace(/\b\w/g, (c) => c.toUpperCase())), `PDF: ${n.label} named in Lecture ${l}`);
      }
    }
  }
  return t.report();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = run();
  console.log(r.lines.join('\n'));
  process.exit(r.failed ? 1 : 0);
}
