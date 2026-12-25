import { createTermMatcher } from '@/lib/terms';

export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'term'; text: string; key: string }
  | { kind: 'note'; num: string };

const NOTE_RE = /\[\^(\d+)\]/g;

/** A term that was highlighted is not highlighted again for this many paragraphs. */
const TERM_COOLDOWN = 4;

function stripNotes(raw: string) {
  let clean = '';
  let last = 0;
  const notes: { at: number; num: string }[] = [];
  for (const m of raw.matchAll(NOTE_RE)) {
    clean += raw.slice(last, m.index);
    notes.push({ at: clean.length, num: m[1] });
    last = m.index! + m[0].length;
  }
  clean += raw.slice(last);
  return { clean, notes };
}

/**
 * Splits every paragraph into plain text, clickable terms and footnote markers.
 * A term is highlighted once per paragraph, and not again for the next few
 * paragraphs, so that very common words ("ego") do not saturate the page.
 * The count starts afresh at each of the `partStarts`, since a part can be read
 * on its own.
 */
export function annotateLecture(
  paragraphs: string[],
  availableKeys: ReadonlySet<string>,
  partStarts: readonly number[] = [],
): Segment[][] {
  const matcher = createTermMatcher(availableKeys);
  const lastHighlighted = new Map<string, number>();

  return paragraphs.map((raw, pi) => {
    const { clean, notes } = stripNotes(raw);
    if (partStarts.includes(pi)) lastHighlighted.clear();

    const seen = new Set<string>();
    const marks = matcher.find(clean).filter((m) => {
      if (seen.has(m.key)) return false;
      const prev = lastHighlighted.get(m.key);
      if (prev !== undefined && pi - prev < TERM_COOLDOWN) return false;
      seen.add(m.key);
      return true;
    });
    for (const m of marks) lastHighlighted.set(m.key, pi);

    type Event = { at: number; end: number; seg: Segment };
    const events: Event[] = [
      ...marks.map((m): Event => ({ at: m.start, end: m.end, seg: { kind: 'term', text: clean.slice(m.start, m.end), key: m.key } })),
      ...notes.map((n): Event => ({ at: n.at, end: n.at, seg: { kind: 'note', num: n.num } })),
    ].sort((a, b) => a.at - b.at || a.end - b.end);

    const out: Segment[] = [];
    let pos = 0;
    for (const e of events) {
      if (e.at > pos) out.push({ kind: 'text', text: clean.slice(pos, e.at) });
      out.push(e.seg);
      pos = Math.max(pos, e.end);
    }
    if (pos < clean.length) out.push({ kind: 'text', text: clean.slice(pos) });
    return out;
  });
}
