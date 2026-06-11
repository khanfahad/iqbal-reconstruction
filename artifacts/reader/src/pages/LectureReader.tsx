import React, { useState } from 'react';
import { useRoute, Link } from 'wouter';
import { 
  useGetLecture, 
  getGetLectureQueryKey, 
  useExplainTerm 
} from '@workspace/api-client-react';
import { getTermCategory } from '@/lib/terms';
import { AnnotatedText } from '@/components/AnnotatedText';
import { ExplainPanel } from '@/components/ExplainPanel';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

export function LectureReader() {
  const [, params] = useRoute('/lecture/:id');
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

  const handleTermClick = (term: string, context: string) => {
    setCurrentTerm(term);
    setPanelOpen(true);
    
    const category = getTermCategory(term);

    explainMutation.mutate({
      data: {
        term,
        context,
        lectureId,
        category
      }
    });
  };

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
          <Button variant="ghost" size="sm" className="font-serif text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Table of Contents
          </Button>
        </Link>
        <div className="font-serif text-sm font-medium text-primary hidden md:block">
          Lecture {lecture.romanNumeral}
        </div>
        <div className="w-[100px]"></div> {/* Spacer for center alignment */}
      </header>

      <ScrollArea className="flex-1 w-full">
        <article className="max-w-2xl mx-auto px-6 py-12 md:py-20 lg:py-24">
          <header className="mb-16 text-center">
            <h1 className="text-sm font-serif font-semibold tracking-[0.2em] text-primary/70 uppercase mb-4">
              Lecture {lecture.romanNumeral}
            </h1>
            <h2 className="text-3xl md:text-5xl font-serif font-bold text-foreground leading-tight">
              {lecture.title}
            </h2>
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
        </article>
      </ScrollArea>

      <ExplainPanel 
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        isLoading={explainMutation.isPending}
        term={currentTerm}
        explanation={explainMutation.data?.explanation || null}
        error={explainMutation.error ? 'Could not generate explanation.' : null}
      />
    </div>
  );
}
