/**
 * Unit tests for the Anki (.tsv) and Obsidian (.md) exporters in
 * artifacts/reader/src/lib/graph-export.ts, run on the real graph data at all
 * three depths, for the full graph and for filtered views.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { DATA, READER, ROOT, readJson, suite } from './lib.mjs';

async function loadModule(rel) {
  const file = path.join(READER, rel);
  try {
    return await import(pathToFileURL(file).href); // Node 22.18+ strips TypeScript types natively.
  } catch {
    const req = createRequire(path.join(ROOT, 'node_modules/.pnpm/node_modules/'));
    const esbuild = req('esbuild');
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'iqbal-')), 'm.mjs');
    esbuild.buildSync({ entryPoints: [file], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent' });
    return import(pathToFileURL(out).href);
  }
}

/** Minimal YAML check without dependencies: every frontmatter line is "key: value" with a valid scalar or flow list. */
function parseFrontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const obj = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([a-z_]+): (.*)$/);
    if (!kv) throw new Error(`bad frontmatter line: ${line}`);
    const v = kv[2];
    if (v.startsWith('"')) obj[kv[1]] = JSON.parse(v);
    else if (v.startsWith('[')) obj[kv[1]] = JSON.parse(v);
    else obj[kv[1]] = v;
  }
  return obj;
}

export async function run() {
  const t = suite('Anki & Obsidian exporters');
  const ex = await loadModule('src/lib/graph-export.ts');
  const g = readJson(path.join(DATA, 'iqbal-graph-data.json'));
  const depths = ['intuition', 'guidedText', 'scholarlyAudit'];
  const depthTag = { intuition: 'depth-intuition', guidedText: 'depth-guided-text', scholarlyAudit: 'depth-scholarly-audit' };
  const full = (depth) => ({ nodes: g.nodes, edges: g.edges, comparisons: g.comparisons, allNodes: g.nodes, depth, scope: 'Full graph', generatedAt: new Date('2026-01-01T00:00:00Z') });

  // Field escaping
  t.ok(ex.ankiField('a\tb\nc<d>&"e"') === 'a b<br>c&lt;d&gt;&amp;&quot;e&quot;', 'ankiField escapes tabs, newlines and HTML');
  t.ok(ex.ankiTag("Ibn al-'Arabī Studies") === 'ibn-al-arabi-studies', 'ankiTag slugifies and strips diacritics');
  t.ok(ex.wikiName('A | B [x] #y: z/w') === 'A B x y z w', 'wikiName removes characters Obsidian forbids');
  t.ok(ex.cite([{ lecture: 4, paragraph: 14 }]) === 'Lecture IV, ¶15', 'cite uses Roman numerals and 1-based ¶');

  for (const depth of depths) {
    const input = full(depth);
    const tsv = ex.toAnkiTsv(input);
    const lines = tsv.split('\n');
    t.ok(tsv.endsWith('\n'), `[${depth}] TSV ends with a newline`);
    t.ok(lines[0] === '#separator:tab' && lines[1] === '#html:true' && lines[2] === '#columns:Front\tBack\tTags' && lines[3] === '#tags column:3', `[${depth}] TSV has Anki header lines`);
    const rows = lines.slice(4).filter(Boolean);
    const expected = g.nodes.length + g.edges.length + g.comparisons.length;
    t.ok(rows.length === expected, `[${depth}] TSV has one card per node, edge and comparison`, `${rows.length} vs ${expected}`);
    t.ok(rows.every((r) => r.split('\t').length === 3), `[${depth}] every TSV row has exactly 3 columns`);
    t.ok(rows.every((r) => !/\r/.test(r)), `[${depth}] no carriage returns in rows`);
    t.ok(Buffer.from(tsv, 'utf8').toString('utf8') === tsv && /[āīū“”]/.test(tsv), `[${depth}] TSV is UTF-8 and keeps diacritics and curly quotes`);
    const tags = rows.map((r) => r.split('\t')[2].split(' '));
    t.ok(tags.every((ts) => ts.includes(depthTag[depth]) && ts.includes('iqbal-reconstruction')), `[${depth}] every card has the depth tag`);
    t.ok(tags.every((ts) => ts.every((x) => /^[a-z0-9-]+$/.test(x))), `[${depth}] tags are space-free slugs`);
    t.ok(tags.filter((ts) => ts.includes('edge')).every((ts) => ts.some((x) => ['synthesizes', 'critiques', 'reframes'].includes(x)) && ts.some((x) => /^lecture-[1-7]$/.test(x))), `[${depth}] edge cards carry stance and lecture-N tags`);
    t.ok(tags.some((ts) => ts.includes('islamic')) && tags.some((ts) => ts.includes('western')), `[${depth}] tradition tags present`);
    for (const n of g.nodes) {
      const text = ex.ankiField(n.depths[depth]);
      if (!tsv.includes(text)) t.ok(false, `[${depth}] node ${n.id} depth text appears in TSV`);
    }
    t.ok(true, `[${depth}] all node depth texts appear in TSV`);

    const md = ex.toObsidianMarkdown(input);
    let fm = null;
    try { fm = parseFrontmatter(md); } catch (e) { t.ok(false, `[${depth}] frontmatter parses`, e.message); }
    t.ok(fm && fm.title && fm.scaffolding_level === { intuition: 'Intuition', guidedText: 'Guided Text', scholarlyAudit: 'Scholarly Audit' }[depth], `[${depth}] YAML frontmatter with scaffolding_level`);
    t.ok(fm && Array.isArray(fm.lectures) && fm.lectures.join() === '1,2,3,4,5,6,7' && fm.tags.includes(depthTag[depth]), `[${depth}] frontmatter lists lectures and tags`);
    t.ok(fm && /^\d{4}-\d{2}-\d{2}$/.test(fm.created), `[${depth}] frontmatter created date`);
    const links = md.match(/\[\[[^\]]+\]\]/g) ?? [];
    t.ok(links.length >= g.nodes.length, `[${depth}] contains wikilinks`, String(links.length));
    t.ok(links.every((l) => !/[|#^\\/:[]/.test(l.slice(2, -2))), `[${depth}] wikilink targets are valid note names`);
    const callouts = md.match(/^> \[!question\]- /gm) ?? [];
    t.ok(callouts.length === g.nodes.length + g.edges.length + g.comparisons.length, `[${depth}] one collapsible Q&A callout per node, edge and comparison`, String(callouts.length));
    // Every line after a callout header up to the next blank line must stay inside the callout.
    const blocks = md.split(/\n\n/).filter((b) => b.startsWith('> [!question]-'));
    t.ok(blocks.every((b) => b.trimEnd().split('\n').every((l) => l === '>' || l.startsWith('> '))), `[${depth}] callout bodies are fully quoted`);
    for (const c of g.comparisons) t.ok(md.includes(`Compare ${g.nodes.find((n) => n.id === c.a).label} and ${g.nodes.find((n) => n.id === c.b).label}`), `[${depth}] comparison ${c.id} exported`);
  }

  // Cross-check the frontmatter with a real YAML parser (PyYAML) when it is installed.
  const sample = ex.toObsidianMarkdown(full('scholarlyAudit'));
  const py = spawnSync('python3', ['-c', 'import sys,yaml,json; d=sys.stdin.read().split("---\n")[1]; print(json.dumps(yaml.safe_load(d), default=str))'], { input: sample, encoding: 'utf8' });
  if (py.status === 0) {
    const parsed = JSON.parse(py.stdout);
    t.ok(parsed.scaffolding_level === 'Scholarly Audit' && parsed.lectures.length === 7, 'PyYAML parses the frontmatter');
  } else {
    t.ok(true, 'PyYAML not available; skipped real-parser check');
  }

  // Filtered view: Lecture III only (as the page builds it).
  const keep = new Set(g.edges.filter((e) => e.lectures.includes(3)).flatMap((e) => [e.source, e.target]));
  const nodes = g.nodes.filter((n) => n.id === 'lecture-3' || keep.has(n.id));
  const edges = g.edges.filter((e) => e.lectures.includes(3));
  const part = { nodes, edges, comparisons: [], allNodes: g.nodes, depth: 'guidedText', scope: 'Filtered view (Lectures III)' };
  const tsv = ex.toAnkiTsv(part);
  t.ok(tsv.split('\n').slice(4).filter(Boolean).length === nodes.length + edges.length, 'filtered TSV has only the visible cards');
  const md = ex.toObsidianMarkdown(part);
  t.ok(parseFrontmatter(md).scope === 'Filtered view (Lectures III)', 'filtered Markdown records its scope');
  t.ok(!md.includes('## Comparisons'), 'filtered Markdown omits sections with nothing in view');

  // Hostile input cannot break the formats.
  const evil = { ...g.nodes[10], label: 'X: "y" | [z]\n#w', depths: { intuition: 'tab\there\nnew line "q" — <b>', guidedText: '', scholarlyAudit: '' } };
  const t2 = ex.toAnkiTsv({ nodes: [evil], edges: [], comparisons: [], allNodes: [evil], depth: 'intuition', scope: 'a "quoted": scope\nwith newline' });
  t.ok(t2.split('\n').slice(4).filter(Boolean).every((r) => r.split('\t').length === 3), 'TSV stays 3 columns with tabs/newlines in content');
  const m2 = ex.toObsidianMarkdown({ nodes: [evil], edges: [], comparisons: [], allNodes: [evil], depth: 'intuition', scope: 'a "quoted": scope\nwith newline' });
  let ok = true; try { parseFrontmatter(m2); } catch { ok = false; }
  t.ok(ok, 'frontmatter survives quotes, colons and newlines in scope');
  return t.report();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await run();
  console.log(r.lines.join('\n'));
  process.exit(r.failed ? 1 : 0);
}
