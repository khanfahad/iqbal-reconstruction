import { useEffect, useState } from 'react';
import lectureIndex from '@/data/lectures/index.json';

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

let explanationsPromise: Promise<Record<string, Explanation>> | null = null;
export function loadExplanations() {
  explanationsPromise ??= import('@/data/explanations.json').then((m) => m.default as Record<string, Explanation>);
  return explanationsPromise;
}

/** Loads one lecture's text (cached by the bundler's module system). */
export function loadLectureBody(id: number): Promise<LectureBody> {
  const loader = bodyLoaders[`../data/lectures/${id}.json`];
  return loader ? loader() : Promise.reject(new Error(`No such lecture: ${id}`));
}

export interface LectureData {
  id: number;
  body: LectureBody;
  interpretations: Record<string, string>;
  explanations: Record<string, Explanation>;
  /** Keys (lower-case terms) that have an explanation for this lecture. */
  termKeys: Set<string>;
}

async function loadLecture(id: number): Promise<LectureData> {
  const bodyLoader = bodyLoaders[`../data/lectures/${id}.json`];
  const interpLoader = interpretationLoaders[`../data/interpretations/${id}.json`];
  if (!bodyLoader) throw new Error(`No such lecture: ${id}`);
  const [body, interpretations, explanations] = await Promise.all([bodyLoader(), interpLoader?.() ?? {}, loadExplanations()]);

  const termKeys = new Set<string>();
  for (const k of Object.keys(explanations)) {
    const sep = k.lastIndexOf('|');
    const scope = k.slice(sep + 1);
    if (scope === 'generic' || scope === String(id)) termKeys.add(k.slice(0, sep));
  }
  return { id, body, interpretations, explanations, termKeys };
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
      () => !cancelled && setState({ status: 'error' }),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  return state;
}
