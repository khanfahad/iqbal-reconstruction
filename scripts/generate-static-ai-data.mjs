/**
 * Pre-generates all AI content (term explanations + paragraph interpretations).
 * Saves incrementally — safe to re-run; skips already-generated entries.
 * Usage: node scripts/generate-static-ai-data.mjs
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';

const API = 'http://localhost:8080';
const CONCURRENCY = 5;
const MIN_PARA_LENGTH = 150;
const OUT_DIR = 'artifacts/reader/src/data';

mkdirSync(OUT_DIR, { recursive: true });

const EXPL_FILE = `${OUT_DIR}/explanations.json`;
const INTERP_FILE = `${OUT_DIR}/interpretations.json`;

// Load any previously saved progress
const explanations = existsSync(EXPL_FILE)
  ? JSON.parse(readFileSync(EXPL_FILE, 'utf8'))
  : {};
const interpretations = existsSync(INTERP_FILE)
  ? JSON.parse(readFileSync(INTERP_FILE, 'utf8'))
  : {};

function save() {
  writeFileSync(EXPL_FILE, JSON.stringify(explanations, null, 2));
  writeFileSync(INTERP_FILE, JSON.stringify(interpretations, null, 2));
}

async function post(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

async function runBatch(tasks, concurrency, onSave) {
  let i = 0;
  let done = 0;
  async function worker() {
    while (i < tasks.length) {
      const idx = i++;
      try {
        await tasks[idx]();
        done++;
        // Save every 10 completions
        if (done % 10 === 0) onSave();
        process.stdout.write(`\r  ${done}/${tasks.length} done `);
      } catch (e) {
        done++;
        console.error(`\n  ✗ task ${idx}: ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  onSave(); // final save
}

const lectures = JSON.parse(readFileSync('artifacts/api-server/src/data/lectures.json', 'utf8'));

const ALL_TERMS = [
  'Rumi','Al-Ghazali','Ghazali','Ibn Khaldun','Bergson','Kant','Hegel',
  'Whitehead','Einstein','Nietzsche','Spinoza','Descartes','Leibniz',
  'Newton','Plato','Aristotle','Plotinus','William James','Eddington',
  'Spengler','Alexander','Fichte','Hume','Locke','Bradley','McTaggart',
  'Ziya Gokalp','Shah Wali Allah','Wali Allah','Mir Damad','Hallaj',
  'Al-Hallaj','Mulla Sadra','Al-Biruni','Biruni','Razi','Fakhr al-Din',
  'Ibn Maskawaih','Miskawayh','Sirhindi','Ahmad Sirhindi','Mirza Ghalib',
  'Bayazid','Junaid','Iqbal',
  'Tawhid','Ijtihad','Ijma',"Shari'ah",'Khudi','Fana','Baqa','Tawakkul',
  'Sufi','Sufism','Khatm-i-Nubuwwat','Silsila','Tariqah','Tasawwuf',
  'Mujtahid','Qiyas','Hadith','Quran','Sunna','Caliph','Caliphate','Ulama',
  'Pure Duration','Creative Evolution','Vitalism','Élan Vital','Ego',
  'Absolute Ego','Space-Time','Empiricism','Rationalism','Pragmatism',
  'Intuition','Consciousness','Monad','Dasein','Noumenon','Phenomenon',
];

const PEOPLE = new Set(['Rumi','Al-Ghazali','Ghazali','Ibn Khaldun','Bergson','Kant','Hegel','Whitehead','Einstein','Nietzsche','Spinoza','Descartes','Leibniz','Newton','Plato','Aristotle','Plotinus','William James','Eddington','Spengler','Alexander','Fichte','Hume','Locke','Bradley','McTaggart','Ziya Gokalp','Shah Wali Allah','Wali Allah','Mir Damad','Hallaj','Al-Hallaj','Mulla Sadra','Al-Biruni','Biruni','Razi','Fakhr al-Din','Ibn Maskawaih','Miskawayh','Sirhindi','Ahmad Sirhindi','Mirza Ghalib','Bayazid','Junaid','Iqbal'].map(t=>t.toLowerCase()));
const ISLAMIC = new Set(['Tawhid','Ijtihad','Ijma',"Shari'ah",'Khudi','Fana','Baqa','Tawakkul','Sufi','Sufism','Khatm-i-Nubuwwat','Silsila','Tariqah','Tasawwuf','Mujtahid','Qiyas','Hadith','Quran','Sunna','Caliph','Caliphate','Ulama'].map(t=>t.toLowerCase()));

function getCategory(term) {
  const t = term.toLowerCase();
  if (PEOPLE.has(t)) return 'person';
  if (ISLAMIC.has(t)) return 'islamic_concept';
  return 'philosophical_idea';
}

// ── Build task lists (skip already done) ─────────────────────────────────────

const termTasks = [];
const interpTasks = [];

for (const lecture of lectures) {
  const fullText = lecture.paragraphs.join(' ');
  const seen = new Set();

  for (const term of ALL_TERMS) {
    const re = new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '\\b','i');
    const key = `${term.toLowerCase()}|${lecture.id}`;
    if (!re.test(fullText) || seen.has(key)) continue;
    seen.add(key);
    if (explanations[key]) continue; // already done
    const context = lecture.paragraphs.find(p => re.test(p)) ?? '';
    termTasks.push({ key, term, lectureId: lecture.id, context, category: getCategory(term) });
  }

  for (let i = 0; i < lecture.paragraphs.length; i++) {
    const para = lecture.paragraphs[i];
    if (para.length < MIN_PARA_LENGTH) continue;
    const key = `${lecture.id}|${i}`;
    if (interpretations[key]) continue; // already done
    interpTasks.push({ key, para, lectureId: lecture.id, lectureTitle: lecture.title });
  }
}

const totalSkipped =
  (Object.keys(explanations).length) + (Object.keys(interpretations).length);

console.log(`Already done: ${totalSkipped} entries`);
console.log(`Remaining: ${termTasks.length} term explanations, ${interpTasks.length} interpretations\n`);

// ── Term explanations ─────────────────────────────────────────────────────────

if (termTasks.length > 0) {
  console.log('── Term explanations ──');
  await runBatch(
    termTasks.map(t => async () => {
      const d = await post('/api/explain', { term: t.term, context: t.context, lectureId: t.lectureId, category: t.category });
      explanations[t.key] = { term: d.term, category: d.category, explanation: d.explanation };
    }),
    CONCURRENCY,
    save
  );
  console.log('\n');
} else {
  console.log('── Term explanations: all done ✓\n');
}

// ── Paragraph interpretations ─────────────────────────────────────────────────

if (interpTasks.length > 0) {
  console.log('── Paragraph interpretations ──');
  await runBatch(
    interpTasks.map(t => async () => {
      const d = await post('/api/interpret', { paragraph: t.para, lectureTitle: t.lectureTitle, lectureId: t.lectureId });
      interpretations[t.key] = d.interpretation;
    }),
    CONCURRENCY,
    save
  );
  console.log('\n');
} else {
  console.log('── Paragraph interpretations: all done ✓\n');
}

console.log(`✓ explanations.json  → ${Object.keys(explanations).length} entries`);
console.log(`✓ interpretations.json → ${Object.keys(interpretations).length} entries`);
console.log('\nAll done.');
