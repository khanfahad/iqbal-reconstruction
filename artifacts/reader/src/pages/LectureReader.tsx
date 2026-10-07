import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRoute, Link, useLocation } from 'wouter';
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react';
import { AnnotatedText } from '@/components/AnnotatedText';
import { ExplainPanel } from '@/components/ExplainPanel';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { annotateLecture } from '@/lib/annotate';
import { getLectureMeta, TOTAL_LECTURES, useLectureData } from '@/lib/lecture-data';
import { getTermCategory } from '@/lib/terms';
import {
  clearPosition,
  getLastPosition,
  savePosition,
  useFontLevel,
  usePageTitle,
  useTheme,
} from '@/lib/reader-prefs';

interface PanelState {
  open: boolean;
  heading: string;
  category: string;
  explanation: string | null;
  error: string | null;
}

const CLOSED_PANEL: PanelState = { open: false, heading: '', category: '', explanation: null, error: null };

const BOOK_TITLE = 'The Reconstruction of Religious Thought in Islam';

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <div className="p-6 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 font-serif mb-4">
        Lecture not found.
      </div>
      <Link href="/">
        <Button variant="outline">Return to Library</Button>
      </Link>
    </div>
  );
}

export function LectureReader() {
  const [, params] = useRoute('/lecture/:id');
  const [, setLocation] = useLocation();
  const rawId = params?.id ?? '';
  const lectureId = /^\d+$/.test(rawId) ? parseInt(rawId, 10) : null;
  const meta = lectureId !== null ? getLectureMeta(lectureId) : undefined;
  const isPreface = lectureId === 0;

  const state = useLectureData(meta ? lectureId : null);
  const [panel, setPanel] = useState<PanelState>(CLOSED_PANEL);
  const closePanel = useCallback(() => setPanel(CLOSED_PANEL), []);

  const { theme, toggle: toggleTheme } = useTheme();
  const font = useFontLevel();

  const viewportRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  const label = isPreface ? 'Preface' : `Lecture ${meta?.romanNumeral ?? ''}`;
  usePageTitle(meta ? `${label.replace(' ', ' ')}: ${isPreface ? 'Author’s Introduction' : meta.title} — ${BOOK_TITLE}` : BOOK_TITLE);

  const data = state.status === 'ready' ? state.data : null;
  const dataId = data?.id ?? null;

  const segments = useMemo(
    () => (data ? annotateLecture(data.body.paragraphs, data.termKeys) : []),
    [data],
  );

  // A new lecture starts with a clean panel.
  useEffect(() => {
    setPanel(CLOSED_PANEL);
  }, [lectureId]);

  // Land at the top of a lecture, or at the remembered place when arriving through "Continue reading".
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || dataId === null) return;
    const resuming = new URLSearchParams(window.location.search).has('resume');
    const saved = resuming ? getLastPosition() : null;
    const fraction = saved && saved.id === dataId ? saved.fraction : 0;
    viewport.scrollTop = fraction * viewport.scrollHeight;
    setProgress(fraction);
  }, [dataId]);

  // Track progress and remember the position.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || dataId === null) return;
    let frame = 0;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = viewport.scrollHeight - viewport.clientHeight;
        const fraction = max > 0 ? viewport.scrollTop / max : 0;
        setProgress(fraction);
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => savePosition(dataId, viewport.scrollTop / viewport.scrollHeight), 400);
      });
    };
    viewport.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(saveTimer);
      viewport.removeEventListener('scroll', onScroll);
    };
  }, [dataId]);

  const handleTermClick = useCallback(
    (key: string, text: string) => {
      if (!data) return;
      const entry = data.explanations[`${key}|${data.id}`] ?? data.explanations[`${key}|generic`];
      if (entry) {
        setPanel({ open: true, heading: entry.term, category: entry.category, explanation: entry.explanation, error: null });
      } else {
        setPanel({
          open: true,
          heading: text,
          category: getTermCategory(key) ?? 'philosophical_idea',
          explanation: null,
          error: 'No entry found for this term.',
        });
      }
    },
    [data],
  );

  const handleFootnoteClick = useCallback((num: string, footnoteText: string) => {
    setPanel({ open: true, heading: `Note ${num}`, category: 'footnote', explanation: footnoteText, error: null });
  }, []);

  const handleInterpretClick = useCallback(
    (paraIdx: number) => {
      const text = data?.interpretations[String(paraIdx)];
      setPanel({
        open: true,
        heading: 'Plain Reading',
        category: 'interpretation',
        explanation: text ?? 'No interpretation available for this passage.',
        error: null,
      });
    },
    [data],
  );

  const goTo = (id: number) => {
    clearPosition();
    setLocation(`/lecture/${id}`);
  };

  if (!meta || lectureId === null || state.status === 'error') return <NotFound />;

  const hasPrev = lectureId > 0;
  const hasNext = lectureId < TOTAL_LECTURES;
  const prevLabel = lectureId === 1 ? 'Preface' : `Lecture ${lectureId - 1}`;
  const nextLabel = isPreface ? 'Lecture I' : `Lecture ${lectureId + 1}`;
  const footnotes = data?.body.footnotes ?? {};

  return (
    <div
      className="h-screen flex flex-col bg-background overflow-hidden relative"
      style={{ ['--reader-font-size' as string]: font.fontSize }}
    >
      <header className="flex-none relative border-b border-border/40 bg-background/95 backdrop-blur z-10 px-4 py-3 flex items-center justify-between gap-2">
        <Link href="/">
          <Button
            variant="ghost"
            size="sm"
            className="font-serif text-muted-foreground hover:text-foreground"
            data-testid="nav-table-of-contents"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Table of Contents</span>
            <span className="sm:hidden">Contents</span>
          </Button>
        </Link>
        <div className="font-serif text-sm font-medium text-primary hidden md:block">{label}</div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="font-serif text-muted-foreground hover:text-foreground px-2"
            onClick={() => font.update(-1)}
            disabled={!font.canShrink}
            aria-label="Decrease text size"
            title="Decrease text size"
          >
            <span className="text-xs">A</span>
            <span className="sr-only">−</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="font-serif text-muted-foreground hover:text-foreground px-2"
            onClick={() => font.update(1)}
            disabled={!font.canGrow}
            aria-label="Increase text size"
            title="Increase text size"
          >
            <span className="text-base">A</span>
            <span className="sr-only">+</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
        <div
          className="absolute bottom-[-1px] left-0 h-0.5 w-full origin-left bg-primary/60"
          style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }}
          role="progressbar"
          aria-label="Reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        />
      </header>

      <ScrollArea className="flex-1 w-full" viewportRef={viewportRef}>
        <article className="max-w-2xl mx-auto px-6 py-12 md:py-20 lg:py-24">
          <header className="mb-16 text-center">
            <p className="text-sm font-serif font-semibold tracking-[0.2em] text-primary/70 uppercase mb-4">{label}</p>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground leading-tight">
              {isPreface ? 'Author’s Introduction' : meta.title}
            </h1>
            {!isPreface && meta.pageRange && (
              <p className="mt-4 text-sm text-muted-foreground font-serif italic">Pages {meta.pageRange}</p>
            )}
          </header>

          {state.status === 'loading' ? (
            <p className="text-center font-serif italic text-muted-foreground" role="status">
              Loading…
            </p>
          ) : (
            <div className="prose-container">
              {segments.map((segs, idx) => (
                <AnnotatedText
                  key={idx}
                  index={idx}
                  segments={segs}
                  footnotes={footnotes}
                  onTermClick={handleTermClick}
                  onFootnoteClick={handleFootnoteClick}
                  hasInterpretation={!!data?.interpretations[String(idx)]}
                  onInterpretClick={handleInterpretClick}
                />
              ))}
            </div>
          )}

          <nav className="mt-20 flex items-center justify-between border-t border-border/40 pt-8" aria-label="Lecture navigation">
            {hasPrev ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => goTo(lectureId - 1)}
                data-testid="nav-prev-lecture"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {prevLabel}
              </Button>
            ) : (
              <div />
            )}
            {hasNext ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => goTo(lectureId + 1)}
                data-testid="nav-next-lecture"
              >
                {nextLabel}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <div />
            )}
          </nav>
        </article>
      </ScrollArea>

      <ExplainPanel
        isOpen={panel.open}
        onClose={closePanel}
        isLoading={false}
        term={panel.heading}
        category={panel.category}
        explanation={panel.explanation}
        error={panel.error}
      />
    </div>
  );
}
