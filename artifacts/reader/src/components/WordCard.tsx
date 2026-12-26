import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Link } from 'wouter';
import { ArrowRight, ChevronDown, Network, X } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { CATEGORY_LABELS } from '@/lib/terms';
import type { Explanation } from '@/lib/lecture-data';

export interface OpenWord {
  /** The word that was tapped; the card opens beside it. */
  anchor: HTMLElement;
  entry: Explanation;
  /** The deeper note that takes up this word, if there is one. */
  note: { id: string; title: string } | null;
  /** Its entry on the map, if it has one. */
  map: { label: string; href: string } | null;
}

interface WordCardProps {
  word: OpenWord | null;
  onClose: () => void;
  onGoDeeper: (noteId: string) => void;
  /** Called before a link out of the lecture is followed. */
  onLeave: () => void;
}

const LINK =
  'inline-flex cursor-pointer items-center gap-1 rounded-sm text-left text-sm font-medium text-primary transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** A note's first paragraph defines the word. What follows is about Iqbal's use of it. */
function splitEntry(explanation: string) {
  const [definition, ...use] = explanation.trim().split(/\n{2,}/);
  return { definition, use: use.join('\n\n') };
}

function CardBody({ word, onClose, onGoDeeper, onLeave, titleId }: { word: OpenWord; titleId: string } & Omit<WordCardProps, 'word'>) {
  const [showUse, setShowUse] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // The card is small, so bring what was just opened to the top of it.
  useLayoutEffect(() => {
    if (showUse) toggleRef.current?.scrollIntoView({ block: 'start' });
  }, [showUse]);
  const { definition, use } = splitEntry(word.entry.explanation);
  const category = CATEGORY_LABELS[word.entry.category];

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={titleId} className="font-serif text-lg font-semibold leading-snug text-primary" data-testid="word-card-term">
            {word.entry.term}
          </h3>
          {category && <p className="text-xs text-muted-foreground">{category}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1.5 -mt-1.5 flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 space-y-3 text-[0.9375rem] leading-relaxed text-foreground/85">
        <ReactMarkdown>{definition}</ReactMarkdown>
        {/* A deeper note says more about Iqbal's use of the word than the entry does, so it takes its place. */}
        {word.note ? (
          <button type="button" onClick={() => onGoDeeper(word.note!.id)} className={LINK} data-testid="word-card-deeper">
            <span>Go deeper: {word.note.title}</span>
            <ArrowRight className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
          </button>
        ) : (
          use && (
            <>
              <button
                ref={toggleRef}
                type="button"
                aria-expanded={showUse}
                onClick={() => setShowUse((v) => !v)}
                className={`${LINK} scroll-mt-3`}
              >
                How Iqbal uses it
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showUse ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {showUse && <ReactMarkdown>{use}</ReactMarkdown>}
            </>
          )
        )}
        {word.map && (
          <p>
            <Link href={word.map.href} onClick={onLeave} className={LINK} data-testid="word-card-map">
              <Network className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
              On the map: {word.map.label}
            </Link>
          </p>
        )}
      </div>
    </>
  );
}

/** A short definition beside the tapped word, so that the reader does not leave the sentence. */
export function WordCard({ word, onClose, onGoDeeper, onLeave }: WordCardProps) {
  const titleId = useId();
  const anchorRef = useRef<HTMLElement | null>(null);
  if (word) anchorRef.current = word.anchor;

  return (
    <Popover open={word !== null} onOpenChange={(open) => !open && onClose()}>
      {word && (
        <>
          <PopoverAnchor virtualRef={anchorRef as React.RefObject<HTMLElement>} />
          <PopoverContent
            key={`${word.anchor.closest<HTMLElement>('[data-paragraph]')?.dataset.paragraph}|${word.entry.term}`}
            align="start"
            sideOffset={8}
            hideWhenDetached
            // Kept inside the reading area, clear of the layer switch.
            collisionBoundary={word.anchor.closest('[data-radix-scroll-area-viewport]')}
            collisionPadding={12}
            aria-labelledby={titleId}
            data-testid="word-card"
            className="max-h-[min(26rem,var(--radix-popover-content-available-height))] w-[min(23rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl p-4 font-sans shadow-xl"
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement).focus({ preventScroll: true });
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              // Closed from inside the card: back to the word. After a tap elsewhere the focus is already there.
              if (document.activeElement === document.body) word.anchor.focus({ preventScroll: true });
            }}
            // A tap on another word moves the card, and on the same word closes it; the word's own handler does both.
            onInteractOutside={(e) => {
              if ((e.target as Element).closest('[data-term]')) e.preventDefault();
            }}
          >
            <CardBody word={word} titleId={titleId} onClose={onClose} onGoDeeper={onGoDeeper} onLeave={onLeave} />
          </PopoverContent>
        </>
      )}
    </Popover>
  );
}
