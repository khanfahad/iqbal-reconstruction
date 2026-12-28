export type TermCategory = 'person' | 'islamic_concept' | 'philosophical_idea' | 'historical_event';

export const CATEGORY_LABELS: Record<string, string> = {
  person: 'Person',
  islamic_concept: 'Islamic Concept',
  philosophical_idea: 'Philosophical Idea',
  historical_event: 'History and Culture',
  footnote: 'Source Note',
};

/**
 * Every annotated term. `key` is the lower-case key used in explanations.json
 * (`<key>|<lecture>` or `<key>|generic`); `forms` lists the spellings to look for.
 *
 * Matching is done on diacritic-folded text with apostrophes optional, so
 * "Ijtihad" also matches "Ijtihād" and "Quran" matches "Qur’ān". Only list extra
 * `forms` for genuinely different spellings (Tauhid / Tawhid, Ghazzali / Ghazali …).
 */
interface TermDef {
  key: string;
  category: TermCategory;
  forms?: string[];
}

const PEOPLE = [
  "Rumi", "Al-Ghazali", "Ghazali", "Ibn Khaldun", "Bergson", "Kant", "Hegel",
  "Whitehead", "Einstein", "Nietzsche", "Spinoza", "Descartes", "Leibniz",
  "Newton", "Plato", "Aristotle", "Plotinus", "William James", "Eddington",
  "Spengler", "Alexander", "Fichte", "Hume", "Locke", "Bradley",
  "McTaggart", "Ziya Gokalp", "Shah Wali Allah", "Wali Allah",
  "Mir Damad", "Hallaj", "Al-Hallaj", "Mulla Sadra", "Al-Biruni", "Biruni",
  "Razi", "Fakhr al-Din", "Ibn Maskawaih", "Miskawayh", "Sirhindi",
  "Ahmad Sirhindi", "Mirza Ghalib", "Bayazid", "Junaid", "Iqbal",
  "Socrates", "Ibn Rushd", "Ibn Hazm", "Ibn Taymiyyah", "Abu Hanifah",
  "Bertrand Russell", "Royce", "Hocking", "Schopenhauer", "Auguste Comte",
  "Roger Bacon", "Darwin", "Goethe", "Freud", "Augustine", "Luther",
  "Driesch", "Haldane", "Heisenberg", "Planck",
  "Muhyiddin Ibn al-Arabi", "Ibn al-Arabi", "Suhrawardi",
  "Jamaluddin Afghani", "Muhammad Ibn Abd al-Wahhab",
  "Bukhari", "Shafi'i", "Ahmad Ibn Hanbal", "Malik",
  "Al-Kindi", "Nasir Tusi", "Ibn Haitham",
  "Iraqi", "Dawani", "Nazzam", "Baqilani", "Maimonides", "Farnell",
  "Naumann", "Browning", "Blavatsky",
  "Massignon", "Ali", "Laird", "Pringle-Pattison", "Lange", "Napoleon",
  "Muawiyah", "Ma'bad", "Hasan of Basra", "Renan", "Herbert Spencer",
  "Helmholtz", "Jahiz",
  "Abdul Quddus", "Ibn Sayyad", "John Stuart Mill", "Duhring", "Briffault",
  "Democritus", "Ptolemy", "Euclid", "Khwarizmi", "Muhammad Parsa", "Flint",
  "Ibn Ishaq", "Tabari", "Masudi", "Zeno", "Heraclitus", "Isaiah",
  "Thadani", "Huxley", "George Fox", "Sir William Hamilton", "Jung",
  "Abd al-Mu'min", "Hegelians",
  "Constantine", "Emperor Julian", "Mu'adh", "Abu Hurairah", "Sufyan Thauri",
  "Suyuti", "Macdonald", "Ibn Tumart", "Muhammad Ali Pasha", "Halim Sabit",
  "Sa'id Halim Pasha", "Fischer", "Hobbes", "Umar", "Horten", "Hurgronje",
  "Von Kremer", "Shatibi", "Goldziher", "Zuhri", "Amidi", "Shaukani",
  "Karkhi", "Zarkashi",
  "Tewfik Fikret", "Bedil",
  "Berkeley",
];

const ISLAMIC_CONCEPTS = [
  "Tawhid", "Ijtihad", "Ijma", "Shari'ah", "Khudi", "Fana", "Baqa", "Tawakkul",
  "Sufi", "Sufism", "Khatm-i-Nubuwwat", "Silsila", "Tariqah",
  "Tasawwuf", "Mujtahid", "Qiyas", "Hadith", "Quran", "Sunna", "Caliph",
  "Caliphate", "Ulama",
  "Wahy", "Dahr", "Barzakh", "Jannat", "Nafs", "Qalb",
  "Naskh", "Fiqh", "Imamate", "Khalq", "Amr", "Ash'arites", "Kalam",
  "Iman", "Qismat", "Taqdir", "Ruh",
  "Anfus", "Afaq", "Shu'ara", "Days of God", "Djinn",
  "Station", "Sirr-i-Khafi", "Sirr-i-Akhfa", "Alam-i Amr", "Divine Names",
  "Congregational Prayers", "Ascension", "Javid Namah",
  "Doctors of Law", "Sunni", "Rationalists", "Traditions", "Zahir and Batin",
  "Hanbalite", "Zahiri", "Hanafite", "Renovator", "Khawarij", "Mu'tazilah",
  "Mahdi", "Apostasy", "Din", "Dower-Money", "Ahkam", "Istihsan",
  "Mu'awwidhatan", "Absent Imam",
];

const PHILOSOPHICAL_IDEAS = [
  "Pure Duration", "Creative Evolution", "Vitalism", "Ego",
  "Absolute Ego", "Space-Time", "Empiricism", "Rationalism", "Pragmatism",
  "Intuition", "Consciousness", "Monad", "Dasein", "Noumenon", "Phenomenon",
  "Cosmological Argument", "Teleological Argument", "Ontological Argument",
  "Emergent Evolution", "Eternal Recurrence", "Pantheism",
  "Continuous Creation", "Determinism", "Meliorism",
  "Theory of Relativity", "Principle of Indeterminacy", "Accident",
  "Neo-Platonism", "Theism", "Materialism", "Immanent", "Magian",
  "Soul-Substance", "Parallelism", "Syllogism", "Configuration Psychology",
  "Superman", "Upanishad", "Jivatma",
  "Unitary Experience", "Pragmatic Test", "Induction", "Anti-Classical",
  "First Figure", "Reaction-Time", "Perceptual Space", "Serial Time",
  "Atomism", "Parallel Postulate", "Hyperspace", "Function-Idea",
  "Point-Instant", "Omnipsyche",
  "Metaphysics", "Ultimate Reality", "Mysticism", "Naturalism",
  "Manifold of Sense", "Thing-in-Itself", "Regulative",
  "Bottled-up Light Waves", "Percept", "Vital Lie", "Biological",
  "Differential Equation", "Nationalism", "Atheistic Socialism", "Neurosis",
  "Psychopath", "Subliminal Self", "Analytic Psychology", "Libido",
  "Aristocratic Radicalism", "Plebeian", "Cartesian", "Kantian",
  "Theocracy", "Positivism", "Aryan", "Apostolic Succession",
];

const HISTORY = [
  "Karbala", "Umayyads", "Zoroastrians", "Nestorians", "Manichaeism",
  "Brethren of Purity",
  "Revivification", "Qistas", "Opus Majus", "Moorish",
  "Hellenistic Alexandria", "Prolegomena", "Stoics", "Chaldean", "Yahweh",
  "Ahuramazda", "Marduk-Baal", "Messiah", "Paraclete",
  "Punjab", "Asiatic Russia",
  "Abbasids", "Destruction of Baghdad", "Nejd", "Sanusi Movement",
  "Pan-Islamic Movement", "Babi Movement", "Berber", "Twelve Tables",
  "Grand National Assembly", "Quraish", "League of Nations", "Muwahhidun",
  "Reformation", "Great European War", "Hedayah",
  "Mohammedan Theories of Finance", "Mejlis", "Hijaz", "Hijrah",
  "New Economic Experiment",
  "Brahmin", "Untouchable",
];

/** Alternative spellings that really are different words, by explanation key. */
const EXTRA_FORMS: Record<string, string[]> = {
  tawhid: ['Tauhid'],
  sunna: ['Sunnah'],
  ulama: ['Ulema'],
  caliph: ['Khalifah'],
  ghazali: ['Ghazzali'],
  'al-ghazali': ['Al-Ghazzali'],
  'ziya gokalp': ['Ziya Gok Alp', 'Ziya'],
  'fakhr al-din': ['Fakhruddin'],
  'ahmad sirhindi': ['Ahmad of Sirhind'],
  "shari'ah": ['Sharia'],
  bayazid: ['Ba Yazid'],
  "ash'arites": ["Ash'arite", "Al-Ash'ari"],
  kalam: ['Mutakallimun'],
  accident: ['Accidents'],
  'neo-platonism': ['Neo-Platonic'],
  pantheism: ['Pantheistic', 'Pantheistically'],
  'soul-substance': ['Soul-Substances'],
  muawiyah: ['Muawiyyah'],
  umayyads: ['Umayyad'],
  zoroastrians: ['Zoroastrianism', 'Zoroaster'],
  manichaeism: ['Manichaean'],
  'abdul quddus': ['Abdul Quddus of Gangoh'],
  'khatm-i-nubuwwat': ['Finality of the Institution of Prophethood', 'Finality of Prophethood', 'Idea of Finality', 'Doctrine of Finality'],
  wahy: ['Wahi'],
  induction: ['Inductive', 'Deductive'],
  'first figure': ['Aristotelian Figures'],
  suhrawardi: ['Ishraqi'],
  'ibn taymiyyah': ['Ibn Taimiyyah'],
  razi: ['Abu Bakr Razi'],
  revivification: ['Revivification of the Sciences of Religion'],
  'nasir tusi': ['Tusi'],
  'function-idea': ['Mathematical Idea of Function'],
  'muhammad parsa': ['Khwajah Muhammad Parsa'],
  neurosis: ['Neurotic'],
  station: ['Stations'],
  'divine names': ['Divine Attributes', 'Divine Essence'],
  'doctors of law': ['Doctor of Law', 'Legists', 'Legist'],
  sunni: ['Sunnis'],
  abbasids: ['Abbasid'],
  rationalists: ['Rationalist'],
  traditions: ['Traditionists'],
  'destruction of baghdad': ['Tartars'],
  hanafite: ['Hanafi'],
  berber: ['Berbers'],
  theocracy: ['Theocratic'],
  "sa'id halim pasha": ['Grand Vizier'],
  positivism: ['Positive Science'],
  caliphate: ['Khilafat'],
  quraish: ['Qarshiyat'],
  'auguste comte': ['Comtian'],
  aryan: ['Semitic'],
  shatibi: ['Al-Muwafiqat'],
  din: ['Aql', 'Mal', 'Nasl'],
  ahkam: ['Hukm'],
  newton: ['Newtonian'],
};

const TERM_DEFS: TermDef[] = [
  ...PEOPLE.map((t): TermDef => ({ key: t.toLowerCase(), category: 'person' })),
  ...ISLAMIC_CONCEPTS.map((t): TermDef => ({ key: t.toLowerCase(), category: 'islamic_concept' })),
  ...PHILOSOPHICAL_IDEAS.map((t): TermDef => ({ key: t.toLowerCase(), category: 'philosophical_idea' })),
  ...HISTORY.map((t): TermDef => ({ key: t.toLowerCase(), category: 'historical_event' })),
].map((d) => ({ ...d, forms: [d.key, ...(EXTRA_FORMS[d.key] ?? [])] }));

const CATEGORY_BY_KEY = new Map(TERM_DEFS.map((d) => [d.key, d.category]));

export function getTermCategory(term: string): TermCategory | undefined {
  return CATEGORY_BY_KEY.get(term.toLowerCase());
}

const FOLD_PUNCTUATION: Record<string, string> = {
  '‘': "'", '’': "'", 'ʿ': "'", 'ʾ': "'", '`': "'",
};

/** Lower-case-agnostic fold that keeps the string length: "Qur’ān" → "Qur'an". */
export function foldText(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    out += FOLD_PUNCTUATION[ch] ?? ch.normalize('NFD')[0];
  }
  return out;
}

function normalise(s: string): string {
  return foldText(s).toLowerCase().replace(/'/g, '').replace(/[\s-]+/g, ' ');
}

function formPattern(form: string): string {
  return normalise(form)
    .split(' ')
    .map((word, i) => (i ? "'?" : '') + [...word].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join("'?"))
    .join("[\\s-]+");
}

export interface TermMatch {
  start: number;
  end: number;
  key: string;
}

export interface TermMatcher {
  find(text: string): TermMatch[];
}

/**
 * Builds a matcher for the given set of explanation keys (terms with no
 * explanation in the current lecture are not highlighted at all).
 */
export function createTermMatcher(availableKeys: ReadonlySet<string>): TermMatcher {
  const lookup = new Map<string, string>();
  for (const def of TERM_DEFS) {
    if (!availableKeys.has(def.key)) continue;
    for (const form of def.forms ?? []) lookup.set(normalise(form), def.key);
  }
  const forms = [...lookup.keys()].sort((a, b) => b.length - a.length);
  const regex = forms.length
    ? new RegExp(`(?<!\\w)(?:${forms.map(formPattern).join('|')})(?!\\w)`, 'gi')
    : null;

  return {
    find(text: string): TermMatch[] {
      if (!regex) return [];
      const folded = foldText(text);
      const out: TermMatch[] = [];
      regex.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(folded)) !== null) {
        const key = lookup.get(normalise(m[0]));
        // ‘Abd al-Malik is a different person from the jurist Mālik.
        if (key === 'malik' && /\bal-$/i.test(folded.slice(0, m.index))) continue;
        if (key) out.push({ start: m.index, end: m.index + m[0].length, key });
      }
      return out;
    },
  };
}
