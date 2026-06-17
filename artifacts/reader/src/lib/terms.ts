export type TermCategory = 'person' | 'islamic_concept' | 'philosophical_idea';

export const terms = {
  people: [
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
    "Al-Kindi", "Nasir Tusi", "Ibn Haitham"
  ],
  islamic_concepts: [
    "Tawhid", "Ijtihad", "Ijma", "Shari'ah", "Khudi", "Fana", "Baqa", "Tawakkul",
    "Sufi", "Sufism", "Khatm-i-Nubuwwat", "Silsila", "Tariqah",
    "Tasawwuf", "Mujtahid", "Qiyas", "Hadith", "Quran", "Sunna", "Caliph",
    "Caliphate", "Ulama",
    "Wahy", "Dahr", "Barzakh", "Jannat", "Nafs", "Qalb",
    "Naskh", "Fiqh", "Imamate", "Khalq", "Amr"
  ],
  philosophical_ideas: [
    "Pure Duration", "Creative Evolution", "Vitalism", "Ego",
    "Absolute Ego", "Space-Time", "Empiricism", "Rationalism", "Pragmatism",
    "Intuition", "Consciousness", "Monad", "Dasein", "Noumenon", "Phenomenon",
    "Cosmological Argument", "Teleological Argument", "Ontological Argument",
    "Emergent Evolution", "Eternal Recurrence", "Pantheism",
    "Continuous Creation", "Determinism", "Meliorism",
    "Theory of Relativity", "Principle of Indeterminacy"
  ]
};

export function getTermCategory(term: string): TermCategory | undefined {
  const lowerTerm = term.toLowerCase();
  if (terms.people.some(t => t.toLowerCase() === lowerTerm)) return "person";
  if (terms.islamic_concepts.some(t => t.toLowerCase() === lowerTerm)) return "islamic_concept";
  if (terms.philosophical_ideas.some(t => t.toLowerCase() === lowerTerm)) return "philosophical_idea";
  return undefined;
}

export const allTermsRegex = new RegExp(
  `\\b(${[...terms.people, ...terms.islamic_concepts, ...terms.philosophical_ideas]
    .map(t => t.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length)
    .join('|')})\\b`,
  'gi'
);
