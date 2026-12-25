import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { readingMinutes, type GuidePart, type PartPassages } from '@/lib/guide';

interface BriefViewProps {
  groups: PartPassages[];
  paragraphs: string[];
  openParts: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onClose: (id: string) => void;
  /** The full text of a part, shown under its short version when the reader opens it. */
  renderPart: (group: PartPassages) => React.ReactNode;
}

/** The button that opens a part; the focus returns to it when the part is closed from its foot. */
export const partButtonId = (id: string) => `open-${id}`;

function minutesFor({ passages }: PartPassages, part: GuidePart, paragraphs: string[]) {
  return readingMinutes([...paragraphs.slice(part.start, part.end + 1), ...passages.map((p) => p.explanation)]);
}

/** The lecture as a list of short parts, each of which opens into Iqbal's text where it stands. */
export function BriefView({ groups, paragraphs, openParts, onOpen, onClose, renderPart }: BriefViewProps) {
  return (
    <ol className="font-sans" data-testid="brief-view">
      {groups.map((group, i) => {
        const part = group.part!;
        const open = openParts.has(part.id);
        const bodyId = `part-${part.id}`;
        return (
          <li key={part.id} data-part={part.id} className="relative pb-11 last:pb-0">
            {i < groups.length - 1 && !open && (
              <span aria-hidden="true" className="absolute bottom-2 left-4 top-11 w-px bg-border" />
            )}
            <div className="relative pl-12 sm:pl-14">
              <span
                aria-hidden="true"
                className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border border-primary/35 text-sm font-semibold text-primary"
              >
                {i + 1}
              </span>
              <h2 className="pt-0.5 text-lg font-semibold leading-snug text-foreground sm:text-xl">{part.title}</h2>
              <p
                className="mt-2 leading-relaxed text-foreground/80"
                style={{ fontSize: 'calc(var(--reader-font-size, 1.125rem) * 0.925)' }}
              >
                {part.brief}
              </p>
              <button
                type="button"
                id={partButtonId(part.id)}
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => (open ? onClose(part.id) : onOpen(part.id))}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-sm py-1 text-sm font-medium text-primary transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {open ? 'Close this part' : 'Read this part in full'}
                {!open && (
                  <span className="font-normal text-muted-foreground">{minutesFor(group, part, paragraphs)} min</span>
                )}
                <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>

            {open && (
              <div id={bodyId} className="mt-6 border-t border-border pt-8 sm:ml-14">
                {renderPart(group)}
                <button
                  type="button"
                  onClick={() => onClose(part.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm py-1 text-sm font-medium text-primary transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Close part {i + 1}
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
