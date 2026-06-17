import React, { useMemo } from 'react';
import { allTermsRegex } from '@/lib/terms';
import { BookOpen } from 'lucide-react';

interface AnnotatedTextProps {
  text: string;
  footnotes?: Record<string, string>;
  onTermClick: (term: string) => void;
  onFootnoteClick?: (num: string, text: string) => void;
  onInterpretClick?: () => void;
  /** If provided, renders as a sub-chunk within a larger paragraph (no bottom margin on inner chunks) */
  isChunk?: boolean;
  isLastChunk?: boolean;
}

type Token =
  | { type: 'text'; content: string }
  | { type: 'term'; content: string }
  | { type: 'footnote'; num: string; hasNote: boolean };

// Match one letter/punctuation char followed by 1-3 digits, before a space or end of string.
// This reliably catches footnote markers like "intellect.4 " or "life,2 " without
// matching Quranic refs like "(2:30)" (preceded by "(" which is not in the char class).
const FOOTNOTE_RE = /([a-zA-Z.,!?'"''\u2018\u2019;])(\d{1,3})(?=\s|$)/g;

function splitPlainWithFootnotes(
  text: string,
  footnotes: Record<string, string>
): Array<{ type: 'text'; content: string } | { type: 'footnote'; num: string; hasNote: boolean }> {
  const parts: Array<{ type: 'text'; content: string } | { type: 'footnote'; num: string; hasNote: boolean }> = [];
  const re = new RegExp(FOOTNOTE_RE.source, 'g');
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      parts.push({ type: 'text', content: text.slice(last, m.index) });
    }
    parts.push({ type: 'text', content: m[1] });
    parts.push({ type: 'footnote', num: m[2], hasNote: Object.prototype.hasOwnProperty.call(footnotes, m[2]) });
    last = m.index + m[0].length;
  }

  if (last < text.length) {
    parts.push({ type: 'text', content: text.slice(last) });
  }

  return parts;
}

export function AnnotatedText({ text, footnotes = {}, onTermClick, onFootnoteClick, onInterpretClick, isChunk, isLastChunk }: AnnotatedTextProps) {
  const tokens = useMemo((): Token[] => {
    const fragments = text.split(allTermsRegex);
    const result: Token[] = [];

    for (let i = 0; i < fragments.length; i++) {
      const frag = fragments[i];
      if (!frag) continue;

      if (i % 2 === 1) {
        result.push({ type: 'term', content: frag });
      } else {
        const subParts = splitPlainWithFootnotes(frag, footnotes);
        for (const part of subParts) {
          result.push(part);
        }
      }
    }

    return result;
  }, [text, footnotes]);

  return (
    <p className={`group font-serif text-lg leading-relaxed text-foreground/90 ${isChunk && !isLastChunk ? 'mb-1' : 'mb-6'}`}>
      {tokens.map((tok, i) => {
        if (tok.type === 'text') {
          return <span key={i}>{tok.content}</span>;
        }
        if (tok.type === 'term') {
          return (
            <span
              key={i}
              onClick={() => onTermClick(tok.content)}
              className="cursor-pointer border-b border-primary/30 text-primary hover:bg-primary/10 hover:border-primary/60 transition-colors rounded-sm px-0.5"
            >
              {tok.content}
            </span>
          );
        }
        if (tok.type === 'footnote') {
          const canClick = tok.hasNote && !!onFootnoteClick;
          return (
            <sup
              key={i}
              onClick={canClick ? () => onFootnoteClick!(tok.num, footnotes[tok.num]) : undefined}
              className={`text-[0.65em] leading-none ml-px select-none ${
                canClick
                  ? 'cursor-pointer text-primary/60 hover:text-primary transition-colors'
                  : 'text-foreground/30'
              }`}
            >
              {tok.num}
            </sup>
          );
        }
        return null;
      })}
      {onInterpretClick && (
        <button
          onClick={() => onInterpretClick()}
          title="Simplify this passage"
          aria-label="Simplify this passage"
          className="ml-2 opacity-40 group-hover:opacity-60 hover:!opacity-100 focus:opacity-100 transition-opacity text-primary cursor-pointer align-middle inline-flex items-center rounded"
        >
          <BookOpen className="h-3.5 w-3.5" />
        </button>
      )}
    </p>
  );
}
