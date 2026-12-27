// Validates src/data/guides/<n>.json, the short versions and deeper notes of the lectures, against
// the reader's own data: the parts cover the lecture, quotations are verbatim, and every link leads somewhere.
import fs from 'node:fs';
import path from 'node:path';
import { DATA, fold, loadLectures, readJson, suite } from './lib.mjs';

const quotationsIn = (text) => [...text.matchAll(/“([^”]+)”/g)].flatMap((m) => m[1].split(/\s*…\s*/).filter(Boolean));

export function run() {
  const t = suite('Guides (data/guides)');
  const lectures = loadLectures();
  const nodes = new Set(readJson(path.join(DATA, 'iqbal-graph-data.json')).nodes.map((n) => n.id));
  const explanations = readJson(path.join(DATA, 'explanations.json'));
  const textOf = Object.fromEntries(Object.entries(lectures).map(([id, l]) => [id, fold(l.paragraphs.join(' '))]));
  const files = fs.readdirSync(path.join(DATA, 'guides')).filter((f) => f.endsWith('.json'));
  t.ok(files.sort().join() === '1.json,2.json,3.json,4.json,5.json,6.json,7.json', 'each of the seven lectures has its guide', files.join(', '));

  for (const file of files) {
    const id = Number(file[0]);
    const guide = readJson(path.join(DATA, 'guides', file));
    const { paragraphs } = lectures[id];
    // A passage ends at each paragraph that has an explanation (see src/lib/passages.ts).
    const explained = Object.keys(readJson(path.join(DATA, `interpretations/${id}.json`))).map(Number);
    const passageStarts = new Set([0, ...explained.map((k) => k + 1)]);
    const at = (part) => `L${id} ${part.id}`;

    t.ok(typeof guide.reviewed === 'boolean', `L${id}: says whether a scholar has checked it`);
    t.ok(guide.parts.length >= 5 && guide.parts.length <= 8, `L${id}: 5–8 parts`, String(guide.parts.length));
    t.ok(new Set(guide.parts.map((p) => p.id)).size === guide.parts.length, `L${id}: part ids are unique`);
    t.ok(guide.parts[0].start === 0 && guide.parts.at(-1).end === paragraphs.length - 1, `L${id}: parts cover the whole lecture`);
    guide.parts.forEach((part, i) => {
      t.ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(part.id), `${at(part)}: id works in an address`);
      t.ok(part.end >= part.start && (i === 0 || part.start === guide.parts[i - 1].end + 1), `${at(part)}: follows the part before it`);
      t.ok(passageStarts.has(part.start), `${at(part)}: begins where a passage begins`, `¶${part.start + 1}`);
      const words = part.brief.split(/\s+/).length;
      t.ok(part.title.trim() && words >= 40 && words <= 120, `${at(part)}: has a title and a short version of 40–120 words`, `${words} words`);
      for (const q of quotationsIn(part.brief)) t.ok(textOf[id].includes(fold(q)), `${at(part)}: quotation is verbatim`, `“${q}”`);

      const note = part.deeper;
      t.ok(note, `${at(part)}: has a deeper note`);
      if (!note) return;
      t.ok(typeof note.reviewed === 'boolean', `${at(part)}: note says whether a scholar has checked it`);
      t.ok(note.title.trim() && note.points.length >= 3 && note.points.every((p) => p.label.trim() && p.text.trim()), `${at(part)}: note has a title and points`);
      for (const q of note.points.flatMap((p) => quotationsIn(p.text)))
        t.ok(textOf[id].includes(fold(q)), `${at(part)}: quotation in the note is verbatim`, `“${q}”`);
      for (const term of note.terms) t.ok(`${term}|${id}` in explanations || `${term}|generic` in explanations, `${at(part)}: word card "${term}" exists`);
      t.ok(note.map.length > 0 && note.map.every((n) => nodes.has(n)), `${at(part)}: entries on the map exist`, note.map.join(', '));
      t.ok(note.returnsTitle.trim() && note.returns.length > 0, `${at(part)}: note leads on to other places in the book`);
      for (const r of note.returns) {
        const where = `L${r.lecture} ¶${r.paragraph + 1}`;
        const target = lectures[r.lecture]?.paragraphs[r.paragraph];
        t.ok(typeof target === 'string', `${at(part)}: ${where} exists`);
        for (const q of quotationsIn(r.text)) t.ok(fold(target ?? '').includes(fold(q)), `${at(part)}: quotation stands word for word in ${where}`, `“${q}”`);
      }
      t.ok(note.sources.length > 0 && note.sources.every((s) => s.label.trim() && s.url.startsWith('https://')), `${at(part)}: note names its sources`);
    });
  }
  return t.report();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = run();
  console.log(r.lines.join('\n'));
  process.exit(r.failed ? 1 : 0);
}
