import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRoute, Link, useLocation, useSearch } from 'wouter';
import { ArrowLeft, ArrowRight, Moon, Network, Sun } from 'lucide-react';
import { BottomNotice, type Notice } from '@/components/BottomNotice';
import { BriefView, partButtonId } from '@/components/BriefView';
import { DeeperNote } from '@/components/DeeperNote';
import { ExplainPanel } from '@/components/ExplainPanel';
import { LayerIntro } from '@/components/LayerIntro';
import { LayerSwitch } from '@/components/LayerSwitch';
import { LectureDiagram } from '@/components/LectureDiagram';
import { PassageBlock } from '@/components/PassageBlock';
import { WordCard, type OpenWord } from '@/components/WordCard';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { annotateLecture } from '@/lib/annotate';
import { nodeForTerm } from '@/lib/graph';
import { groupByPart, partOfParagraph, type GuidePart, type PartPassages } from '@/lib/guide';
import { layersOf, pickLayer, type Layer } from '@/lib/layers';
import { getLectureMeta, TOTAL_LECTURES, useLectureData, type LectureData } from '@/lib/lecture-data';
import { buildPassages } from '@/lib/passages';
import { goAgainOnceSet, goToPlace, partInView, placeInBrief, placeInText, shareRead, type Place } from '@/lib/place';
import {
  clearPosition,
  getLastPosition,
  savePosition,
  useFontLevel,
  useLayerPref,
  usePageTitle,
  useTheme,
} from '@/lib/reader-prefs';
import { wayBack } from '@/lib/way-back';

interface PanelState {
  open: boolean;
  heading: string;
  text: string | null;
}

const CLOSED_PANEL: PanelState = { open: false, heading: '', text: null };
const NONE: ReadonlySet<string> = new Set();

const BOOK_TITLE = 'The Reconstruction of Religious Thought in Islam';

/** "Preface" or, kept on one line, "Lecture IV". */
function labelOf(id: number): string {
  return id === 0 ? 'Preface' : `Lecture\u00a0${getLectureMeta(id)?.romanNumeral ?? ''}`;
}

function without(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  return new Set([...set].filter((other) => other !== id));
}

/** The place named in the address: `?p=<paragraph>` (counted from 1), `?note=<part>` or, for wherever the reader was last, `?resume=1`. */
function placeFromAddress(search: string, data: LectureData): Place | null {
  const query = new URLSearchParams(search);
  const paragraph = Number(query.get('p'));
  if (Number.isInteger(paragraph) && paragraph >= 1 && paragraph <= data.body.paragraphs.length) {
    return { kind: 'paragraph', index: paragraph - 1, offset: 48, flash: true };
  }
  const note = query.get('note');
  if (note && data.guide?.parts.some((part) => part.id === note && part.deeper)) return { kind: 'note', id: note };

  const saved = query.has('resume') ? getLastPosition() : null;
  if (!saved || saved.id !== data.id) return null;
  if (saved.paragraph !== undefined) return { kind: 'paragraph', index: saved.paragraph };
  if (saved.part && data.guide?.parts.some((part) => part.id === saved.part)) return { kind: 'part', id: saved.part };
  return { kind: 'fraction', value: saved.fraction };
}

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <h1 className="p-6 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 font-serif mb-4">
        Lecture not found.
      </h1>
      <Link href="/">
        <Button variant="outline">Return to Library</Button>
      </Link>
    </div>
  );
}

export function LectureReader() {
  const [, params] = useRoute('/lecture/:id');
  const [, navigate] = useLocation();
  const search = useSearch();
  const rawId = params?.id ?? '';
  const lectureId = /^\d+$/.test(rawId) ? parseInt(rawId, 10) : null;
  const meta = lectureId !== null ? getLectureMeta(lectureId) : undefined;
  const isPreface = lectureId === 0;

  const state = useLectureData(meta ? lectureId : null);
  // For a moment after moving to another lecture, `state` still holds the previous one.
  const data = state.status === 'ready' && state.data.id === lectureId ? state.data : null;
  const dataId = data?.id ?? null;
  const guide = data?.guide ?? null;

  const { chosen, choose } = useLayerPref();
  const layers = useMemo(() => (data ? layersOf(data) : []), [data]);
  const layer = data ? pickLayer(chosen, layers) : null;

  const [panel, setPanel] = useState<PanelState>(CLOSED_PANEL);
  const closePanel = useCallback(() => setPanel((prev) => ({ ...prev, open: false })), []);
  const [word, setWord] = useState<OpenWord | null>(null);
  const closeWord = useCallback(() => setWord(null), []);
  const [notice, setNotice] = useState<Notice | null>(null);

  // What the reader has opened in place, by part: the text in the short version, and deeper notes.
  const [openParts, setOpenParts] = useState(NONE);
  const [openNotes, setOpenNotes] = useState(NONE);

  const { theme, toggle: toggleTheme } = useTheme();
  const font = useFontLevel();

  const viewportRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  const label = labelOf(lectureId ?? 0);
  const pageName =
    !meta || state.status === 'error'
      ? 'Lecture not found'
      : `${label.replace('\u00a0', ' ')}: ${isPreface ? 'Author’s Introduction' : meta.title}`;
  usePageTitle(`${pageName} — ${BOOK_TITLE}`);

  const segments = useMemo(
    () => (data ? annotateLecture(data.body.paragraphs, data.termKeys, data.guide?.parts.map((part) => part.start)) : []),
    [data],
  );
  const groups = useMemo(
    () => (data ? groupByPart(buildPassages(data.body.paragraphs.length, data.interpretations), data.guide) : []),
    [data],
  );

  /* ---------- the reader's place ---------- */

  const currentPlace = useCallback((): Place => {
    const viewport = viewportRef.current;
    if (!viewport) return { kind: 'start' };
    return layer === 'brief' ? placeInBrief(viewport) : placeInText(viewport);
  }, [layer]);

  // Whatever changes the page sets the place the reader should be at once it is redrawn.
  const pendingPlace = useRef<Place | null>(null);
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const place = pendingPlace.current;
    if (!viewport || !place || !goToPlace(viewport, place)) return;
    pendingPlace.current = null;
    goAgainOnceSet(viewport, place);
    setProgress(shareRead(viewport));
  });

  /** Takes the reader to a place, opening the part or note that holds it. */
  const takeTo = useCallback(
    (place: Place) => {
      pendingPlace.current = place;
      const partId =
        place.kind === 'paragraph' ? partOfParagraph(guide, place.index)?.id : place.kind === 'note' ? place.id : null;
      setOpenParts((open) => new Set(partId ? [...open, partId] : open));
      if (place.kind === 'note') setOpenNotes((open) => new Set([...open, place.id]));
    },
    [guide],
  );

  /** The same within the lecture, with a way back to where the reader was. */
  const jumpToNote = (partId: string) => {
    const back = currentPlace();
    setWord(null);
    takeTo({ kind: 'note', id: partId });
    setNotice(
      back.kind === 'start'
        ? null
        : {
            action: 'Back to where you were',
            run: () => {
              setNotice(null);
              takeTo(back);
            },
            lasts: 4,
          },
    );
  };

  // Arriving in a lecture: at the place named in the address, or at the top.
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !data) return;
    setPanel(CLOSED_PANEL);
    setWord(null);
    setOpenParts(NONE);
    setOpenNotes(NONE);
    const back = wayBack(search);
    setNotice(back && { action: `Back to ${back.to}`, run: () => navigate(back.href), lasts: 4 });
    const place = placeFromAddress(search, data);
    if (place) {
      takeTo(place);
    } else {
      viewport.scrollTop = 0;
      setProgress(0);
    }
  }, [data, search, navigate, takeTo]);

  // An offer made at the foot of the page lapses once the reader has read on past it.
  const offeredAt = useRef(0);
  useLayoutEffect(() => {
    offeredAt.current = viewportRef.current?.scrollTop ?? 0;
  }, [notice]);

  const rememberPlace = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport || dataId === null) return;
    const place = currentPlace();
    savePosition({
      id: dataId,
      fraction: shareRead(viewport),
      paragraph: place.kind === 'paragraph' ? place.index : undefined,
      part: place.kind === 'part' ? place.id : undefined,
    });
  }, [dataId, currentPlace]);

  /** Before a link out of the lecture is followed: leaves an address behind that brings the Back button to this place. */
  const holdPlace = () => {
    rememberPlace();
    navigate(`/lecture/${lectureId}?resume=1`, { replace: true });
  };

  // Track progress and remember the position.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || dataId === null) return;
    let frame = 0;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setProgress(shareRead(viewport));
        const scrolled = Math.abs(viewport.scrollTop - offeredAt.current) / viewport.clientHeight;
        setNotice((offer) => (offer && scrolled > offer.lasts ? null : offer));
        clearTimeout(saveTimer);
        saveTimer = setTimeout(rememberPlace, 400);
      });
    };
    viewport.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(saveTimer);
      viewport.removeEventListener('scroll', onScroll);
    };
  }, [dataId, rememberPlace]);

  /* ---------- layers ---------- */

  const changeLayer = (next: Layer) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const place = currentPlace();
    const partId = place.kind === 'start' ? undefined : partInView(viewport);
    const part = guide?.parts.find((p) => p.id === partId);
    setWord(null);
    setOpenParts(NONE);
    setOpenNotes(NONE);
    setNotice(next === 'deeper' && part && !part.deeper ? noteElsewhere(part) : null);
    // The short version is made of parts, so that is where a place in the text is found again.
    pendingPlace.current = next === 'brief' && part ? { kind: 'part', id: part.id } : place;
    choose(next);
  };

  /** For a reader who asks for the deeper layer in a part that has no note: where the closest one is. */
  const noteElsewhere = (here: GuidePart): Notice => {
    const parts = guide!.parts;
    const distance = (part: GuidePart) => Math.abs(parts.indexOf(part) - parts.indexOf(here));
    const closest = parts.filter((part) => part.deeper).sort((a, b) => distance(a) - distance(b))[0];
    return {
      text: 'There is no deeper note on this part yet.',
      action: `Go to the one in part ${parts.indexOf(closest) + 1}`,
      run: () => jumpToNote(closest.id),
      lasts: 1,
    };
  };

  const openPart = (id: string) => setOpenParts((open) => new Set([...open, id]));
  const closePart = (id: string) => {
    const viewport = viewportRef.current;
    const top = viewport?.querySelector(`[data-part="${id}"]`)?.getBoundingClientRect().top;
    // Closed from its foot: the short version is somewhere above, so bring the reader back to it.
    if (viewport && top !== undefined && top < viewport.getBoundingClientRect().top) pendingPlace.current = { kind: 'part', id };
    setOpenParts((open) => without(open, id));
    setOpenNotes((open) => without(open, id));
    document.getElementById(partButtonId(id))?.focus({ preventScroll: true });
  };
  const toggleNote = (id: string) => setOpenNotes((open) => (open.has(id) ? without(open, id) : new Set([...open, id])));

  /* ---------- words and notes ---------- */

  const handleTermClick = useCallback(
    (key: string, anchor: HTMLElement) => {
      const entry = data?.explanations[`${key}|${data.id}`] ?? data?.explanations[`${key}|generic`];
      if (!entry) return;
      // The note on the part the word is in comes before one from elsewhere in the lecture.
      const here = partOfParagraph(guide, Number(anchor.closest<HTMLElement>('[data-paragraph]')?.dataset.paragraph));
      const part = [here, ...(guide?.parts ?? [])].find((p) => p?.deeper?.terms.includes(key));
      const note = part?.deeper ? { id: part.id, title: part.deeper.title } : null;
      const node = nodeForTerm(key);
      const map = node ? { label: node.label, href: `/graph?node=${node.id}&from=${data!.id}` } : null;
      setWord((open) => (open?.anchor === anchor ? null : { anchor, entry, note, map }));
    },
    [data, guide],
  );

  const handleFootnoteClick = useCallback((num: string, text: string) => {
    setPanel({ open: true, heading: `Note ${num}`, text });
  }, []);

  const openLecture = (id: number) => {
    clearPosition();
    navigate(`/lecture/${id}`);
  };

  if (!meta || lectureId === null || state.status === 'error') return <NotFound />;

  const hasPrev = lectureId > 0;
  const hasNext = lectureId < TOTAL_LECTURES;
  const mapHref = `/graph?${isPreface ? '' : `lecture=${lectureId}&`}from=${lectureId}`;

  /** The passages of a part, or of a whole undivided lecture, and the deeper note that closes them. */
  const renderPassages = ({ part, passages }: PartPassages) => {
    const noteOpen = part !== null && (layer === 'deeper' || openNotes.has(part.id));
    return (
      <>
        {passages.map((passage) => (
          <PassageBlock
            key={passage.end}
            passage={passage}
            segments={segments}
            footnotes={data?.body.footnotes ?? {}}
            showExplanations={layer !== 'text'}
            onTermClick={handleTermClick}
            onFootnoteClick={handleFootnoteClick}
          />
        ))}
        {/* The text on its own does not offer the note, but a word card can lead there. */}
        {part?.deeper && (layer !== 'text' || noteOpen) && (
          <DeeperNote
            part={{ ...part, deeper: part.deeper }}
            lectureId={lectureId}
            open={noteOpen}
            onToggle={layer === 'deeper' ? undefined : () => toggleNote(part.id)}
          />
        )}
      </>
    );
  };

  return (
    <div
      className="h-dvh flex flex-col bg-background overflow-hidden relative"
      style={{ ['--reader-font-size' as string]: font.fontSize }}
    >
      <header className="flex-none relative z-10 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 border-b border-border/40 bg-background/95 px-3 py-2 backdrop-blur sm:px-4 md:grid-cols-[1fr_auto_1fr] md:py-2.5">
        <div className="flex min-w-0 items-center">
          <Link href="/">
            <Button
              variant="ghost"
              size="sm"
              className="px-2 font-serif text-muted-foreground hover:text-foreground"
              data-testid="nav-table-of-contents"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              <span className="hidden lg:inline">Table of Contents</span>
              <span className="max-[359px]:sr-only lg:hidden">Contents</span>
            </Button>
          </Link>
          <span className="ml-1 truncate border-l border-border pl-3 font-serif text-sm font-medium text-primary">{label}</span>
        </div>
        <div className="order-last col-span-2 min-h-10 md:order-none md:col-span-1 md:min-h-9">
          {layer && <LayerSwitch layers={layers} value={layer} onChange={changeLayer} />}
        </div>
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="sm" asChild className="px-2 font-serif text-muted-foreground hover:text-foreground">
            <Link
              href={mapHref}
              onClick={holdPlace}
              aria-label={isPreface ? 'Open the map of people and ideas' : 'Open this lecture on the map of people and ideas'}
              title="Map of people and ideas"
              data-testid="nav-concept-graph"
            >
              <Network className="h-4 w-4" />
              <span className="ml-1.5 hidden lg:inline">Map</span>
            </Link>
          </Button>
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
        <main className="max-w-2xl mx-auto px-6 py-12 md:py-20 lg:py-24">
          <header className="mb-12 text-center">
            <p className="text-sm font-serif font-semibold tracking-[0.2em] text-primary uppercase mb-4">{label}</p>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground leading-tight">
              {isPreface ? 'Author’s Introduction' : meta.title}
            </h1>
            {layer && <LayerIntro layer={layer} guide={guide} onOpenNote={jumpToNote} mapHref={mapHref} onLeave={holdPlace} />}
            {/* The short version sums the lecture up itself, and starts at once with its first part. */}
            {layer && layer !== 'brief' && (
              <p className="mx-auto mt-8 max-w-xl border-b border-border/60 pb-8 text-left font-sans text-[0.95rem] leading-relaxed text-foreground/75">
                <span className="mb-1.5 block text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">
                  {isPreface ? 'In this preface' : 'In this lecture'}
                </span>
                {meta.synopsis}
              </p>
            )}
          </header>

          {data && layer !== 'brief' && <LectureDiagram id={lectureId} slot="opening" />}

          {!data ? (
            <p className="text-center font-serif italic text-muted-foreground" role="status">
              Loading…
            </p>
          ) : layer === 'brief' ? (
            <BriefView
              groups={groups}
              paragraphs={data.body.paragraphs}
              openParts={openParts}
              onOpen={openPart}
              onClose={closePart}
              renderPart={renderPassages}
            />
          ) : (
            <div className="prose-container">
              {groups.map((group, i) =>
                group.part ? (
                  <section key={group.part.id} data-part={group.part.id}>
                    {layer !== 'text' && (
                      <header className="mb-8 mt-4 border-t border-border pt-8 font-sans">
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          Part {i + 1} of {groups.length}
                        </p>
                        <h2 className="text-xl font-semibold leading-snug text-foreground">{group.part.title}</h2>
                      </header>
                    )}
                    {renderPassages(group)}
                  </section>
                ) : (
                  <React.Fragment key="all">{renderPassages(group)}</React.Fragment>
                ),
              )}
            </div>
          )}

          {/* In the short version the pictures come after the parts. */}
          {layer === 'brief' && <LectureDiagram id={lectureId} slot="opening" />}
          {data && <LectureDiagram id={lectureId} slot="closing" />}

          <nav className="mt-20 flex items-center justify-between border-t border-border/40 pt-8" aria-label="Lecture navigation">
            {hasPrev ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => openLecture(lectureId - 1)}
                data-testid="nav-prev-lecture"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {labelOf(lectureId - 1)}
              </Button>
            ) : (
              <div />
            )}
            {hasNext ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => openLecture(lectureId + 1)}
                data-testid="nav-next-lecture"
              >
                {labelOf(lectureId + 1)}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <div />
            )}
          </nav>
        </main>
      </ScrollArea>

      <BottomNotice notice={notice} onDismiss={() => setNotice(null)} />

      <WordCard word={word} onClose={closeWord} onGoDeeper={jumpToNote} onLeave={holdPlace} />

      <ExplainPanel
        isOpen={panel.open}
        onClose={closePanel}
        isLoading={false}
        term={panel.heading}
        category="footnote"
        explanation={panel.text}
      />
    </div>
  );
}
