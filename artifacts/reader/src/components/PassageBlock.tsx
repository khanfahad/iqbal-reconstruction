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
  /** Whether the explanation follows every passage, or the text is read on its own. */
  showExplanations: boolean;
  onTermClick: (key: string, anchor: HTMLElement) => void;
  onFootnoteClick: (num: string, text: string) => void;
}

function PassageBlockImpl({ passage, segments, footnotes, showExplanations, onTermClick, onFootnoteClick }: PassageBlockProps) {
  // In the text on its own, a single explanation can still be opened in place.
  const [openedHere, setOpenedHere] = useState(false);
  useEffect(() => setOpenedHere(false), [showExplanations]);

  const explanationId = useId();
  const { explanation } = passage;
  const visible = !!explanation && (showExplanations || openedHere);

  const explainButton = explanation && !showExplanations && (
    <button
      type="button"
      aria-expanded={openedHere}
      aria-controls={explanationId}
      aria-label={openedHere ? 'Hide the explanation' : 'Explain this passage'}
      onClick={() => setOpenedHere((v) => !v)}
      className="ml-2 inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-sm py-1 align-baseline font-sans text-xs font-medium not-italic leading-none text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {openedHere ? 'Hide' : 'Explain'}
      <ChevronDown className={`h-3 w-3 transition-transform ${openedHere ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  );

  const paragraphs = [];
  for (let i = passage.start; i <= passage.end; i++) {
    paragraphs.push(
      <AnnotatedText
        key={i}
        index={i}
        segments={segments[i]}
        footnotes={footnotes}
        quiet={!showExplanations}
        trailing={i === passage.end ? explainButton : undefined}
        onTermClick={onTermClick}
        onFootnoteClick={onFootnoteClick}
      />,
    );
  }

  return (
    <section data-passage={passage.end} className={showExplanations ? 'mb-12 md:mb-14' : 'mb-6'}>
      {paragraphs}

      {visible && (
        <div
          id={explanationId}
          role="note"
          aria-label="Explanation of the passage above"
          className={`rounded-r-md border-l-2 border-primary/50 bg-primary/[0.05] px-4 py-4 font-sans sm:px-5 dark:bg-primary/[0.08] ${showExplanations ? 'mt-6' : 'mt-3'}`}
          data-testid="passage-explanation"
        >
          <p className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">In plain words</p>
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
