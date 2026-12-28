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
  const notes = fs.readdirSync(path.join(DATA, 'guides')).sort().flatMap((f) => readJson(path.join(DATA, 'guides', f)).parts.flatMap((p) => p.deeper ?? []));
  const executablePath = process.env.CHROMIUM_PATH || (fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
  const browser = await pw.chromium.launch({ executablePath, args: launchArgs() });
  const server = await serve(dist);
  const base = `http://127.0.0.1:${server.address().port}`;
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'iqbal-dl-'));

  /** Gives a check a browser window of its own, and closes it with a look at what went wrong in it. */
  const withPage = async (name, vp, scheme, check) => {
    const tag = `[${vp.name}/${scheme}]`;
    const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme, acceptDownloads: true });
    const page = await ctx.newPage();
    const errors = [];
    const external = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
    // A request that is cut off because the test moves on to the next page has not failed.
    page.on('requestfailed', (r) => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push('requestfailed ' + r.url()); });
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    const gone = (sel) => page.waitForSelector(sel, { state: 'detached', timeout: 3000 }).then(() => true, () => false);
    const go = async (p) => {
      await page.goto(base + p, { waitUntil: 'load' });
      await page.waitForFunction(() => document.querySelector('h1') && !/Loading/.test(document.querySelector('[role=status]')?.textContent ?? ''));
      await page.waitForTimeout(100);
    };

    try {
      await check({ page, tag, go, gone, noOverflow, vp, scheme });
      t.ok(errors.length === 0, `${tag} ${name}: no console errors, page errors or failed requests`, errors.slice(0, 3).join(' | '));
      t.ok(external.length === 0, `${tag} ${name}: works offline, no requests outside the site`, external.slice(0, 3).join(' | '));
    } catch (e) {
      t.ok(false, `${tag} ${name}: ran to the end`, e.message.split('\n').slice(0, 3).join(' '));
    } finally {
      await ctx.close();
    }
  };

  const checkReader = async ({ page, tag, go, gone, noOverflow, scheme }) => {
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

    // --- the four layers ---
    const layers = () => page.$$eval('[data-testid=layer-switch] input', (inputs) => inputs.map((i) => i.value + (i.checked ? '*' : '')).join());
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await go(`/lecture/${n}`);
      t.ok((await layers()) === 'brief*,text,explained,deeper', `${tag} Lecture ${n} has four layers and a new reader starts in brief`, await layers());
    }
    await go('/lecture/0');
    t.ok((await layers()) === 'text,explained*', `${tag} the Preface has its text and the explanations`, await layers());
    await go('/lecture/1');
    const explained = page.locator('[data-testid=passage-explanation]');
    await page.locator('[data-testid=layer-text]').click();
    t.ok((await explained.count()) === 0 && (await page.locator('[data-testid=deeper-note]').count()) === 0, `${tag} Iqbal's text stands alone`);
    await page.locator('[data-term]').first().click();
    t.ok(await page.locator('[data-testid=word-card]').isVisible(), `${tag} tapping a word opens its definition`);
    await page.keyboard.press('Escape');
    t.ok(await gone('[data-testid=word-card]'), `${tag} Escape closes the definition`);
    await page.locator('[data-testid=layer-explained]').click();
    t.ok((await explained.count()) > 10, `${tag} Explained adds the explanations`);
    await page.locator('[data-paragraph] button[aria-label^="Note "]').first().click();
    await page.waitForTimeout(400);
    t.ok(await page.locator('[data-testid=explain-panel]').isVisible(), `${tag} a footnote opens in its panel`);
    await page.keyboard.press('Escape');
    await gone('[data-testid=explain-panel]');

    // --- between a lecture and the map ---
    await page.locator('[data-testid=layer-deeper]').click();
    const links = page.locator('[data-note=limits-of-thought] [data-testid=note-map-links] a');
    t.ok((await links.count()) >= 3, `${tag} a deeper note leads to the map`);
    await links.first().click();
    await page.waitForSelector('[data-testid=graph-drawer]');
    t.ok(/\/graph\?node=ghazali&from=1:limits-of-thought$/.test(page.url()), `${tag} the note's first link opens Ghazali on the map`, page.url());
    await page.locator('[data-testid=note-links] a[href*="note=limits-of-thought"]').click();
    await page.waitForSelector('[data-note=limits-of-thought]');
    t.ok(/note=limits-of-thought&map=/.test(page.url()), `${tag} Ghazali's entry leads to the note`, page.url());
    await page.getByRole('button', { name: 'Back to the map' }).click();
    await page.waitForSelector('[data-testid=graph-drawer]');
    t.ok(/node=ghazali&from=1:limits-of-thought$/.test(page.url()), `${tag} and the note back to the entry`, page.url());
    await page.getByRole('link', { name: 'Back to Lecture I' }).click();
    await page.waitForSelector('[data-note=limits-of-thought]');
    t.ok(/\/lecture\/1\?note=limits-of-thought$/.test(page.url()), `${tag} the map leads back to the lecture it was opened from`, page.url());
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await go(`/lecture/${n}`);
      await page.locator('[data-testid=nav-concept-graph]').click();
      await page.waitForSelector('[data-testid=graph-canvas]');
      await page.waitForTimeout(150);
      const map = await page.evaluate(() => {
        const box = document.querySelector('[data-testid=graph-canvas]').getBoundingClientRect();
        const names = [...document.querySelectorAll('[data-node] text:last-of-type')].map((el) => el.getBoundingClientRect());
        const clash = names.some((a, i) => names.slice(i + 1).some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
        return {
          ids: [...document.querySelectorAll('[data-node]')].map((el) => el.dataset.node),
          inside: names.every((r) => r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom),
          size: 16 * document.querySelector('[data-testid=graph-drawing]').getCTM().a,
          clash,
        };
      });
      t.ok(map.ids.includes(`lecture-${n}`) && map.ids.length < g.nodes.length, `${tag} Lecture ${n} opens on the map by itself`);
      t.ok(map.inside && map.size >= 10.99 && !map.clash, `${tag} all of Lecture ${n} is in view on the map, with names that can be read`, JSON.stringify(map));
    }

    // Saved position uses the same fraction as the progress bar.
    await go('/lecture/1');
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
      return { inView: r.top >= vr.top - 2 && r.top < vr.bottom, glow: el.getAnimations().length > 0 };
    });
    t.ok(deep.inView && deep.glow, `${tag} ?p=71 scrolls to and highlights ¶71`, JSON.stringify(deep));

    // The browser may end a line on either side of a button; what touches one has to stay with it.
    const torn = await page.evaluate(() => {
      const middle = (node, i) => {
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getClientRects()[0];
        return (r.top + r.bottom) / 2;
      };
      return [...document.querySelectorAll('[data-paragraph]')].flatMap((p) => {
        const far = parseFloat(getComputedStyle(p).lineHeight) * 0.6;
        const texts = [];
        for (const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); walk.nextNode(); ) texts.push(walk.currentNode);
        return texts.slice(1).flatMap((next, i) => {
          const before = texts[i];
          const touch = /[^\s–—-]$/.test(before.data) && /^\S/.test(next.data);
          return touch && Math.abs(middle(before, before.length - 1) - middle(next, 0)) > far ? [`${before.data.slice(-12)}|${next.data.slice(0, 12)}`] : [];
        });
      });
    });
    t.ok(torn.length === 0, `${tag} no comma or note number is torn from its word at the end of a line`, torn.slice(0, 4).join(' · '));
    const set = await page.evaluate(() => [54, 75].map((i) => {
      const p = document.querySelector(`[data-paragraph="${i}"]`);
      return `${getComputedStyle(p).fontStyle} ${p.textContent.split('\n').filter(Boolean).length}`;
    }));
    t.ok(set.join() === 'normal 5,italic 16', `${tag} prose keeps its paragraphs, and Rumi's sixteen lines stand as verse`, set.join());
  };

  // --- text size, colours and drawings ---
  const drawings = fs.readdirSync(path.join(dist, 'diagrams')).map((f) => ({ f, svg: fs.readFileSync(path.join(dist, 'diagrams', f), 'utf8') }));
  const drafts = drawings.filter(({ svg }) => /draft|publishing|to do\b|todo/i.test(svg)).map(({ f }) => f);
  t.ok(drawings.length === 9 && drafts.length === 0, 'none of the nine drawings carries a draft note', drafts.join());
  const smallestLabel = Math.min(...drawings.flatMap(({ svg }) => [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]))));

  /** How well a text stands out from what is behind it. Painted on a canvas, so that see-through colours come out as they are seen. */
  const contrast = (locator) => locator.evaluate((el) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const luminance = (colours) => {
      for (const colour of colours) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const behind = [];
    for (let e = el; e; e = e.parentElement) behind.unshift(getComputedStyle(e).backgroundColor);
    const [dark, light] = [luminance(behind), luminance([...behind, getComputedStyle(el).color])].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  });

  const checkLook = async ({ page, tag, go, gone, noOverflow, vp }) => {
    // A first visit by a link to a paragraph: the typeface arrives late, and here the browser does not hold the place by itself (Safari does not).
    await page.route(/\.woff2$/, async (route) => {
      await new Promise((done) => setTimeout(done, 400));
      await route.continue();
    });
    await page.goto(`${base}/lecture/6?p=30`);
    await page.addStyleTag({ content: '* { overflow-anchor: none !important }' });
    await page.waitForSelector('[data-paragraph="29"]');
    await page.waitForFunction(() => document.fonts.status === 'loaded');
    await page.waitForTimeout(200);
    const top = await page.evaluate(() => document.querySelector('[data-paragraph="29"]').getBoundingClientRect().top - document.querySelector('[data-radix-scroll-area-viewport]').getBoundingClientRect().top);
    t.ok(Math.abs(top - 48) <= 2, `${tag} a first visit by a link still opens at its paragraph once the typeface is there`, String(top));
    await page.unroute(/\.woff2$/);

    // A new reader gets the second of the five text sizes. A size that was chosen is kept, the smallest included.
    const textSize = () => page.$eval('[data-paragraph]', (p) => getComputedStyle(p).fontSize);
    await go('/lecture/4');
    await page.locator('[data-testid=layer-text]').click();
    t.ok((await textSize()) === '18px', `${tag} a new reader gets the middle text size`, await textSize());
    await page.getByRole('button', { name: 'Decrease text size' }).click();
    t.ok((await textSize()) === '16px' && (await page.getByRole('button', { name: 'Decrease text size' }).isDisabled()), `${tag} and can make it smaller`, await textSize());
    await go('/lecture/4');
    t.ok((await textSize()) === '16px', `${tag} the smallest size is kept once it was chosen`, await textSize());
    await page.evaluate(() => localStorage.setItem('iqbal-font-level', '3'));
    await go('/lecture/4');
    t.ok((await textSize()) === '22.4px', `${tag} and so is a large one`, await textSize());

    // The small coloured labels, on the lecture page and on the contents page.
    const label = page.locator('main header p').first();
    t.ok(/^Lecture\sIV$/.test(await label.textContent()) && (await contrast(label)) >= 4.5, `${tag} the label above the title is dark enough`, (await contrast(label)).toFixed(2));
    await go('/');
    const numerals = page.locator('a[href^="/lecture/"] h4').locator('xpath=preceding-sibling::span');
    const pale = [];
    for (const numeral of await numerals.all()) if ((await contrast(numeral)) < 4.5) pale.push(await numeral.textContent());
    t.ok((await numerals.count()) === 8 && pale.length === 0, `${tag} and so are those on the contents page`, pale.join());

    // A range of years stays on one line: a word joiner stands after its dash.
    await go('/lecture/4');
    await page.locator('[data-testid=layer-deeper]').click();
    const noted = (await page.locator('[data-testid=deeper-note]').allTextContents()).join(' ');
    t.ok(/\d–\u2060\d/.test(noted) && !/\d–\d/.test(noted), `${tag} no year range can break at the end of a line`);

    // The drawings: too small for a phone in the page, readable once enlarged.
    const open = page.getByRole('dialog');
    const enlarged = () => open.evaluate((dialog) => {
      const frame = dialog.querySelector('[tabindex="0"]');
      const image = frame.querySelector('img');
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      return {
        scale: image.getBoundingClientRect().width / 1200,
        drawn: image.complete && image.naturalWidth > 0 && image.alt.length > 20,
        onScreen: left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight,
        hidden: frame.scrollWidth - frame.clientWidth,
        focused: document.activeElement === frame,
      };
    });
    const place = () => page.evaluate(() => [window.scrollY, document.querySelector('[data-radix-scroll-area-viewport]')?.scrollTop].join());
    for (const [p, count] of [['/', 1], ['/lecture/2', 2]]) {
      await go(p);
      const buttons = page.getByRole('button', { name: 'Enlarge' });
      t.ok((await buttons.count()) === count && (await page.locator('figure img').count()) === count, `${tag} ${p} can enlarge each of its drawings`);
      for (let i = 0; i < count; i++) {
        const drawing = page.locator('figure img').nth(i);
        await drawing.scrollIntoViewIfNeeded();
        const before = await place();
        // By a tap on the drawing itself, and by keyboard.
        for (const how of ['tap', 'key']) {
          if (how === 'tap') {
            const box = await drawing.boundingBox();
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          } else {
            await page.keyboard.press('Enter');
          }
          await open.waitFor();
          await open.evaluate((dialog) => Promise.all(dialog.getAnimations().map((a) => a.finished)));
          await page.waitForFunction(() => document.querySelector('[role=dialog] img')?.complete);
          const big = await enlarged();
          t.ok(big.drawn && big.onScreen && big.focused && big.scale * smallestLabel >= 12 && (await noOverflow()), `${tag} ${p} drawing ${i + 1} opens large (${how}), with labels that can be read`, JSON.stringify(big));
          if (how === 'key' && vp.width < 640) {
            t.ok(big.hidden > 0 && (await open.getByText('sideways').isVisible()), `${tag} ${p} drawing ${i + 1} says that there is more at the side`);
            await page.keyboard.press('ArrowRight');
            const moved = await page.waitForFunction(() => document.querySelector('[role=dialog] [tabindex="0"]').scrollLeft > 0, null, { timeout: 2000 }).then(() => true, () => false);
            t.ok(moved, `${tag} ${p} drawing ${i + 1} is moved by the arrow keys`);
          }
          await page.keyboard.press('Escape');
          t.ok((await gone('[role=dialog]')) && (await buttons.nth(i).evaluate((b) => b === document.activeElement)) && (await place()) === before, `${tag} ${p} Escape closes drawing ${i + 1} and leaves the reader where they were (${how})`, `${before} ${await place()}`);
        }
      }
    }
  };

  const checkMap = async ({ page, tag, go, gone, noOverflow, vp, scheme }) => {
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
    t.ok((await drawer.locator('[data-depth]').allTextContents()).join() === 'In brief,Explained,Deeper', `${tag} the three depths are named like the reading layers`);
    for (const d of ['intuition', 'guidedText', 'scholarlyAudit']) {
      await drawer.locator(`[data-depth=${d}]`).click();
      await page.waitForTimeout(150);
      t.ok((await drawer.locator('[data-testid=drawer-depth-text]').textContent()) === node.depths[d], `${tag} depth dial shows ${d} text for a node`);
    }
    await page.waitForTimeout(600);
    t.ok((await drawer.locator('[data-testid=evidence-list] blockquote').count()) === node.evidence.length, `${tag} Deeper shows the cited paragraphs`);
    t.ok((await drawer.locator('[data-testid=reader-notes]').count()) === 1, `${tag} Deeper shows linked explanations.json notes`);
    const ev = node.evidence[0];
    const quoted = (await drawer.locator('[data-testid=evidence-list] blockquote p').first().textContent()).replace(/\s+/g, ' ').trim();
    const source = readJson(path.join(DATA, `lectures/${ev.lecture}.json`)).paragraphs[ev.paragraph].replace(/\[\^\d+\]/g, '').replace(/\s+/g, ' ').trim();
    t.ok(quoted === source, `${tag} evidence quotes the lecture text verbatim`);
    t.ok(/[?&]node=c-time/.test(page.url()), `${tag} selected node is in the URL`);
    await page.keyboard.press('Escape');
    const closed = await gone('[data-testid=graph-drawer]');
    t.ok(closed && !/node=/.test(page.url()), `${tag} Escape closes the drawer`);
    t.ok(await page.evaluate(() => document.activeElement?.getAttribute('data-node') === 'c-time'), `${tag} and leaves a keyboard reader where they were on the map`);

    // Depth persists; deep link to a node; edge selection
    await go('/graph?node=kant');
    await page.waitForSelector('[data-testid=graph-drawer]');
    t.ok((await page.locator('#graph-drawer-title').textContent()) === 'Immanuel Kant', `${tag} ?node=kant opens Kant`);
    t.ok((await page.locator('[data-testid=graph-drawer] [data-depth=scholarlyAudit]').getAttribute('aria-checked')) === 'true', `${tag} chosen depth persists across visits`);
    const edge = g.edges.find((e) => e.target === 'kant' || e.source === 'kant');
    await page.locator('[data-testid=graph-drawer] ul button').first().click();
    await page.waitForTimeout(300);
    t.ok(new URL(page.url()).searchParams.get('link') === edge.id, `${tag} selected link is in the URL`);
    t.ok(/Stated by Iqbal|Interpretive/.test(await page.locator('[data-testid=graph-drawer]').textContent()), `${tag} link detail shows certainty`);
    t.ok((await page.locator('[data-testid=drawer-depth-text]').textContent()) === edge.depths.scholarlyAudit, `${tag} link detail shows its depth text`);
    await page.waitForTimeout(500);
    await page.locator('[data-testid=evidence-list] a').first().click();
    await page.waitForURL(/\/lecture\/\d\?p=\d+/);
    await page.waitForTimeout(400);
    const [, L, P] = page.url().match(/lecture\/(\d)\?p=(\d+)/);
    t.ok(Number(L) === edge.evidence[0].lecture && Number(P) === edge.evidence[0].paragraph + 1, `${tag} "Read in context" links to the cited paragraph`);
    t.ok(await page.evaluate((p) => document.querySelector(`[data-paragraph="${p}"]`)?.getAnimations().length > 0, Number(P) - 1), `${tag} cited paragraph is highlighted in the reader`);

    await page.getByRole('button', { name: 'Back to the map' }).click();
    await page.waitForSelector('[data-testid=graph-drawer]');
    t.ok(new URL(page.url()).searchParams.get('link') === edge.id, `${tag} the passage leads back to the same link on the map`);
    await go('/graph?lecture=1&node=hegel&stance=nonsense');
    t.ok((await page.locator('#graph-drawer-title').textContent()) === 'G. W. F. Hegel' && (await page.locator('[data-node=lecture-1]').count()) === 1, `${tag} an entry outside the filters still opens`);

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
    t.ok(anki.name === 'iqbal-concept-graph-deeper.tsv' && rows.length === g.nodes.length + g.edges.length + g.comparisons.length, `${tag} Anki export (full graph) downloads with all cards`, `${anki.name} ${rows.length}`);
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
    t.ok(/tab=compare&a=hegel&b=rumi/.test(page.url()), `${tag} the chosen pair is in the URL`);
    await go('/graph?tab=compare&a=ghazali&b=kant');
    const onBoth = notes.filter((n) => n.map.includes('ghazali') && n.map.includes('kant')).map((n) => n.title);
    await page.waitForSelector('[data-testid=compare-summary] [data-testid=note-links] a', { timeout: 5000 }).catch(() => {}); // the guides load after the map
    const shown = await page.$$eval('[data-testid=compare-summary] [data-testid=note-links] a', (links) => links.map((a) => a.textContent));
    t.ok(onBoth.length > 0 && shown.length === onBoth.length && onBoth.every((title, i) => shown[i].includes(title)), `${tag} a comparison leads to every note on both thinkers`, shown.join(' | '));
  };

  /** While the site is being published, some servers send the start page in place of a new file. The reader has to get over it. */
  const checkPublishing = async () => {
    /** A visitor with a server of their own. `wrong`: file -> how many more times the start page comes instead. */
    const visit = async (check) => {
      const wrong = new Map();
      const publishing = await serve(dist, 0, (file) => {
        const left = wrong.get(file) ?? 0;
        if (left) wrong.set(file, left - 1);
        return left > 0;
      });
      const site = `http://127.0.0.1:${publishing.address().port}`;
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const seen = { loads: 0, files: [] };
      page.on('request', (r) => {
        if (r.isNavigationRequest()) seen.loads++;
        else if (/\/assets\/.+\.(js|css)$/.test(r.url())) seen.files.push(new URL(r.url()).pathname);
      });
      /** The lecture is there, with its style sheet. */
      const opens = () => page.waitForFunction(() => document.querySelector('[data-testid=layer-switch]') &&
        [...document.styleSheets].some((sheet) => /\/assets\//.test(sheet.href) && sheet.cssRules.length > 0), null, { timeout: 15000 }).then(() => true, () => false);
      const says = () => page.waitForSelector('#load-trouble button', { timeout: 20000 }).then(() => page.locator('#load-trouble').textContent(), () => 'nothing');
      try {
        return await check({ site, wrong, ctx, page, seen, opens, says });
      } finally {
        await ctx.close();
        publishing.close();
      }
    };
    try {
      const files = await visit(async ({ site, page, seen, opens }) => {
        await page.goto(`${site}/lecture/2`);
        await opens();
        return [...new Set(seen.files)];
      });
      t.ok(files.length >= 7 && files.some((f) => f.endsWith('.css')), 'publishing: a lecture is made of several files', files.join(' '));
      await Promise.all(files.map((file) => visit(async ({ site, wrong, page, seen, opens }) => {
        const name = file.split('/').pop().replace(/-[\w-]{8}\./, '.');
        wrong.set(file, 1);
        await page.goto(`${site}/lecture/2`);
        t.ok((await opens()) && wrong.get(file) === 0 && seen.loads <= 2, `publishing: the lecture opens although ${name} came wrong at first`, `${seen.loads} loads`);
        seen.loads = 0;
        await page.goto(`${site}/lecture/2`);
        t.ok((await opens()) && seen.loads === 1, `publishing: the browser has not kept the wrong ${name}`, `${seen.loads} loads`);
      })));
      await visit(async ({ site, wrong, page, seen, opens, says }) => {
        const file = files.find((f) => f.includes('/LectureReader-'));
        wrong.set(file, Infinity);
        await page.goto(`${site}/lecture/2`);
        const text = await says();
        const loads = seen.loads;
        await page.waitForTimeout(2000);
        t.ok(/could not be loaded/.test(text) && loads <= 5 && seen.loads === loads, 'publishing: a file that never comes ends in a message, not in endless loading', `${text} (${loads}, then ${seen.loads} loads)`);
        wrong.delete(file);
        await page.locator('#load-trouble button').click();
        t.ok(await opens(), 'publishing: “Try again” opens the lecture once the file is there');
      });
      await visit(async ({ site, page, seen }) => {
        await page.route('**/*.css', (route) => route.abort());
        await page.goto(`${site}/lecture/2`);
        await page.waitForSelector('[data-testid=layer-switch]');
        await page.waitForTimeout(2000);
        t.ok(seen.loads === 1 && (await page.locator('#load-trouble').count()) === 0, 'a reader who blocks the style sheet is left in peace', `${seen.loads} loads`);
      });
      await visit(async ({ site, ctx, page, opens, says }) => {
        await page.goto(site);
        await page.waitForSelector('a[href^="/lecture/2"]');
        await ctx.setOffline(true);
        await page.locator('a[href^="/lecture/2"]').first().click();
        const text = await says();
        await ctx.setOffline(false);
        await page.locator('#load-trouble button').click();
        t.ok(/check your connection/.test(text) && (await opens()) && /\/lecture\/2/.test(page.url()), 'offline: the reader says that the page could not be loaded, and “Try again” opens it later', text);
      });
    } catch (e) {
      t.ok(false, 'publishing: ran to the end', e.message.split('\n').slice(0, 3).join(' '));
    }
  };

  try {
    // The reader, its look and the map, each at two sizes, in light and in dark mode. They mostly wait, so they all run at once.
    const sizes = [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 375, height: 740 }];
    await Promise.all([
      checkPublishing(),
      ...sizes.flatMap((vp) =>
        ['light', 'dark'].flatMap((scheme) => [withPage('reader', vp, scheme, checkReader), withPage('look', vp, scheme, checkLook), withPage('map', vp, scheme, checkMap)]),
      ),
    ]);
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
