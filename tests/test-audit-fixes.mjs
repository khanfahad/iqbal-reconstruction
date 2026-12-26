/**
 * Regression checks for the Phase 0 fixes recorded in docs/AUDIT-FIXES.md.
 * Static checks on source and on the production build in artifacts/reader/dist/public.
 */
import fs from 'node:fs';
import path from 'node:path';
import { READER, ROOT, readJson, suite } from './lib.mjs';

const read = (p) => fs.readFileSync(path.join(READER, p), 'utf8');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}

export function run() {
  const t = suite('Phase 0 audit fixes');
  const html = read('index.html');
  t.ok(!/fonts\.googleapis|fonts\.gstatic/.test(html), 'F1 index.html has no Google Fonts CDN link');
  t.ok(/@fontsource\/inter/.test(read('src/main.tsx')) && /@fontsource\/lora/.test(read('src/main.tsx')), 'F1 Inter and Lora are self-hosted via @fontsource');
  const pkg = readJson(path.join(READER, 'package.json'));
  t.ok(pkg.devDependencies['@fontsource/inter'] && pkg.devDependencies['@fontsource/lora'], 'F1 @fontsource packages declared');

  const nf = read('src/pages/not-found.tsx');
  t.ok(!/Did you forget to add the page/.test(nf), 'F2 404 page has no developer placeholder text');
  t.ok(!/bg-gray-50|text-gray-900/.test(nf) && /bg-background/.test(nf), 'F2 404 page uses theme colours (dark mode works)');
  t.ok(/href="\/"/.test(nf) && /usePageTitle/.test(nf), 'F2 404 page links home and sets a title');

  const lr = read('src/pages/LectureReader.tsx');
  const place = read('src/lib/place.ts');
  t.ok(/\? 'Lecture not found'/.test(lr) && /usePageTitle\(`\$\{pageName\} — /.test(lr), 'F3 "Lecture not found" sets a page title');
  t.ok(!/fraction: viewport\.scrollTop \/ viewport\.scrollHeight/.test(lr), 'F4 saved position uses the same fraction as the progress bar');
  t.ok(/fraction: shareRead\(viewport\)/.test(lr) && /scrollTop = place\.value \* \(viewport\.scrollHeight - viewport\.clientHeight\)/.test(place), 'F4 restoring by fraction uses the scrollable height');

  t.ok(/og:image" content="https:\/\//.test(html) && /twitter:image" content="https:\/\//.test(html), 'F5 og:image and twitter:image are absolute URLs');
  const headers = read('public/_headers');
  t.ok(/\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/.test(headers), 'F6 _headers caches fingerprinted assets for a year');
  t.ok(/endsWith\("\/"\)/.test(read('src/App.tsx')), 'F7 trailing-slash URLs redirect to the canonical route');
  t.ok(/query\.get\('p'\)/.test(lr) && /place\.flash/.test(place) && /el\.animate\(/.test(place), 'F8 ?p= paragraph deep links scroll and highlight');

  const wr = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8');
  t.ok(/"directory":\s*"\.\/artifacts\/reader\/dist\/public"|artifacts\/reader\/dist\/public/.test(wr), 'Workers assets directory matches the Vite outDir');
  t.ok(/single-page-application/.test(wr), 'Workers serves index.html for client routes');

  const dist = path.join(READER, 'dist/public');
  if (fs.existsSync(dist)) {
    const files = walk(dist);
    const text = files.filter((f) => /\.(html|js|css)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    t.ok(!/https?:\/\/(fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare)/.test(text), 'build: no CDN URLs in HTML, JS or CSS');
    t.ok(files.some((f) => /inter-latin-400-normal.*\.woff2$/.test(f)) && files.some((f) => /lora-latin-400-normal.*\.woff2$/.test(f)), 'build: font files are bundled');
    t.ok(fs.existsSync(path.join(dist, '_headers')), 'build: _headers copied to the assets directory');
    t.ok(files.some((f) => /ConceptGraph-.*\.js$/.test(f)), 'build: Concept Graph is a separate lazy chunk');
  } else {
    t.ok(false, 'build output exists', 'run pnpm --filter @workspace/reader build first');
  }
  return t.report();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = run();
  console.log(r.lines.join('\n'));
  process.exit(r.failed ? 1 : 0);
}
