/**
 * A passage is the unit the reader moves through: one or more consecutive
 * paragraphs of Iqbal's text followed by a single explanation.
 *
 * An explanation keyed to paragraph K closes the passage that ends at K, and
 * covers K together with any unexplained paragraphs directly before it (a
 * lead-in and the verse it introduces, the lines of one poem, …). Paragraphs
 * after the last explanation form a final passage without one.
 */
export interface Passage {
  /** Index of the first paragraph. */
  start: number;
  /** Index of the last paragraph (inclusive). */
  end: number;
  explanation: string | null;
}

export function buildPassages(paragraphCount: number, explanations: Record<string, string>): Passage[] {
  const passages: Passage[] = [];
  let start = 0;
  for (let i = 0; i < paragraphCount; i++) {
    const explanation = explanations[String(i)];
    if (!explanation) continue;
    passages.push({ start, end: i, explanation });
    start = i + 1;
  }
  if (start < paragraphCount) passages.push({ start, end: paragraphCount - 1, explanation: null });
  return passages;
}
