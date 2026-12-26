import type { Passage } from '@/lib/passages';

/**
 * A guide divides a lecture into parts that follow the steps of its argument.
 * Every part has a short version in plain words; the main steps also have a
 * deeper note. Guides are written one lecture at a time (`data/guides/<n>.json`),
 * and a lecture without one is read as it is, with or without explanations.
 */
export interface Guide {
  /** Whether a scholar has checked the short versions. Shown to the reader. */
  reviewed: boolean;
  parts: GuidePart[];
}

export interface GuidePart {
  /** Short name used in links; never change it once it is public. */
  id: string;
  title: string;
  /** First and last paragraph of the part, counted from 0. A part begins where a passage begins. */
  start: number;
  end: number;
  brief: string;
  deeper?: DeeperNote;
}

/** Who Iqbal is answering in a part, and what he is trying to convey. Always interpretation. */
export interface DeeperNote {
  title: string;
  /** Keys of the terms whose definition card leads to this note. */
  terms: string[];
  /** Ids of the people and ideas on the map that the note is about. They link to each other. */
  map: string[];
  points: { label: string; text: string }[];
  returnsTitle: string;
  /** Other places in the book where the same people or ideas come back. `paragraph` counts from 0, like `start`. */
  returns: { lecture: number; paragraph: number; text: string }[];
  sources: { label: string; url: string }[];
  /** Whether a scholar has checked the note. Shown to the reader. */
  reviewed: boolean;
}

export interface PartPassages {
  /** Null for a lecture without a guide, which is one undivided run of passages. */
  part: GuidePart | null;
  passages: Passage[];
}

/** Puts every passage in the part it begins in, so that no passage is ever left out. */
export function groupByPart(passages: Passage[], guide: Guide | null): PartPassages[] {
  if (!guide) return [{ part: null, passages }];
  const groups: PartPassages[] = guide.parts.map((part) => ({ part, passages: [] }));
  for (const passage of passages) {
    const group = groups.findLast(({ part }) => part!.start <= passage.start) ?? groups[0];
    group.passages.push(passage);
  }
  return groups;
}

export function partOfParagraph(guide: Guide | null, paragraph: number): GuidePart | undefined {
  return guide?.parts.findLast((part) => part.start <= paragraph);
}

const WORDS_PER_MINUTE = 200;

export function readingMinutes(texts: (string | null)[]): number {
  const words = texts.reduce((sum, text) => sum + (text ? text.split(/\s+/).length : 0), 0);
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
