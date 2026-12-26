import React, { useId } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, ChevronDown, Network } from 'lucide-react';
import { comparisonOf, nodeById } from '@/lib/graph';
import { getLectureMeta } from '@/lib/lecture-data';
import type { DeeperNote as Note, GuidePart } from '@/lib/guide';

interface DeeperNoteProps {
  part: GuidePart & { deeper: Note };
  lectureId: number;
  open: boolean;
  /** Left out where the note is always open. */
  onToggle?: () => void;
}

const EYEBROW = 'text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary';
const CHIP =
  'inline-block rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Who Iqbal is answering in a part of a lecture, and what he is trying to
 * convey. It is an interpretation and says so, and it stands in a frame of its
 * own so that it is never mistaken for his words.
 */
export function DeeperNote({ part, lectureId, open, onToggle }: DeeperNoteProps) {
  const { deeper } = part;
  const bodyId = useId();
  const titleId = useId();
  const [, navigate] = useLocation();
  // Leave the note's own address behind, so that the Back button returns to it.
  const holdNote = () => navigate(`/lecture/${lectureId}?note=${part.id}`, { replace: true });
  const from = `from=${lectureId}:${part.id}`;
  const comparison = comparisonOf(deeper.map);

  const heading = (
    <>
      <span className="min-w-0">
        <span className={`mb-1 block ${EYEBROW}`}>{onToggle && !open ? 'Go deeper' : 'Deeper'}</span>
        <span id={titleId} className="block font-serif text-xl font-semibold leading-snug text-foreground">
          {deeper.title}
        </span>
        {!open && (
          <span className="mt-1 block text-sm leading-relaxed text-foreground/70">
            Who he is answering here, and what he is trying to convey
          </span>
        )}
      </span>
      {onToggle && (
        <ChevronDown
          className={`mt-1 h-5 w-5 flex-none text-primary transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      )}
    </>
  );

  return (
    <section
      data-note={part.id}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="mb-14 mt-10 overflow-hidden rounded-xl border border-primary/30 bg-card font-sans outline-none"
      data-testid="deeper-note"
    >
      <h3>
        {onToggle ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
            className={`flex w-full cursor-pointer items-start justify-between gap-4 px-5 pt-5 text-left transition-colors hover:bg-primary/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-7 ${open ? 'pb-2' : 'pb-5'}`}
          >
            {heading}
          </button>
        ) : (
          <span className="block px-5 pb-2 pt-5 sm:px-7">{heading}</span>
        )}
      </h3>

      {open && (
        <div id={bodyId} className="px-5 pb-6 sm:px-7">
          <p className="border-b border-border pb-5 text-sm leading-relaxed text-foreground/70">
            This is an interpretation, not Iqbal’s own words.
            {!deeper.reviewed && ' It is a draft that no scholar has checked yet.'}
          </p>

          <dl className="mt-5 space-y-5">
            {deeper.points.map((point) => (
              <div key={point.label}>
                <dt className="mb-1 text-sm font-semibold text-primary">{point.label}</dt>
                <dd className="text-[0.975rem] leading-relaxed text-foreground/85">{point.text}</dd>
              </div>
            ))}
          </dl>

          <h4 className="mb-1 mt-8 text-sm font-semibold text-primary">{deeper.returnsTitle}</h4>
          <ul className="divide-y divide-border">
            {deeper.returns.map((place) => (
              <li key={`${place.lecture}-${place.paragraph}`} className="py-3.5 last:pb-0">
                <Link
                  href={`/lecture/${place.lecture}?p=${place.paragraph + 1}&${from}`}
                  onClick={holdNote}
                  className="group block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                    Lecture {getLectureMeta(place.lecture)?.romanNumeral}
                    <ArrowRight className="h-3.5 w-3.5 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                  <span className="mt-0.5 block text-[0.975rem] leading-relaxed text-foreground/85">{place.text}</span>
                </Link>
              </li>
            ))}
          </ul>

          <h4 className="mb-1 mt-8 flex items-center gap-2 text-sm font-semibold text-primary">
            <Network className="h-4 w-4" aria-hidden="true" />
            On the map
          </h4>
          <p className="mb-3 text-[0.975rem] leading-relaxed text-foreground/85">
            Follow each of these through all seven lectures.
          </p>
          <ul className="flex flex-wrap gap-2" data-testid="note-map-links">
            {deeper.map.map((id) => (
              <li key={id}>
                <Link href={`/graph?node=${id}&${from}`} onClick={holdNote} className={CHIP}>
                  {nodeById.get(id)?.label}
                </Link>
              </li>
            ))}
            {comparison && (
              <li>
                <Link href={`/graph?tab=compare&a=${comparison.a}&b=${comparison.b}&${from}`} onClick={holdNote} className={CHIP}>
                  Compare {nodeById.get(comparison.a)?.label} and {nodeById.get(comparison.b)?.label}
                </Link>
              </li>
            )}
          </ul>

          <p className="mt-8 border-t border-border pt-4 text-xs leading-relaxed text-foreground/70">
            {deeper.sources.length > 1 ? 'Sources: ' : 'Source: '}
            {deeper.sources.map((source, i) => (
              <React.Fragment key={source.url}>
                {i > 0 && '; '}
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-primary/40 underline-offset-2 transition-colors hover:text-primary"
                >
                  {source.label}
                </a>
              </React.Fragment>
            ))}
          </p>
        </div>
      )}
    </section>
  );
}
