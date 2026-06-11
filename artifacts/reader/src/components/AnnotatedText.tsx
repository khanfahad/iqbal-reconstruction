import React, { useMemo } from 'react';
import { allTermsRegex } from '@/lib/terms';

interface AnnotatedTextProps {
  text: string;
  onTermClick: (term: string, context: string) => void;
}

export function AnnotatedText({ text, onTermClick }: AnnotatedTextProps) {
  const parts = useMemo(() => {
    // split the text by the regex, capturing the matches
    // since regex has a capturing group, split will include the matched terms in the array
    const fragments = text.split(allTermsRegex);
    return fragments;
  }, [text]);

  return (
    <p className="mb-6 font-serif text-lg leading-relaxed text-foreground/90">
      {parts.map((part, i) => {
        // Even indices are regular text, odd indices are matches
        if (i % 2 === 0) {
          return <span key={i}>{part}</span>;
        } else {
          return (
            <span
              key={i}
              onClick={() => onTermClick(part, text)}
              className="cursor-pointer border-b border-primary/30 text-primary hover:bg-primary/10 hover:border-primary/60 transition-colors rounded-sm px-0.5"
            >
              {part}
            </span>
          );
        }
      })}
    </p>
  );
}
