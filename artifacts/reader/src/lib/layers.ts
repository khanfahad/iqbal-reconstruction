import type { LectureData } from '@/lib/lecture-data';

/**
 * How much stands around Iqbal's text, from the short version to the notes on
 * the thinkers he is answering. Each layer offers a way into the next one.
 */
export type Layer = 'brief' | 'text' | 'explained' | 'deeper';

export const LAYER_LABELS: Record<Layer, string> = {
  brief: 'In brief',
  text: 'Iqbal’s text',
  explained: 'Explained',
  deeper: 'Deeper',
};

export function isLayer(value: string | null): value is Layer {
  return value !== null && Object.hasOwn(LAYER_LABELS, value);
}

/** The layers a lecture has. Every lecture has its text; the others depend on what has been written. */
export function layersOf(data: LectureData): Layer[] {
  const layers: Layer[] = [];
  if (data.guide) layers.push('brief');
  layers.push('text');
  if (Object.keys(data.interpretations).length > 0) layers.push('explained');
  if (data.guide?.parts.some((part) => part.deeper)) layers.push('deeper');
  return layers;
}

/**
 * The layer the reader chose, or the closest one this lecture has. Someone who
 * has never chosen begins with the short version.
 */
export function pickLayer(chosen: Layer | null, available: Layer[]): Layer {
  if (chosen && available.includes(chosen)) return chosen;
  if (!chosen && available.includes('brief')) return 'brief';
  return available.includes('explained') ? 'explained' : 'text';
}
