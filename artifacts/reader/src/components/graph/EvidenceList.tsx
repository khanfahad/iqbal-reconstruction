import React, { useEffect, useState } from 'react';
import { Link, useSearch } from 'wouter';
import { loadLectureBody } from '@/lib/lecture-data';
import { ROMAN, type Evidence } from '@/lib/graph';

function clean(text: string) {
  return text.replace(/\[\^\d+\]/g, '');
}

/** The cited paragraphs, quoted verbatim from the reader's own lecture text, each linking back into the reader. */
export function EvidenceList({ evidence }: { evidence: Evidence[] }) {
  const search = useSearch();
  const [texts, setTexts] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const lectures = [...new Set(evidence.map((e) => e.lecture))];
    Promise.all(lectures.map((l) => loadLectureBody(l).then((b) => [l, b] as const))).then((bodies) => {
      if (cancelled) return;
      const map: Record<string, string> = {};
      for (const [l, b] of bodies) for (const e of evidence) if (e.lecture === l) map[`${l}:${e.paragraph}`] = clean(b.paragraphs[e.paragraph] ?? '');
      setTexts(map);
    });
    return () => {
      cancelled = true;
    };
  }, [evidence]);

  if (!evidence.length) return null;
  return (
    <div className="space-y-3" data-testid="evidence-list">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">In Iqbal’s words</p>
      {evidence.map((e) => {
        const key = `${e.lecture}:${e.paragraph}`;
        const text = texts[key];
        return (
          <blockquote key={key} className="border-l-2 border-primary/30 pl-3 font-serif text-sm leading-relaxed text-foreground/85">
            <p className="line-clamp-[12] whitespace-pre-line">{text ?? '…'}</p>
            <footer className="mt-1.5 font-sans text-xs text-foreground/70">
              Lecture {ROMAN[e.lecture]}, ¶{e.paragraph + 1} ·{' '}
              <Link href={`/lecture/${e.lecture}?p=${e.paragraph + 1}&map=${encodeURIComponent(search)}`} className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">
                Read in context
              </Link>
            </footer>
          </blockquote>
        );
      })}
    </div>
  );
}
