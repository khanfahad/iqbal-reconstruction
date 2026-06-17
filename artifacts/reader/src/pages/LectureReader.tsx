import React, { useState } from 'react';
import { useRoute, Link, useLocation } from 'wouter';
import { getTermCategory } from '@/lib/terms';
import { AnnotatedText } from '@/components/AnnotatedText';
import { ExplainPanel } from '@/components/ExplainPanel';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

import lecturesData from '@/data/lectures.json';
import explanationsData from '@/data/explanations.json';
import interpretationsData from '@/data/interpretations.json';

type Lecture = {
  id: number;
  romanNumeral: string;
  title: string;
  pageRange?: string;
  synopsis: string;
  paragraphs: string[];
  footnotes: Record<string, string>;
};

const lectures = lecturesData as Lecture[];
const explanations = explanationsData as Record<string, { term: string; category: string; explanation: string }>;
const interpretations = interpretationsData as Record<string, string>;

const TOTAL_LECTURES = 7;

const CHUNK_THRESHOLD = 800;

function splitIntoChunks(text: string): string[] {
  if (text.length <= CHUNK_THRESHOLD) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [text];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current.length + sentence.length > CHUNK_THRESHOLD && current.length > 0) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [text];
}

interface PanelState {
  open: boolean;
  heading: string;
  category: string;
  explanation: string | null;
  error: string | null;
}

const CLOSED_PANEL: PanelState = {
  open: false,
  heading: '',
  category: '',
  explanation: null,
  error: null,
};

export function LectureReader() {
  const [, params] = useRoute('/lecture/:id');
  const [, setLocation] = useLocation();
  const lectureId = params?.id !== undefined ? parseInt(params.id, 10) : null;
  const isPreface = lectureId === 0;

  const lecture = lectureId !== null && !isNaN(lectureId)
    ? lectures.find((l) => l.id === lectureId) ?? null
    : null;

  const [panel, setPanel] = useState<PanelState>(CLOSED_PANEL);

  const handleTermClick = (term: string) => {
    const key = `${term.toLowerCase()}|${lectureId ?? 0}`;
    const genericKey = `${term.toLowerCase()}|generic`;
    const entry = explanations[key] ?? explanations[genericKey];
    if (entry) {
      setPanel({
        open: true,
        heading: entry.term,
        category: entry.category,
        explanation: entry.explanation,
        error: null,
      });
    } else {
      const category = getTermCategory(term) ?? 'philosophical_idea';
      setPanel({
        open: true,
        heading: term,
        category,
        explanation: null,
        error: 'No entry found for this term.',
      });
    }
  };

  const handleFootnoteClick = (num: string, footnoteText: string) => {
    setPanel({
      open: true,
      heading: `Note\u00a0${num}`,
      category: 'footnote',
      explanation: footnoteText,
      error: null,
    });
  };

  const handleInterpretClick = (paraIdx: number, chunkIdx?: number) => {
    const chunkKey = chunkIdx !== undefined ? `${lectureId ?? 0}|${paraIdx}:${chunkIdx}` : null;
    const paraKey = `${lectureId ?? 0}|${paraIdx}`;
    const text = (chunkKey && interpretations[chunkKey]) || interpretations[paraKey];
    setPanel({
      open: true,
      heading: 'Plain Reading',
      category: 'interpretation',
      explanation: text ?? 'No interpretation available for this passage.',
      error: null,
    });
  };

  const hasPrev = lectureId !== null && lectureId > 0;
  const hasNext = lectureId !== null && lectureId < TOTAL_LECTURES;
  const prevLabel = lectureId === 1 ? 'Preface' : `Lecture\u00a0${(lectureId ?? 1) - 1}`;
  const nextLabel = isPreface ? 'Lecture\u00a0I' : `Lecture\u00a0${(lectureId ?? 0) + 1}`;

  if (!lecture) {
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
            {lecture.paragraphs.map((paragraph, idx) => {
              const chunks = splitIntoChunks(paragraph);
              if (chunks.length === 1) {
                return (
                  <AnnotatedText
                    key={idx}
                    text={paragraph}
                    footnotes={footnotes}
                    onTermClick={handleTermClick}
                    onFootnoteClick={handleFootnoteClick}
                    onInterpretClick={() => handleInterpretClick(idx)}
                  />
                );
              }
              return (
                <div key={idx} className="mb-6">
                  {chunks.map((chunk, ci) => (
                    <AnnotatedText
                      key={`${idx}-${ci}`}
                      text={chunk}
                      footnotes={footnotes}
                      onTermClick={handleTermClick}
                      onFootnoteClick={handleFootnoteClick}
                      onInterpretClick={() => handleInterpretClick(idx, ci)}
                      isChunk
                      isLastChunk={ci === chunks.length - 1}
                    />
                  ))}
                </div>
              );
            })}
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
        isLoading={false}
        term={panel.heading}
        category={panel.category}
        explanation={panel.explanation}
        error={panel.error}
      />
    </div>
  );
}
