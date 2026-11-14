import React, { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnnotatedText } from '@/components/AnnotatedText';
import type { Segment } from '@/lib/annotate';
import type { Passage } from '@/lib/passages';

interface PassageBlockProps {
  passage: Passage;
  /** Annotated paragraphs of the whole lecture; the passage picks out its own. */
  segments: Segment[][];
  footnotes: Record<string, string>;
  /** Reader's choice for the lecture: explanations under every passage, or the text on its own. */
  showExplanations: boolean;
  onTermClick: (key: string, text: string) => void;
  onFootnoteClick: (num: string, text: string) => void;
}

function PassageBlockImpl({ passage, segments, footnotes, showExplanations, onTermClick, onFootnoteClick }: PassageBlockProps) {
  // When explanations are switched off, a single one can still be opened in place.
  const [openedHere, setOpenedHere] = useState(false);
  useEffect(() => setOpenedHere(false), [showExplanations]);

  const explanationId = useId();
  const { explanation } = passage;
  const visible = !!explanation && (showExplanations || openedHere);

  const paragraphs = [];
  for (let i = passage.start; i <= passage.end; i++) {
    paragraphs.push(
      <AnnotatedText
        key={i}
        index={i}
        segments={segments[i]}
        footnotes={footnotes}
        onTermClick={onTermClick}
        onFootnoteClick={onFootnoteClick}
      />,
    );
  }

  return (
    <section data-passage={passage.end} className={showExplanations ? 'mb-12 md:mb-14' : 'mb-6'}>
      {paragraphs}

      {explanation && !showExplanations && (
        <button
          type="button"
          aria-expanded={openedHere}
          aria-controls={explanationId}
          onClick={() => setOpenedHere((v) => !v)}
          className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-sm font-sans text-xs font-medium text-primary/60 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {openedHere ? 'Hide explanation' : 'Explain this passage'}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openedHere ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}

      {visible && (
        <div
          id={explanationId}
          role="note"
          aria-label="Explanation of the passage above"
          className={`rounded-r-md border-l-2 border-primary/50 bg-primary/[0.05] px-4 py-4 font-sans sm:px-5 dark:bg-primary/[0.08] ${showExplanations ? 'mt-6' : 'mt-3'}`}
          data-testid="passage-explanation"
        >
          <p className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary/80">In plain words</p>
          {explanation.split(/\n{2,}/).map((block, i) => (
            <p
              key={i}
              className="mb-3 leading-relaxed text-foreground/80 last:mb-0"
              style={{ fontSize: 'calc(var(--reader-font-size, 1.125rem) * 0.9)' }}
            >
              {block}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

export const PassageBlock = React.memo(PassageBlockImpl);
