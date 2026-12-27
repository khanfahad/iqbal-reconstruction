import React, { useRef } from 'react';
import { Maximize2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface DiagramSpec {
  file: string;
  alt: string;
  caption: string;
}

/** Diagram shown at the top of a lecture, just after its synopsis. */
const OPENING: Record<number, DiagramSpec> = {
  0: {
    file: '01-book-map.svg',
    alt: 'The seven lectures of the Reconstruction as a journey from knowing to whether religion is possible',
    caption: 'The Reconstruction at a glance: one question, seven lectures.',
  },
  1: {
    file: '02-ways-of-knowing.svg',
    alt: 'Three ways of knowing — sense perception, intellect, and intuition — converging on a complete vision of Reality',
    caption: 'Three ways of knowing: intuition completes reason, it does not replace it.',
  },
  2: {
    file: '07-philosophical-test.svg',
    alt: 'Matter, life and mind, the three levels of experience, all pointing to one creative, living Self',
    caption: 'The philosophical test: matter, life and mind, looked at closely, point the same way.',
  },
  3: {
    file: '04-ego-and-prayer.svg',
    alt: 'The human ego and God as Ultimate Ego, linked two-ways by prayer',
    caption: 'In prayer the ego does not dissolve — it deepens.',
  },
  4: {
    file: '05-khudi-strengthens-weakens.svg',
    alt: 'What strengthens the ego — respect for the self, creative action, daily prayer — and what weakens it — deeds that corrupt the soul, fatalism, mechanical routine',
    caption: 'Khudi is built, or undone, by how a life is lived.',
  },
  5: {
    file: '08-spirit-of-muslim-culture.svg',
    alt: 'Speculation-first contrasted with observation-first: the Qur’anic inductive turn',
    caption: 'The inductive intellect: look first, then think. (Iqbal’s framing in this lecture.)',
  },
  6: {
    file: '06-ijtihad-cycle.svg',
    alt: 'The ijtihad cycle: enduring principles, new conditions, fresh ijtihad, and consensus, in a continuing loop',
    caption: 'Ijtihad is a cycle, not a timeline — Islam is built to move.',
  },
  7: {
    file: '09-is-religion-possible.svg',
    alt: 'Religious life rising from faith through thought to discovery, and so to a free personality',
    caption: 'The three periods of religious life: faith, thought and discovery.',
  },
};

const TWO_KINDS_OF_TIME: DiagramSpec = {
  file: '03-serial-vs-pure-time.svg',
  alt: 'Serial clock time, as separate moments in a row, contrasted with pure duration as one flowing whole',
  caption: 'Two kinds of time: the same life, seen from outside or lived from inside.',
};

/** Second diagram, shown at the end of a lecture, before the navigation. Lecture I raises this one and Lecture II works it out. */
const CLOSING: Record<number, DiagramSpec> = {
  1: TWO_KINDS_OF_TIME,
  2: TWO_KINDS_OF_TIME,
};

/** The drawing, and the same one large: its labels are too small to read at the width of a phone. */
function DiagramFigure({ spec, className }: { spec: DiagramSpec; className?: string }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const image = {
    src: `${import.meta.env.BASE_URL}diagrams/${spec.file}`,
    alt: spec.alt,
    width: 1200,
    height: 640,
  };
  return (
    <Dialog>
      <figure className={cn('relative my-10', className)}>
        <img
          {...image}
          loading="lazy"
          className="h-auto w-full rounded-xl border border-border/50 bg-[#FAF6EF] dark:brightness-90"
        />
        <figcaption className="mt-3 text-center font-serif text-sm italic text-muted-foreground">
          {spec.caption}{' '}
          {/* The button reaches over the whole figure, so that the drawing itself can be tapped. */}
          <DialogTrigger
            ref={buttonRef}
            className="whitespace-nowrap font-sans font-medium not-italic text-primary outline-none after:absolute after:inset-0 after:cursor-zoom-in after:rounded-xl hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-4 focus-visible:after:ring-offset-background"
          >
            <Maximize2 className="mr-1 inline h-3.5 w-3.5 align-[-0.125em]" aria-hidden="true" />
            Enlarge
          </DialogTrigger>
        </figcaption>
      </figure>
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          buttonRef.current?.focus({ preventScroll: true });
        }}
        className="max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[78rem] grid-rows-[auto_minmax(0,1fr)] gap-3 rounded-lg p-3 sm:p-5"
      >
        <div className="pr-10">
          <DialogTitle className="font-serif text-base font-medium leading-snug tracking-normal">{spec.caption}</DialogTitle>
          <p className="mt-1 text-sm text-muted-foreground lg:hidden">Swipe or scroll sideways to see all of it.</p>
        </div>
        <div
          role="group"
          aria-label="Drawing"
          tabIndex={0}
          className="overflow-auto overscroll-contain rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img {...image} className="h-auto w-full min-w-[60rem] dark:brightness-90" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LectureDiagram({ id, slot, className }: { id: number; slot: 'opening' | 'closing'; className?: string }) {
  const spec = (slot === 'opening' ? OPENING : CLOSING)[id];
  return spec ? <DiagramFigure spec={spec} className={className} /> : null;
}
