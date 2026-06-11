import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import ReactMarkdown from 'react-markdown';

interface ExplainPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  term: string | null;
  explanation: string | null;
  error?: string | null;
}

export function ExplainPanel({ isOpen, onClose, isLoading, term, explanation, error }: ExplainPanelProps) {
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
            className="fixed top-0 right-0 h-full w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col"
          >
            <div className="flex items-center justify-between p-4 border-b border-border/50">
              <h3 className="font-serif font-semibold text-lg text-primary">
                {term ? term : 'Annotation'}
              </h3>
              <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </Button>
            </div>
            
            <ScrollArea className="flex-1 p-6">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground space-y-4">
                  <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
                  <p className="font-serif italic">Consulting the scholarship...</p>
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
