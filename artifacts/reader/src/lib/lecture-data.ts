import { useEffect, useState } from 'react';
import lectureIndex from '@/data/lectures/index.json';
import type { Guide } from '@/lib/guide';

export interface LectureMeta {
  id: number;
  romanNumeral: string;
  title: string;
  synopsis: string;
}

export interface LectureBody {
  paragraphs: string[];
  footnotes: Record<string, string>;
}

export interface Explanation {
  term: string;
  category: string;
  explanation: string;
}

export const lectures = lectureIndex as LectureMeta[];
export const TOTAL_LECTURES = lectures.filter((l) => l.id > 0).length;

export function getLectureMeta(id: number): LectureMeta | undefined {
  return lectures.find((l) => l.id === id);
}

const bodyLoaders = import.meta.glob<LectureBody>('../data/lectures/[0-9].json', { import: 'default' });
const interpretationLoaders = import.meta.glob<Record<string, string>>('../data/interpretations/[0-9].json', { import: 'default' });
const guideLoaders = import.meta.glob<Guide>('../data/guides/[0-9].json', { import: 'default' });

/** Notes in which no line ends inside a range such as "1880–1936": the invisible word joiner after the dash prevents it. */
function keepRanges<T>(notes: T): T {
  return JSON.parse(JSON.stringify(notes).replace(/(\d–)(?=\d)/g, '$1\u2060'));
}

let explanationsPromise: Promise<Record<string, Explanation>> | null = null;
export function loadExplanations() {
  explanationsPromise ??= import('@/data/explanations.json').then((m) => keepRanges(m.default as Record<string, Explanation>));
  return explanationsPromise;
}

/** Loads one lecture's text (cached by the bundler's module system). */
export function loadLectureBody(id: number): Promise<LectureBody> {
  const loader = bodyLoaders[`../data/lectures/${id}.json`];
  return loader ? loader() : Promise.reject(new Error(`No such lecture: ${id}`));
}

/** A deeper note, as the map refers to it. */
export interface NoteRef {
  lecture: number;
  part: string;
  title: string;
  /** The entries on the map that it is about, its own lecture included. */
  map: string[];
}

let notesPromise: Promise<NoteRef[]> | null = null;
/** All the deeper notes, in book order. */
export function loadNotes(): Promise<NoteRef[]> {
  notesPromise ??= Promise.all(
    lectures.map(async ({ id }) => {
      const guide = await guideLoaders[`../data/guides/${id}.json`]?.();
      return (guide?.parts ?? []).flatMap(({ id: part, deeper }) =>
        deeper ? [{ lecture: id, part, title: deeper.title, map: [`lecture-${id}`, ...deeper.map] }] : [],
      );
    }),
  ).then((all) => all.flat());
  return notesPromise;
}

export interface LectureData {
  id: number;
  body: LectureBody;
  interpretations: Record<string, string>;
  explanations: Record<string, Explanation>;
  /** Keys (lower-case terms) that have an explanation for this lecture. */
  termKeys: Set<string>;
  /** The lecture in parts, with short versions and deeper notes, if it has been written. */
  guide: Guide | null;
}

async function loadLecture(id: number): Promise<LectureData> {
  const bodyLoader = bodyLoaders[`../data/lectures/${id}.json`];
  const interpLoader = interpretationLoaders[`../data/interpretations/${id}.json`];
  const guideLoader = guideLoaders[`../data/guides/${id}.json`];
  if (!bodyLoader) throw new Error(`No such lecture: ${id}`);
  const [body, interpretations, explanations, guide] = await Promise.all([
    bodyLoader(),
    interpLoader?.() ?? {},
    loadExplanations(),
    guideLoader?.().then(keepRanges) ?? null,
  ]);

  const termKeys = new Set<string>();
  for (const k of Object.keys(explanations)) {
    const sep = k.lastIndexOf('|');
    const scope = k.slice(sep + 1);
    if (scope === 'generic' || scope === String(id)) termKeys.add(k.slice(0, sep));
  }
  return { id, body, interpretations, explanations, termKeys, guide };
}

export type LectureState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: LectureData };

export function useLectureData(id: number | null): LectureState {
  const [state, setState] = useState<LectureState>({ status: 'loading' });

  useEffect(() => {
    if (id === null || Number.isNaN(id)) {
      setState({ status: 'error' });
      return;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    loadLecture(id).then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      () => {}, // A file did not come: the script in index.html loads the page once more or says so.
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  return state;
}
