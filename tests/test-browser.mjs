/**
 * End-to-end checks of the production build (artifacts/reader/dist/public),
 * served the way Cloudflare Workers serves it (SPA fallback), in headless
 * Chromium at desktop and mobile sizes, in light and dark mode.
 *
 * Needs playwright-core and a Chromium binary. It looks for them in this order:
 *   PLAYWRIGHT_CORE (path to the package) or a local "playwright"/"playwright-core";
 *   CHROMIUM_PATH, or Playwright's own downloaded browser.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { DATA, READER, readJson, suite } from './lib.mjs';
import { serve } from './serve.mjs';

function loadPlaywright() {
  const tries = [process.env.PLAYWRIGHT_CORE, 'playwright', 'playwright-core', '/tmp/pw/node_modules/playwright-core'].filter(Boolean);
  const req = createRequire(import.meta.url);
  for (const t of tries) {
    try { return req(t); } catch { /* next */ }
  }
  return null;
}

function launchArgs() {
  try {
    const req = createRequire('/tmp/pw/');
    return req('@sparticuz/chromium').args.filter((a) => !/single-process|no-zygote/.test(a));
  } catch { return []; }
}

export async function run() {
  const t = suite('Browser (local production build)');
  const pw = loadPlaywright();
  const dist = path.join(READER, 'dist/public');
  if (!pw || !fs.existsSync(dist)) {
    t.ok(false, 'browser test prerequisites', !pw ? 'playwright-core not found' : 'build output missing');
    return t.report();
  }
  const g = readJson(path.join(DATA, 'iqbal-graph-data.json'));
  const executablePath = process.env.CHROMIUM_PATH || (fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
  const browser = await pw.chromium.launch({ executablePath, args: launchArgs() });
  const server = await serve(dist);
  const base = `http://127.0.0.1:${server.address().port}`;
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'iqbal-dl-'));

  try {
    for (const vp of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 375, height: 740 }]) {
      for (const scheme of ['light', 'dark']) {
        const tag = `[${vp.name}/${scheme}]`;
        const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme, acceptDownloads: true });
        const page = await ctx.newPage();
        const errors = [];
        const external = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
        page.on('requestfailed', (r) => errors.push('requestfailed ' + r.url()));
        const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        const go = async (p) => { await page.goto(base + p, { waitUntil: 'networkidle' }); await page.waitForTimeout(150); };

        // --- existing reader ---
        for (const p of ['/', '/lecture/0', '/lecture/1', '/lecture/2', '/lecture/3', '/lecture/4', '/lecture/5', '/lecture/6', '/lecture/7']) {
          await go(p);
          const ok = await page.evaluate(() => !!document.querySelector('h1') && document.title.length > 10);
          t.ok(ok, `${tag} ${p} renders with a heading and title`);
          t.ok(await noOverflow(), `${tag} ${p} has no horizontal overflow`);
        }
        t.ok(await page.evaluate(() => document.documentElement.classList.contains('dark')) === (scheme === 'dark'), `${tag} theme follows system colour scheme`);
        await go('/lecture/99');
        t.ok(/not found/i.test(await page.title()) && (await page.locator('text=Return to Library').count()) === 1, `${tag} unknown lecture shows a titled not-found page`);
        await go('/nope');
        t.ok(/not found/i.test(await page.title()) && (await page.locator('a[href="/"]').count()) >= 1, `${tag} unknown route shows themed 404 with a link home`);
        await go('/lecture/3/');
        t.ok(new URL(page.url()).pathname === '/lecture/3' && (await page.locator('h1').count()) === 1, `${tag} trailing slash redirects to /lecture/3`);

        await go('/lecture/1');
        await page.locator('button[aria-haspopup=dialog]:not([aria-label])').first().click();
        await page.waitForTimeout(400);
        t.ok(await page.locator('[data-testid=explain-panel]').isVisible(), `${tag} term note panel opens in the reader`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const before = await page.locator('[data-testid=passage-explanation]').count();
        await page.click('[data-testid=toggle-explanations]');
        const after = await page.locator('[data-testid=passage-explanation]').count();
        t.ok(before !== after, `${tag} explanations toggle works`);
        await page.click('[data-testid=toggle-explanations]');
        t.ok((await page.locator('[data-testid=nav-concept-graph]').count()) === 1, `${tag} reader header links to the Concept Graph`);

        // Saved position uses the same fraction as the progress bar.
        await page.evaluate(() => { const v = document.querySelector('[data-radix-scroll-area-viewport]'); v.scrollTop = (v.scrollHeight - v.clientHeight) / 2; });
        await page.waitForTimeout(900);
        const pos = await page.evaluate(() => {
          const v = document.querySelector('[data-radix-scroll-area-viewport]');
          const saved = Object.keys(localStorage).map((k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }).find((x) => x && typeof x.fraction === 'number');
          return { saved: saved?.fraction, bar: Number(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow')) / 100, expected: v.scrollTop / (v.scrollHeight - v.clientHeight) };
        });
        t.ok(pos.saved !== undefined && Math.abs(pos.saved - pos.expected) < 0.02 && Math.abs(pos.bar - pos.expected) < 0.02, `${tag} saved reading fraction matches the progress bar`, JSON.stringify(pos));

        // ?p= deep link
        await go('/lecture/4?p=71');
        await page.waitForTimeout(300);
        const deep = await page.evaluate(() => {
          const el = document.querySelector('[data-paragraph="70"]');
          const v = document.querySelector('[data-radix-scroll-area-viewport]');
          const r = el.getBoundingClientRect(), vr = v.getBoundingClientRect();
          return { inView: r.top >= vr.top - 2 && r.top < vr.bottom, glow: el.classList.contains('deep-link-target') };
        });
        t.ok(deep.inView && deep.glow, `${tag} ?p=71 scrolls to and highlights ¶71`, JSON.stringify(deep));

        // --- Concept Graph ---
        await go('/');
        await page.click('[data-testid=home-concept-graph]');
        await page.waitForSelector('[data-testid=graph-canvas]');
        t.ok(new URL(page.url()).pathname === '/graph', `${tag} Home links to /graph`);
        await page.waitForTimeout(200);
        t.ok((await page.locator('[data-node]').count()) === g.nodes.length, `${tag} graph renders all ${g.nodes.length} nodes`);
        t.ok((await page.locator('[data-edge]').count()) === g.edges.length, `${tag} graph renders all ${g.edges.length} links`);
        const dashes = await page.$$eval('[data-edge]', (es) => es.map((e) => [e.getAttribute('data-stance'), e.querySelector('line').getAttribute('stroke-dasharray')]));
        t.ok(dashes.every(([s, d]) => (s === 'synthesizes' ? d === null : !!d)), `${tag} stance line styles: solid / dashed / dotted`);
        t.ok(await noOverflow(), `${tag} /graph has no horizontal overflow`);

        const mobile = vp.width < 640;
        const openFilters = async () => { if (mobile && !(await page.locator('[data-testid=filter-lecture-1]').isVisible())) await page.click('[data-testid=filters-toggle]'); };
        const count = async () => [await page.locator('[data-node]').count(), await page.locator('[data-edge]').count()];
        await openFilters();
        await page.click('[data-testid=filter-lecture-3]');
        const l3 = await page.$$eval('[data-edge]', (es) => es.map((e) => e.getAttribute('data-edge')));
        t.ok(l3.length > 0 && l3.every((id) => g.edges.find((e) => e.id === id).lectures.includes(3)), `${tag} lecture filter keeps only Lecture III links`);
        await page.click('[data-testid=filter-reset]');
        await page.click('[data-testid=filter-tradition-islamic]');
        const isl = await page.$$eval('[data-node]', (ns) => ns.map((n) => n.getAttribute('data-node')));
        t.ok(isl.every((id) => g.nodes.find((n) => n.id === id).tradition !== 'western') && isl.some((id) => g.nodes.find((n) => n.id === id).tradition === 'islamic'), `${tag} tradition filter shows Islamic interlocutors and no Western ones`);
        await page.click('[data-testid=filter-reset]');
        await page.click('[data-testid=filter-stance-critiques]');
        const st = await page.$$eval('[data-edge]', (es) => es.map((e) => e.getAttribute('data-stance')));
        t.ok(st.length > 0 && st.every((s) => s === 'critiques'), `${tag} stance filter shows only critiques`);
        await page.click('[data-testid=filter-reset]');
        await page.fill('[data-testid=graph-search]', 'bergson');
        const hits = await page.$$eval('[data-node]', (ns) => ns.map((n) => n.getAttribute('data-node')));
        t.ok(hits.includes('bergson') && hits.length < g.nodes.length, `${tag} keyword search finds Bergson and narrows the view`);
        await page.fill('[data-testid=graph-search]', 'Ghazālī');
        t.ok((await page.$$eval('[data-node]', (ns) => ns.map((n) => n.getAttribute('data-node')))).includes('ghazali'), `${tag} search ignores diacritics`);
        await page.click('[data-testid=filter-reset]');
        t.ok((await count())[0] === g.nodes.length, `${tag} reset restores the full graph`);
        if (mobile) await page.click('[data-testid=filters-toggle]');

        // Node, depth dial and drawer
        const node = g.nodes.find((n) => n.id === 'c-time');
        await page.locator('[data-node="c-time"]').focus();
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid=graph-drawer]');
        await page.waitForTimeout(400);
        const drawer = page.locator('[data-testid=graph-drawer]');
        for (const d of ['intuition', 'guidedText', 'scholarlyAudit']) {
          await drawer.locator(`[data-depth=${d}]`).click();
          await page.waitForTimeout(150);
          t.ok((await drawer.locator('[data-testid=drawer-depth-text]').textContent()) === node.depths[d], `${tag} depth dial shows ${d} text for a node`);
        }
        await page.waitForTimeout(600);
        t.ok((await drawer.locator('[data-testid=evidence-list] blockquote').count()) === node.evidence.length, `${tag} Scholarly Audit shows the cited paragraphs`);
        t.ok((await drawer.locator('[data-testid=reader-notes]').count()) === 1, `${tag} Scholarly Audit shows linked explanations.json notes`);
        const ev = node.evidence[0];
        const quoted = (await drawer.locator('[data-testid=evidence-list] blockquote p').first().textContent()).replace(/\s+/g, ' ').trim();
        const source = readJson(path.join(DATA, `lectures/${ev.lecture}.json`)).paragraphs[ev.paragraph].replace(/\[\^\d+\]/g, '').replace(/\s+/g, ' ').trim();
        t.ok(quoted === source, `${tag} evidence quotes the lecture text verbatim`);
        t.ok(/[?&]node=c-time/.test(page.url()), `${tag} selected node is in the URL`);
        await page.keyboard.press('Escape');
        const closed = await page.waitForSelector('[data-testid=graph-drawer]', { state: 'detached', timeout: 3000 }).then(() => true, () => false);
        t.ok(closed && !/node=/.test(page.url()), `${tag} Escape closes the drawer`);

        // Depth persists; deep link to a node; edge selection
        await go('/graph?node=kant');
        await page.waitForSelector('[data-testid=graph-drawer]');
        t.ok((await page.locator('#graph-drawer-title').textContent()) === 'Immanuel Kant', `${tag} ?node=kant opens Kant`);
        t.ok((await page.locator('[data-testid=graph-drawer] [data-depth=scholarlyAudit]').getAttribute('aria-checked')) === 'true', `${tag} chosen depth persists across visits`);
        const edge = g.edges.find((e) => e.target === 'kant' || e.source === 'kant');
        await page.locator('[data-testid=graph-drawer] ul button').first().click();
        await page.waitForTimeout(300);
        t.ok(/Stated by Iqbal|Interpretive/.test(await page.locator('[data-testid=graph-drawer]').textContent()), `${tag} link detail shows certainty`);
        t.ok((await page.locator('[data-testid=drawer-depth-text]').textContent()) === edge.depths.scholarlyAudit, `${tag} link detail shows its depth text`);
        await page.waitForTimeout(500);
        await page.locator('[data-testid=evidence-list] a').first().click();
        await page.waitForURL(/\/lecture\/\d\?p=\d+/);
        await page.waitForTimeout(400);
        const [, L, P] = page.url().match(/lecture\/(\d)\?p=(\d+)/);
        t.ok(Number(L) === edge.evidence[0].lecture && Number(P) === edge.evidence[0].paragraph + 1, `${tag} "Read in context" links to the cited paragraph`);
        t.ok(await page.evaluate((p) => document.querySelector(`[data-paragraph="${p}"]`)?.classList.contains('deep-link-target'), Number(P) - 1), `${tag} cited paragraph is highlighted in the reader`);

        // Exports
        await go('/graph');
        const save = async (sel) => {
          const [d] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
          const f = path.join(dl, `${vp.name}-${scheme}-${d.suggestedFilename()}`);
          await d.saveAs(f);
          return { name: d.suggestedFilename(), text: fs.readFileSync(f, 'utf8') };
        };
        const anki = await save('[data-testid=export-anki]');
        const rows = anki.text.split('\n').filter((l) => l && !l.startsWith('#'));
        t.ok(anki.name === 'iqbal-concept-graph-scholarly-audit.tsv' && rows.length === g.nodes.length + g.edges.length + g.comparisons.length, `${tag} Anki export (full graph) downloads with all cards`, `${anki.name} ${rows.length}`);
        const obs = await save('[data-testid=export-obsidian]');
        t.ok(obs.name.endsWith('.md') && obs.text.startsWith('---\n') && obs.text.includes('> [!question]-') && obs.text.includes('[['), `${tag} Obsidian export downloads with frontmatter, callouts and wikilinks`);
        await openFilters();
        await page.click('[data-testid=filter-lecture-6]');
        if (mobile) await page.click('[data-testid=filters-toggle]');
        const filtered = await save('[data-testid=export-anki]');
        const fRows = filtered.text.split('\n').filter((l) => l && !l.startsWith('#'));
        const [vn, ve] = await count();
        t.ok(filtered.name.includes('-filtered') && fRows.length === vn + ve + 0 && fRows.every((r) => r.split('\t').length === 3), `${tag} Anki export of the filtered view matches what is shown`, `${fRows.length} vs ${vn}+${ve}`);
        await page.selectOption('[data-testid=export-scope]', 'full');
        const full = await save('[data-testid=export-obsidian]');
        t.ok(!full.name.includes('-filtered') && /scope: "Full graph"/.test(full.text), `${tag} scope switch exports the full graph`);

        // Compare
        await page.click('[data-testid=tab-compare]');
        await page.waitForSelector('[data-testid=compare-view]');
        const presets = page.locator('[data-testid=compare-view] [role=group] button');
        t.ok((await presets.count()) === 4, `${tag} Compare offers the four preset pairs`);
        for (let i = 0; i < 4; i++) {
          await presets.nth(i).click();
          await page.waitForTimeout(150);
          const c = g.comparisons[i];
          const txt = await page.locator('[data-testid=compare-summary]').textContent();
          t.ok((await page.locator('[data-testid=compare-card]').count()) === 2 && txt.includes(c.depths.scholarlyAudit) && txt.includes(c.aspects[0].label), `${tag} Compare ${c.id} shows both thinkers, summary and aspects`);
        }
        await page.selectOption('#cmp-a', 'hegel');
        await page.selectOption('#cmp-b', 'rumi');
        t.ok((await page.locator('[data-testid=compare-summary]').count()) === 0 && (await page.locator('[data-testid=compare-card]').count()) === 2, `${tag} custom pair shows cards without an invented summary`);
        t.ok(await noOverflow(), `${tag} Compare has no horizontal overflow`);

        t.ok(errors.length === 0, `${tag} no console errors, page errors or failed requests`, errors.slice(0, 3).join(' | '));
        t.ok(external.length === 0, `${tag} works offline: no requests outside the site`, external.slice(0, 3).join(' | '));
        await ctx.close();
      }
    }
  } catch (e) {
    t.ok(false, 'browser run completed', e.message.split('\n')[0]);
  } finally {
    await browser.close();
    server.close();
  }
  return t.report();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await run();
  console.log(r.lines.join('\n'));
  process.exit(r.failed ? 1 : 0);
}
