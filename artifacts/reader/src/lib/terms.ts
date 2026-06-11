import { ExplainInputCategory } from "@workspace/api-client-react";

export const terms = {
  people: [
    "Rumi", "Al-Ghazali", "Ghazali", "Ibn Khaldun", "Bergson", "Kant", "Hegel", 
    "Whitehead", "Einstein", "Nietzsche", "Spinoza", "Descartes", "Leibniz", 
    "Newton", "Plato", "Aristotle", "Plotinus", "William James", "Eddington", 
    "Spengler", "Alexander", "Nietzsche", "Fichte", "Hume", "Locke", "Bradley", 
    "McTaggart", "Ziya Gokalp", "Gökalp", "Shah Wali Allah", "Wali Allah", 
    "Mir Damad", "Hallaj", "Al-Hallaj", "Mulla Sadra", "Al-Biruni", "Biruni", 
    "Razi", "Fakhr al-Din", "Ibn Maskawaih", "Miskawayh", "Sirhindi", 
    "Ahmad Sirhindi", "Mirza Ghalib", "Bayazid", "Junaid", "Iqbal"
  ],
  islamic_concepts: [
    "Tawhid", "Ijtihad", "Ijma", "Shari'ah", "Khudi", "Fana", "Baqa", "Tawakkul", 
    "Sufi", "Sufism", "Khatm-i-Nubuwwat", "Waḥdat al-Wujūd", "Silsila", "Tariqah", 
    "Tasawwuf", "Mujtahid", "Qiyas", "Hadith", "Quran", "Sunna", "Caliph", 
    "Caliphate", "Ulama"
  ],
  philosophical_ideas: [
    "Pure Duration", "Creative Evolution", "Vitalism", "Élan Vital", "Ego", 
    "Absolute Ego", "Space-Time", "Empiricism", "Rationalism", "Pragmatism", 
    "Intuition", "Consciousness", "Monad", "Dasein", "Noumenon", "Phenomenon"
  ]
};

export function getTermCategory(term: string): ExplainInputCategory | undefined {
  const lowerTerm = term.toLowerCase();
  if (terms.people.some(t => t.toLowerCase() === lowerTerm)) return "person";
  if (terms.islamic_concepts.some(t => t.toLowerCase() === lowerTerm)) return "islamic_concept";
  if (terms.philosophical_ideas.some(t => t.toLowerCase() === lowerTerm)) return "philosophical_idea";
  return undefined;
}

export const allTermsRegex = new RegExp(
  `\\b(${[...terms.people, ...terms.islamic_concepts, ...terms.philosophical_ideas]
    .map(t => t.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&')) // escape regex chars
    .sort((a, b) => b.length - a.length) // sort by length desc to match longest first
    .join('|')})\\b`,
  'gi'
);
