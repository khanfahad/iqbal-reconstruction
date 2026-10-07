import { useCallback, useEffect, useState } from 'react';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode, blocked): preferences simply do not persist */
  }
}

/* ---------- theme ---------- */

type Theme = 'light' | 'dark';

function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  const toggle = useCallback(() => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    write('iqbal-theme', next);
    setTheme(next);
  }, []);

  return { theme, toggle };
}

/* ---------- font size ---------- */

export const FONT_SIZES = ['1rem', '1.125rem', '1.25rem', '1.4rem', '1.6rem'] as const;
const DEFAULT_FONT_LEVEL = 1;

export function useFontLevel() {
  const [level, setLevel] = useState<number>(() => {
    const stored = Number(read('iqbal-font-level'));
    return Number.isInteger(stored) && stored >= 0 && stored < FONT_SIZES.length ? stored : DEFAULT_FONT_LEVEL;
  });

  const update = useCallback((delta: number) => {
    setLevel((prev) => {
      const next = Math.min(FONT_SIZES.length - 1, Math.max(0, prev + delta));
      write('iqbal-font-level', String(next));
      return next;
    });
  }, []);

  return { level, fontSize: FONT_SIZES[level], canShrink: level > 0, canGrow: level < FONT_SIZES.length - 1, update };
}

/* ---------- reading position ---------- */

export interface ReadingPosition {
  id: number;
  fraction: number;
}

const POSITION_KEY = 'iqbal-reading-position';

/** The most recent place the reader was at, if it is worth resuming. */
export function getLastPosition(): ReadingPosition | null {
  const raw = read(POSITION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ReadingPosition;
    if (Number.isInteger(parsed.id) && parsed.fraction > 0.01 && parsed.fraction < 0.97) return parsed;
  } catch {
    /* ignore corrupt value */
  }
  return null;
}

export function savePosition(id: number, fraction: number) {
  write(POSITION_KEY, JSON.stringify({ id, fraction }));
}

export function clearPosition() {
  write(POSITION_KEY, null);
}

export function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
