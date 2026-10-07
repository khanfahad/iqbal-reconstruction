import React from 'react';
import { BookOpen } from 'lucide-react';
import type { Segment } from '@/lib/annotate';

interface AnnotatedTextProps {
  segments: Segment[];
  footnotes: Record<string, string>;
  onTermClick: (key: string, text: string) => void;
  onFootnoteClick: (num: string, text: string) => void;
  /** Paragraph index, passed back to `onInterpretClick` (keeps the handler stable so memoisation works). */
  index: number;
  hasInterpretation: boolean;
  onInterpretClick: (index: number) => void;
}

const TERM_CLASS =
  'inline cursor-pointer rounded-sm border-b border-primary/30 px-0.5 text-primary transition-colors hover:border-primary/60 hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

function AnnotatedTextImpl({ segments, footnotes, onTermClick, onFootnoteClick, index, hasInterpretation, onInterpretClick }: AnnotatedTextProps) {
  const isVerse = segments.some((s) => s.kind === 'text' && s.text.includes('\n'));

  return (
    <p
      className={`group mb-6 font-serif leading-relaxed text-foreground/90 ${isVerse ? 'whitespace-pre-line border-l-2 border-primary/20 pl-5 italic' : ''}`}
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
              onClick={() => onTermClick(seg.key, seg.text)}
              className={TERM_CLASS}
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
      {hasInterpretation && (
        <button
          type="button"
          onClick={() => onInterpretClick(index)}
          title="Simplify this passage"
          aria-label="Simplify this passage"
          aria-haspopup="dialog"
          className="ml-2 inline-flex cursor-pointer items-center rounded align-middle text-primary opacity-40 transition-opacity hover:!opacity-100 focus:opacity-100 group-hover:opacity-60"
        >
          <BookOpen className="h-3.5 w-3.5" />
        </button>
      )}
    </p>
  );
}

export const AnnotatedText = React.memo(AnnotatedTextImpl);
