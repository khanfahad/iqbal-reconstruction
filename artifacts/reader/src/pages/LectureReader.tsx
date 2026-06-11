import React, { useState } from 'react';
import { useRoute, Link, useLocation } from 'wouter';
import {
  useGetLecture,
  getGetLectureQueryKey,
  useExplainTerm
} from '@workspace/api-client-react';
import { getTermCategory } from '@/lib/terms';
import { AnnotatedText } from '@/components/AnnotatedText';
import { ExplainPanel } from '@/components/ExplainPanel';
import { useInterpret } from '@/lib/useInterpret';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

const TOTAL_LECTURES = 7;

interface PanelState {
  open: boolean;
  heading: string;
  category: string;
  explanation: string | null;
  isLoading: boolean;
  error: string | null;
}

const CLOSED_PANEL: PanelState = {
  open: false,
  heading: '',
  category: '',
  explanation: null,
  isLoading: false,
  error: null,
};

export function LectureReader() {
  const [, params] = useRoute('/lecture/:id');
  const [, setLocation] = useLocation();
  const lectureId = params?.id !== undefined ? parseInt(params.id, 10) : null;
  const isPreface = lectureId === 0;

  const { data: lecture, isLoading: isLoadingLecture, error: lectureError } = useGetLecture(
    lectureId ?? 0,
    {
      query: {
        enabled: lectureId !== null && !isNaN(lectureId as number),
        queryKey: getGetLectureQueryKey(lectureId ?? 0)
      }
    }
  );

  const explainMutation = useExplainTerm();
  const interpretMutation = useInterpret();

  const [panel, setPanel] = useState<PanelState>(CLOSED_PANEL);

  const handleTermClick = (term: string, context: string) => {
    const category = getTermCategory(term) ?? 'philosophical_idea';
    setPanel({ open: true, heading: term, category, explanation: null, isLoading: true, error: null });
    explainMutation.mutate(
      { data: { term, context, lectureId: lectureId ?? 0, category } },
      {
        onSuccess: (data) =>
          setPanel((p) => ({ ...p, explanation: data.explanation, category: data.category, isLoading: false })),
        onError: () =>
          setPanel((p) => ({ ...p, isLoading: false, error: 'Could not generate explanation.' })),
      }
    );
  };

  const handleFootnoteClick = (num: string, footnoteText: string) => {
    setPanel({
      open: true,
      heading: `Note\u00a0${num}`,
      category: 'footnote',
      explanation: footnoteText,
      isLoading: false,
      error: null,
    });
  };

  const handleInterpretClick = (paragraphText: string) => {
    setPanel({ open: true, heading: 'Plain Reading', category: 'interpretation', explanation: null, isLoading: true, error: null });
    interpretMutation.mutate(
      { paragraph: paragraphText, lectureTitle: lecture?.title ?? '', lectureId: lectureId ?? 0 },
      {
        onSuccess: (data) =>
          setPanel((p) => ({ ...p, explanation: data.interpretation, isLoading: false })),
        onError: () =>
          setPanel((p) => ({ ...p, isLoading: false, error: 'Could not generate interpretation.' })),
      }
    );
  };

  const hasPrev = lectureId !== null && lectureId > 0;
  const hasNext = lectureId !== null && lectureId < TOTAL_LECTURES;

  const prevLabel = lectureId === 1 ? 'Preface' : `Lecture\u00a0${(lectureId ?? 1) - 1}`;
  const nextLabel = isPreface ? 'Lecture\u00a0I' : `Lecture\u00a0${(lectureId ?? 0) + 1}`;

  if (isLoadingLecture) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (lectureError || !lecture) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
        <div className="p-6 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 font-serif mb-4">
          Failed to load the lecture.
        </div>
        <Link href="/">
          <Button variant="outline">Return to Library</Button>
        </Link>
      </div>
    );
  }

  const footnotes = lecture.footnotes ?? {};

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden relative">
      <header className="flex-none border-b border-border/40 bg-background/95 backdrop-blur z-10 px-4 py-3 flex items-center justify-between">
        <Link href="/">
          <Button
            variant="ghost"
            size="sm"
            className="font-serif text-muted-foreground hover:text-foreground"
            data-testid="nav-table-of-contents"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Table of Contents
          </Button>
        </Link>
        <div className="font-serif text-sm font-medium text-primary hidden md:block">
          {isPreface ? 'Preface' : `Lecture\u00a0${lecture.romanNumeral}`}
        </div>
        <div className="w-[140px]" />
      </header>

      <ScrollArea className="flex-1 w-full">
        <article className="max-w-2xl mx-auto px-6 py-12 md:py-20 lg:py-24">
          <header className="mb-16 text-center">
            <p className="text-sm font-serif font-semibold tracking-[0.2em] text-primary/70 uppercase mb-4">
              {isPreface ? 'Preface' : `Lecture\u00a0${lecture.romanNumeral}`}
            </p>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground leading-tight">
              {isPreface ? "Author\u2019s Introduction" : lecture.title}
            </h1>
            {!isPreface && lecture.pageRange && (
              <p className="mt-4 text-sm text-muted-foreground font-serif italic">
                Pages {lecture.pageRange}
              </p>
            )}
          </header>

          <div className="prose-container">
            {lecture.paragraphs.map((paragraph, idx) => (
              <AnnotatedText
                key={idx}
                text={paragraph}
                footnotes={footnotes}
                onTermClick={handleTermClick}
                onFootnoteClick={handleFootnoteClick}
                onInterpretClick={handleInterpretClick}
              />
            ))}
          </div>

          <nav className="mt-20 flex items-center justify-between border-t border-border/40 pt-8" aria-label="Lecture navigation">
            {hasPrev ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => setLocation(`/lecture/${(lectureId ?? 1) - 1}`)}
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
                onClick={() => setLocation(`/lecture/${(lectureId ?? 0) + 1}`)}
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
        onClose={() => setPanel(CLOSED_PANEL)}
        isLoading={panel.isLoading}
        term={panel.heading}
        category={panel.category}
        explanation={panel.explanation}
        error={panel.error}
      />
    </div>
  );
}
