import { getLectureMeta } from '@/lib/lecture-data';

/**
 * Lectures and the map lead to each other, and a link between them carries the
 * way back: `from=<lecture>` for the reader's place in a lecture,
 * `from=<lecture>:<part>` for a deeper note in it, `map=<query>` for the map as
 * the reader left it.
 */
export interface WayBack {
  /** What it leads to, as in "Back to …". */
  to: string;
  href: string;
}

export function wayBack(search: string): WayBack | null {
  const query = new URLSearchParams(search);
  const map = query.get('map');
  if (map !== null) return { to: 'the map', href: map ? `/graph?${map}` : '/graph' };

  const from = /^(\d+)(?::([a-z0-9-]+))?$/.exec(query.get('from') ?? '');
  const meta = from ? getLectureMeta(Number(from[1])) : undefined;
  if (!from || !meta) return null;
  return {
    to: meta.id === 0 ? 'the Preface' : `Lecture ${meta.romanNumeral}`,
    href: `/lecture/${meta.id}?${from[2] ? `note=${from[2]}` : 'resume=1'}`,
  };
}
