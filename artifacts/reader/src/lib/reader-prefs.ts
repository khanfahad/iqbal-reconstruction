import { useCallback, useEffect, useState } from 'react';
import { isLayer, type Layer } from '@/lib/layers';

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
    // With nothing stored, Number(null) would be 0: the smallest size, as if the reader had chosen it.
    const stored = Number(read('iqbal-font-level') || NaN);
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

/* ---------- layer ---------- */

function storedLayer(): Layer | null {
  const stored = read('iqbal-layer');
  if (isLayer(stored)) return stored;
  // Before there were layers, the only choice was explanations on or off.
  const explanations = read('iqbal-explanations');
  if (explanations === 'off') return 'text';
  return explanations === 'on' ? 'explained' : null;
}

/** The layer the reader last chose, or null if they have not chosen one. */
export function useLayerPref() {
  const [chosen, setChosen] = useState<Layer | null>(storedLayer);

  const choose = useCallback((layer: Layer) => {
    write('iqbal-layer', layer);
    setChosen(layer);
  }, []);

  return { chosen, choose };
}

/* ---------- reading position ---------- */

export interface ReadingPosition {
  id: number;
  /** How far through the lecture the reader was, 0–1 (shown as "% read"). */
  fraction: number;
  /** The paragraph the reader was at; the place to return to. */
  paragraph?: number;
  /** The part they were at instead, if they were reading the short version. */
  part?: string;
}

const POSITION_KEY = 'iqbal-reading-position';

/** The most recent place the reader was at. */
export function getLastPosition(): ReadingPosition | null {
  const raw = read(POSITION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ReadingPosition;
    if (Number.isInteger(parsed.id) && Number.isFinite(parsed.fraction)) return parsed;
  } catch {
    /* ignore corrupt value */
  }
  return null;
}

/** The same if they have begun that lecture and not finished it, which is when "Continue reading" is offered. */
export function getUnfinished(): ReadingPosition | null {
  const last = getLastPosition();
  return last && last.fraction > 0.01 && last.fraction < 0.97 ? last : null;
}

export function savePosition(position: ReadingPosition) {
  write(POSITION_KEY, JSON.stringify(position));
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
