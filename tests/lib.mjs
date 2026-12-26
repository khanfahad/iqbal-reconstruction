import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const READER = path.join(ROOT, 'artifacts/reader');
export const DATA = path.join(READER, 'src/data');

export const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/** Diacritic- and quote-insensitive form used to compare quotations with the source text. */
export function fold(s) {
  return s
    .replace(/\[\^\d+\]/g, '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[‘’ʿʾ`´]/g, "'").replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

export function loadLectures() {
  const out = {};
  for (let n = 0; n <= 7; n++) out[n] = readJson(path.join(DATA, `lectures/${n}.json`));
  return out;
}

/** A tiny test harness: collects pass/fail lines so every suite reports in the same format. */
export function suite(name) {
  const results = [];
  return {
    ok(cond, label, detail = '') {
      results.push({ pass: !!cond, label, detail });
      return !!cond;
    },
    report() {
      const failed = results.filter((r) => !r.pass);
      const lines = [`== ${name}: ${results.length - failed.length}/${results.length} passed`];
      for (const r of failed) lines.push(`  FAIL ${r.label}${r.detail ? ' — ' + r.detail : ''}`);
      return { name, lines, failed: failed.length, total: results.length };
    },
  };
}
