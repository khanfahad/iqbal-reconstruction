import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import ReactMarkdown from 'react-markdown';

const CATEGORY_LABELS: Record<string, string> = {
  person: "Person",
  islamic_concept: "Islamic Concept",
  philosophical_idea: "Philosophical Idea",
  historical_event: "Historical Event",
  footnote: "Source Note",
  interpretation: "Plain Reading",
};

const CATEGORY_COLORS: Record<string, string> = {
  person: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700",
  islamic_concept: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700",
  philosophical_idea: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-700",
  historical_event: "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700",
  footnote: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-600",
  interpretation: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-700",
};

const LOADING_MESSAGES: Record<string, string> = {
  interpretation: "Simplifying the passage\u2026",
};

interface ExplainPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  term: string | null;
  category: string | null;
  explanation: string | null;
  error?: string | null;
}

export function ExplainPanel({ isOpen, onClose, isLoading, term, category, explanation, error }: ExplainPanelProps) {
  const loadingMessage = (category && LOADING_MESSAGES[category]) ?? "Consulting the scholarship\u2026";
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => panelRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/50 backdrop-blur-sm z-40 lg:hidden"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col outline-none"
            data-testid="explain-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="false"
            aria-labelledby="explain-panel-title"
            tabIndex={-1}
          >
            <div className="flex items-start justify-between p-4 border-b border-border/50 gap-3">
              <div className="flex flex-col gap-1.5 min-w-0">
                <h3 id="explain-panel-title" className="font-serif font-semibold text-lg text-primary leading-snug" data-testid="explain-panel-term">
                  {term ?? 'Annotation'}
                </h3>
                {category && CATEGORY_LABELS[category] && (
                  <span
                    data-testid="explain-panel-category"
                    className={`inline-block self-start text-xs font-medium px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[category] ?? 'bg-muted text-muted-foreground border-border'}`}
                  >
                    {CATEGORY_LABELS[category]}
                  </span>
                )}
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full flex-shrink-0" data-testid="explain-panel-close">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </Button>
            </div>

            <ScrollArea key={`${term}|${category}`} className="flex-1 p-6">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground space-y-4">
                  <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
                  <p className="font-serif italic">{loadingMessage}</p>
                </div>
              ) : error ? (
                <div className="text-destructive font-serif">{error}</div>
              ) : explanation ? (
                <div className="prose prose-stone prose-serif max-w-none dark:prose-invert">
                  <ReactMarkdown>{explanation}</ReactMarkdown>
                </div>
              ) : null}
            </ScrollArea>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
