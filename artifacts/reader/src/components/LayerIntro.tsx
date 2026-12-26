import React from 'react';
import { Link } from 'wouter';
import { readingMinutes, type Guide } from '@/lib/guide';
import type { Layer } from '@/lib/layers';

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

interface LayerIntroProps {
  layer: Layer;
  guide: Guide | null;
  onOpenNote: (partId: string) => void;
  /** This lecture on the map. */
  mapHref: string;
  /** Called before a link out of the lecture is followed. */
  onLeave: () => void;
}

const LINK =
  'cursor-pointer rounded-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** One line under the title that says what the chosen layer shows. */
export function LayerIntro({ layer, guide, onOpenNote, mapHref, onLeave }: LayerIntroProps) {
  const parts = guide?.parts ?? [];
  const notes = parts.filter((part) => part.deeper);
  const minutes = readingMinutes(parts.map((part) => part.brief));

  return (
    <p className="mx-auto mt-5 max-w-lg font-sans text-sm leading-relaxed text-muted-foreground" data-testid="layer-intro">
      {layer === 'brief' &&
        `The whole lecture in ${NUMBERS[parts.length] ?? parts.length} short parts, about ${minutes}\u00a0minutes. Open a part to read it in Iqbal’s own words, with explanations.${guide?.reviewed ? '' : ' The short version is ours: a draft that no scholar has checked yet.'}`}
      {layer === 'text' && 'Iqbal’s words on their own. Tap an underlined word for a short definition.'}
      {layer === 'explained' &&
        `Iqbal’s text, with an explanation in plain words under each passage.${guide ? ' The part titles are ours, not his.' : ''}`}
      {layer === 'deeper' && (
        <>
          Everything in Explained, plus notes on who Iqbal is answering and what he is trying to convey. This lecture has{' '}
          {NUMBERS[notes.length] ?? notes.length} so far:
          {notes.map((part) => (
            <span key={part.id} className="mt-1 block">
              <button type="button" onClick={() => onOpenNote(part.id)} className={LINK}>
                {part.deeper!.title}
              </button>
            </span>
          ))}
          <span className="mt-3 block">
            The{' '}
            <Link href={mapHref} onClick={onLeave} className={LINK}>
              map of people and ideas
            </Link>{' '}
            shows how this lecture connects to the rest of the book.
          </span>
        </>
      )}
    </p>
  );
}
