import React from 'react';
import { readingMinutes, type Guide } from '@/lib/guide';
import type { Layer } from '@/lib/layers';

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

interface LayerIntroProps {
  layer: Layer;
  guide: Guide | null;
  onOpenNote: (partId: string) => void;
}

/** One line under the title that says what the chosen layer shows. */
export function LayerIntro({ layer, guide, onOpenNote }: LayerIntroProps) {
  const parts = guide?.parts ?? [];
  const notes = parts.filter((part) => part.deeper);
  const minutes = readingMinutes(parts.map((part) => part.brief));

  return (
    <p className="mx-auto mt-5 max-w-lg font-sans text-sm leading-relaxed text-muted-foreground" data-testid="layer-intro">
      {layer === 'brief' &&
        `The whole lecture in ${NUMBERS[parts.length] ?? parts.length} short parts, about ${minutes}\u00a0minutes. Open a part to read it in Iqbal’s own words, with explanations.`}
      {layer === 'text' && 'Iqbal’s words on their own. Tap an underlined word for a short definition.'}
      {layer === 'explained' &&
        `Iqbal’s text, with an explanation in plain words under each passage.${guide ? ' The part titles are ours, not his.' : ''}`}
      {layer === 'deeper' && (
        <>
          Everything in Explained, plus notes on who Iqbal is answering and what he is trying to convey. This lecture has{' '}
          {NUMBERS[notes.length] ?? notes.length} so far:
          {notes.map((part) => (
            <span key={part.id} className="mt-1 block">
              <button
                type="button"
                onClick={() => onOpenNote(part.id)}
                className="cursor-pointer rounded-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {part.deeper!.title}
              </button>
            </span>
          ))}
        </>
      )}
    </p>
  );
}
