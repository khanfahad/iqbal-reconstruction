/**
 * The reader's place in a lecture. Changing the layer, or opening something in
 * place, changes the height of everything around it, so the place is noted in
 * terms of the text and found again afterwards.
 *
 * Paragraphs carry `data-paragraph`, parts `data-part` and deeper notes `data-note`.
 */
export type Place =
  /** Above the text. The page is left where it is. */
  | { kind: 'start' }
  /** `offset`: how far the paragraph is to be from the top of the reading area. */
  | { kind: 'paragraph'; index: number; offset?: number; flash?: boolean }
  | { kind: 'part'; id: string }
  | { kind: 'note'; id: string }
  /** A share of the page, 0–1, for a saved place that names nothing in the text. */
  | { kind: 'fraction'; value: number };

/** Room left above something the reader is taken to. */
const GAP = 24;

/** A reader's eyes are taken to be a third of the way down the reading area. */
function readingLine(box: DOMRect): number {
  return box.top + box.height / 3;
}

/** The paragraph the reader is at, or null if they have not come to the first one yet. */
function paragraphBeingRead(viewport: HTMLElement, within: HTMLElement): Place | null {
  const box = viewport.getBoundingClientRect();
  let above: HTMLElement | null = null;
  let reading: HTMLElement | null = null;
  let below: HTMLElement | null = null;
  for (const el of within.querySelectorAll<HTMLElement>('[data-paragraph]')) {
    const { top, bottom } = el.getBoundingClientRect();
    if (bottom <= box.top + 1) {
      above = el;
    } else if (top <= readingLine(box)) {
      reading = el;
    } else {
      if (top < box.bottom) below = el;
      break;
    }
  }
  const at = (el: HTMLElement): Place => ({
    kind: 'paragraph',
    index: Number(el.dataset.paragraph),
    offset: el.getBoundingClientRect().top - box.top,
  });
  if (reading) return at(reading);
  if (!above) return null;
  // They are reading an explanation or a note: hold on to the paragraph after it or,
  // if that is out of sight, go back to the one it belongs to.
  return below ? at(below) : { kind: 'paragraph', index: Number(above.dataset.paragraph) };
}

function partElement(viewport: HTMLElement): HTMLElement | undefined {
  const line = readingLine(viewport.getBoundingClientRect());
  return [...viewport.querySelectorAll<HTMLElement>('[data-part]')].findLast((el) => el.getBoundingClientRect().top <= line);
}

/** The part the reader is in, unless they are still above the first one. */
export function partInView(viewport: HTMLElement): string | undefined {
  return partElement(viewport)?.dataset.part;
}

/** Where the reader is in the full text. */
export function placeInText(viewport: HTMLElement): Place {
  return paragraphBeingRead(viewport, viewport) ?? { kind: 'start' };
}

/** Where the reader is in the short version: at a part or, inside one that is open, at a paragraph. */
export function placeInBrief(viewport: HTMLElement): Place {
  const part = partElement(viewport);
  if (!part) return { kind: 'start' };
  return paragraphBeingRead(viewport, part) ?? { kind: 'part', id: part.dataset.part! };
}

/** How far down the page the reader is, 0–1. */
export function shareRead(viewport: HTMLElement): number {
  const max = viewport.scrollHeight - viewport.clientHeight;
  return max > 0 ? viewport.scrollTop / max : 0;
}

/** Takes the reader to a place. False if it is not on the page (yet). */
export function goToPlace(viewport: HTMLElement, place: Place): boolean {
  if (place.kind === 'start') return true;
  if (place.kind === 'fraction') {
    viewport.scrollTop = place.value * (viewport.scrollHeight - viewport.clientHeight);
    return true;
  }
  const selector =
    place.kind === 'paragraph'
      ? `[data-paragraph="${place.index}"]`
      : place.kind === 'part'
        ? `[data-part="${place.id}"]`
        : `[data-note="${place.id}"]`;
  const el = viewport.querySelector<HTMLElement>(selector);
  if (!el) return false;

  const offset = place.kind === 'paragraph' ? (place.offset ?? GAP) : GAP;
  viewport.scrollTop += el.getBoundingClientRect().top - viewport.getBoundingClientRect().top - offset;

  if (place.kind === 'note') el.focus({ preventScroll: true });
  if (place.kind === 'paragraph' && place.flash) {
    el.animate([{ backgroundColor: 'hsl(var(--primary) / 0.16)' }, { backgroundColor: 'transparent' }], {
      duration: 2600,
      easing: 'ease-in',
    });
  }
  return true;
}

/**
 * On a first visit the text is set anew when its typeface arrives, which can move
 * a place by several screens. Goes there again, unless the reader has moved on.
 */
export function goAgainOnceSet(viewport: HTMLElement, place: Place) {
  if (document.fonts.status !== 'loading') return;
  const movedOn = new AbortController();
  for (const sign of ['wheel', 'pointerdown', 'keydown']) {
    window.addEventListener(sign, () => movedOn.abort(), { passive: true, signal: movedOn.signal });
  }
  document.fonts.ready.then(() => {
    if (movedOn.signal.aborted) return;
    movedOn.abort();
    goToPlace(viewport, place.kind === 'paragraph' ? { ...place, flash: false } : place);
    goAgainOnceSet(viewport, place);
  });
}
