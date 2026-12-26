/**
 * Runs every suite and writes tests/TEST-OUTPUT.txt.
 *   node tests/run-all.mjs            (expects a fresh build in artifacts/reader/dist/public)
 *   node tests/run-all.mjs --build    (typechecks and builds first)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { READER, ROOT } from './lib.mjs';
import { run as graph } from './validate-graph.mjs';
import { run as guides } from './validate-guides.mjs';
import { run as exportsSuite } from './test-exports.mjs';
import { run as audit } from './test-audit-fixes.mjs';
import { run as browser } from './test-browser.mjs';

const out = [];
const log = (s = '') => { out.push(s); console.log(s); };
const started = new Date();
log('Iqbal Reconstruction reader — test run');
log(`Started ${started.toISOString()} · Node ${process.version} · ${process.platform}`);
const git = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
if (git.status === 0) log(`Base commit ${git.stdout.trim()} (plus working-tree changes)`);
log('');

let failed = 0;
if (process.argv.includes('--build')) {
  for (const [label, args] of [['typecheck', ['run', 'typecheck']], ['build', ['run', 'build']]]) {
    const r = spawnSync('pnpm', args, { cwd: READER, encoding: 'utf8', env: { ...process.env, PORT: process.env.PORT ?? '5173' } });
    const tail = `${r.stdout}${r.stderr}`.trim().split('\n').filter((l) => /error|built in|✓/i.test(l) && !/sourcemap/.test(l)).slice(-3);
    log(`== ${label}: ${r.status === 0 ? 'ok' : 'FAILED'}`);
    for (const l of tail) log(`  ${l.trim()}`);
    if (r.status !== 0) failed++;
  }
  log('');
}

for (const s of [graph, guides, exportsSuite, audit, browser]) {
  const r = await s();
  for (const l of r.lines) log(l);
  failed += r.failed;
}
log('');
log(failed ? `RESULT: ${failed} failure(s)` : 'RESULT: all checks passed');
log(`Finished in ${((Date.now() - started) / 1000).toFixed(1)} s`);
fs.writeFileSync(path.join(ROOT, 'tests/TEST-OUTPUT.txt'), out.join('\n') + '\n');
process.exit(failed ? 1 : 0);
