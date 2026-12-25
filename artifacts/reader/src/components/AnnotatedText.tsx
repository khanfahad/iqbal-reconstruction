import React from 'react';
import type { Segment } from '@/lib/annotate';

interface AnnotatedTextProps {
  /** Paragraph index within the lecture; used to find the reader's place again. */
  index: number;
  segments: Segment[];
  footnotes: Record<string, string>;
  /** Marks the tappable words with an underline only, for reading the text on its own. */
  quiet?: boolean;
  /** Set at the end of the paragraph, after the last word. */
  trailing?: React.ReactNode;
  onTermClick: (key: string, anchor: HTMLElement) => void;
  onFootnoteClick: (num: string, text: string) => void;
}

const TERM_CLASS =
  '-mx-0.5 inline cursor-pointer rounded-sm px-0.5 transition-colors hover:bg-primary/10 dark:hover:bg-primary/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const TERM_LOOK = 'border-b border-primary/30 text-primary hover:border-primary/60';
const QUIET_TERM_LOOK = 'underline decoration-foreground/55 decoration-dotted decoration-1 underline-offset-4 hover:text-primary';

const OPENING_QUOTE = /^[‘“"]/;
const CLOSING_QUOTE_OR_CITATION = /(?:[’”"]|\(\d+:\s?\d+(?:[-–]\d+)?\))[.,;]?$/;
/** A verse reference followed by Iqbal's own words: the paragraph is prose that contains a quotation. */
const PROSE_AFTER_CITATION = /\(\d+:\s?\d+(?:[-–]\d+)?\)[.,;]?\s+[A-Za-z]/;

/** A paragraph that is entirely something Iqbal quotes: a verse of the Qur'an, a line of poetry, another author. */
function isQuotation(segments: Segment[]): boolean {
  const text = segments
    .map((s) => (s.kind === 'note' ? '' : s.text))
    .join('')
    .trim();
  return OPENING_QUOTE.test(text) && CLOSING_QUOTE_OR_CITATION.test(text) && !PROSE_AFTER_CITATION.test(text);
}

function AnnotatedTextImpl({ index, segments, footnotes, quiet, trailing, onTermClick, onFootnoteClick }: AnnotatedTextProps) {
  const isVerse = segments.some((s) => s.kind === 'text' && s.text.includes('\n'));
  const quoted = isVerse || isQuotation(segments);

  return (
    <p
      data-paragraph={index}
      dir="auto"
      className={`mb-6 font-serif leading-relaxed text-foreground/90 last:mb-0 ${quoted ? 'border-l-2 border-primary/25 pl-5' : ''} ${isVerse ? 'whitespace-pre-line italic' : ''}`}
      style={{ fontSize: 'var(--reader-font-size, 1.125rem)' }}
    >
      {segments.map((seg, i) => {
        if (seg.kind === 'text') return <React.Fragment key={i}>{seg.text}</React.Fragment>;

        if (seg.kind === 'term') {
          return (
            <button
              key={i}
              type="button"
              aria-haspopup="dialog"
              data-term={seg.key}
              onClick={(e) => onTermClick(seg.key, e.currentTarget)}
              className={`${TERM_CLASS} ${quiet ? QUIET_TERM_LOOK : TERM_LOOK}`}
            >
              {seg.text}
            </button>
          );
        }

        const note = footnotes[seg.num];
        if (!note) {
          return (
            <sup key={i} className="ml-px select-none text-[0.65em] leading-none text-foreground/30">
              {seg.num}
            </sup>
          );
        }
        return (
          <sup key={i} className="ml-px text-[0.65em] leading-none">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Note ${seg.num}`}
              onClick={() => onFootnoteClick(seg.num, note)}
              className="cursor-pointer text-primary/60 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {seg.num}
            </button>
          </sup>
        );
      })}
      {trailing}
    </p>
  );
}

export const AnnotatedText = React.memo(AnnotatedTextImpl);
