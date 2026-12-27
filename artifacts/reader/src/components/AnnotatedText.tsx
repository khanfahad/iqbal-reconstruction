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
  '-mx-0.5 inline max-w-[calc(100%-2.5em)] cursor-pointer whitespace-normal rounded-sm px-0.5 text-start transition-colors hover:bg-primary/10 dark:hover:bg-primary/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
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

/**
 * The browser may end a line on either side of a button. What touches one stays with it all the same:
 * the comma after a word, the quotation mark before it, the number of a note after the last word.
 */
function keepTogether(segments: Segment[], button: (seg: Exclude<Segment, { kind: 'text' }>, i: number) => React.ReactNode) {
  const out: React.ReactNode[] = [];
  let group: React.ReactNode[] = [];
  const close = () => {
    if (group.length > 1) out.push(<span key={`group-${out.length}`} className="whitespace-nowrap">{group}</span>);
    else out.push(...group);
    group = [];
  };
  segments.forEach((seg, i) => {
    if (seg.kind !== 'text') {
      group.push(button(seg, i));
      return;
    }
    const start = group.length ? (/^[^\s–—-]*[–—-]?/.exec(seg.text)?.[0] ?? '') : '';
    if (start) group.push(start);
    if (start && start === seg.text) return;
    close();
    const rest = seg.text.slice(start.length);
    const end = i < segments.length - 1 ? (/[^\s–—-]*$/.exec(rest)?.[0] ?? '') : '';
    out.push(rest.slice(0, rest.length - end.length));
    if (end) group.push(end);
  });
  close();
  return out;
}

function AnnotatedTextImpl({ index, segments, footnotes, quiet, trailing, onTermClick, onFootnoteClick }: AnnotatedTextProps) {
  // One line break ends a line of verse; an empty line only begins a new paragraph within the passage.
  const isVerse = segments.some((s) => s.kind === 'text' && /(^|[^\n])\n(?!\n)/.test(s.text));
  const hasBreaks = segments.some((s) => s.kind === 'text' && s.text.includes('\n'));
  const quoted = isVerse || isQuotation(segments);

  return (
    <p
      data-paragraph={index}
      dir="auto"
      className={`mb-6 font-serif leading-relaxed text-foreground/90 last:mb-0 ${quoted ? 'border-l-2 border-primary/25 pl-5' : ''} ${isVerse ? 'italic' : ''} ${hasBreaks ? 'whitespace-pre-line' : ''}`}
      style={{ fontSize: 'var(--reader-font-size, 1.125rem)' }}
    >
      {keepTogether(segments, (seg, i) => {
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
