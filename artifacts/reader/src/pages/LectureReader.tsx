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
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

const TOTAL_LECTURES = 7;

export function LectureReader() {
  const [, params] = useRoute('/lecture/:id');
  const [, setLocation] = useLocation();
  const lectureId = params?.id ? parseInt(params.id, 10) : 0;

  const { data: lecture, isLoading: isLoadingLecture, error: lectureError } = useGetLecture(lectureId, {
    query: {
      enabled: !!lectureId,
      queryKey: getGetLectureQueryKey(lectureId)
    }
  });

  const explainMutation = useExplainTerm();

  const [panelOpen, setPanelOpen] = useState(false);
  const [currentTerm, setCurrentTerm] = useState<string | null>(null);
  const [currentCategory, setCurrentCategory] = useState<string | null>(null);

  const handleTermClick = (term: string, context: string) => {
    setCurrentTerm(term);
    setPanelOpen(true);

    const category = getTermCategory(term);
    setCurrentCategory(category ?? null);

    explainMutation.mutate({
      data: {
        term,
        context,
        lectureId,
        category
      }
    });
  };

  const hasPrev = lectureId > 1;
  const hasNext = lectureId < TOTAL_LECTURES;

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
          Lecture {lecture.romanNumeral}
        </div>
        <div className="w-[140px]" />
      </header>

      <ScrollArea className="flex-1 w-full">
        <article className="max-w-2xl mx-auto px-6 py-12 md:py-20 lg:py-24">
          <header className="mb-16 text-center">
            <p className="text-sm font-serif font-semibold tracking-[0.2em] text-primary/70 uppercase mb-4">
              Lecture {lecture.romanNumeral}
            </p>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground leading-tight">
              {lecture.title}
            </h1>
            {lecture.pageRange && (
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
                onTermClick={handleTermClick}
              />
            ))}
          </div>

          {/* Prev / Next navigation */}
          <nav className="mt-20 flex items-center justify-between border-t border-border/40 pt-8" aria-label="Lecture navigation">
            {hasPrev ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => setLocation(`/lecture/${lectureId - 1}`)}
                data-testid="nav-prev-lecture"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Lecture {lectureId - 1}
              </Button>
            ) : (
              <div />
            )}
            {hasNext ? (
              <Button
                variant="ghost"
                className="font-serif text-muted-foreground hover:text-foreground"
                onClick={() => setLocation(`/lecture/${lectureId + 1}`)}
                data-testid="nav-next-lecture"
              >
                Lecture {lectureId + 1}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <div />
            )}
          </nav>
        </article>
      </ScrollArea>

      <ExplainPanel
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        isLoading={explainMutation.isPending}
        term={currentTerm}
        category={currentCategory ?? (explainMutation.data?.category ?? null)}
        explanation={explainMutation.data?.explanation ?? null}
        error={explainMutation.error ? 'Could not generate explanation.' : null}
      />
    </div>
  );
}
