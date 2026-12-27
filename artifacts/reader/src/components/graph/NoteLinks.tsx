import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useSearch } from 'wouter';
import { ROMAN } from '@/lib/graph';
import { loadNotes, type NoteRef } from '@/lib/lecture-data';

/** Leads from the map to the deeper notes in the lectures that take up all of these entries. */
export function NoteLinks({ ids }: { ids: string[] }) {
  const search = useSearch();
  const [notes, setNotes] = useState<NoteRef[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadNotes().then((all) => !cancelled && setNotes(all));
    return () => {
      cancelled = true;
    };
  }, []);

  const found = notes.filter((note) => ids.every((id) => note.map.includes(id)));
  if (!found.length) return null;
  return (
    <div className="rounded-lg border border-primary/30 p-3.5" data-testid="note-links">
      <p className="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">Go deeper</p>
      <ul className="space-y-1.5">
        {found.map((note) => (
          <li key={`${note.lecture}:${note.part}`}>
            <Link
              href={`/lecture/${note.lecture}?note=${note.part}&map=${encodeURIComponent(search)}`}
              className="group inline-flex items-start gap-1.5 rounded-sm text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>
                {note.title} <span className="font-normal text-foreground/70">(Lecture&nbsp;{ROMAN[note.lecture]})</span>
              </span>
              <ArrowRight className="mt-0.5 h-4 w-4 flex-none text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
