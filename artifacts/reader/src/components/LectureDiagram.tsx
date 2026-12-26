import React from 'react';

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
    alt: 'Three ways of knowing — sense perception, intellect, and intuition — converging on religious experience',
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
    alt: 'What strengthens the ego — love, creative action, bearing tension — and what weakens it — dependence, fear, dissolving the self',
    caption: 'Khudi is built, or undone, by how a life is lived.',
  },
  5: {
    file: '08-spirit-of-muslim-culture.svg',
    alt: 'Speculation-first contrasted with observation-first: the Qur’anic inductive turn',
    caption: 'The inductive intellect: look first, then think. (Iqbal’s framing in this lecture.)',
  },
  6: {
    file: '06-ijtihad-cycle.svg',
    alt: 'The ijtihad cycle: enduring principles, fresh ijtihad, new conditions, and consensus, in a continuing loop',
    caption: 'Ijtihad is a cycle, not a timeline — Islam is built to move.',
  },
  7: {
    file: '09-is-religion-possible.svg',
    alt: 'Religion ascending from feeling alone and thought alone to a whole attitude that transforms the personality',
    caption: 'Religion as a whole attitude: feeling, thought and intuition together.',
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

function DiagramFigure({ spec }: { spec: DiagramSpec }) {
  const src = `${import.meta.env.BASE_URL}diagrams/${spec.file}`;
  return (
    <figure className="my-10">
      <img
        src={src}
        alt={spec.alt}
        width={1200}
        height={640}
        loading="lazy"
        className="w-full h-auto rounded-xl border border-border/50 bg-[#FAF6EF]"
      />
      <figcaption className="mt-3 text-center font-serif text-sm italic text-muted-foreground">
        {spec.caption}
      </figcaption>
    </figure>
  );
}

export function LectureDiagram({ id, slot }: { id: number; slot: 'opening' | 'closing' }) {
  const spec = (slot === 'opening' ? OPENING : CLOSING)[id];
  return spec ? <DiagramFigure spec={spec} /> : null;
}
