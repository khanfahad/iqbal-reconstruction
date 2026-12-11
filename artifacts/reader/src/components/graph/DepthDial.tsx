import React from 'react';
import { DEPTH_LEVELS, type DepthLevel } from '@/lib/graph';

/** The three-level scaffolding control: Intuition → Guided Text → Scholarly Audit. */
export function DepthDial({ value, onChange, className = '' }: { value: DepthLevel; onChange: (d: DepthLevel) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Scaffolding depth" className={`inline-flex rounded-md border border-border/70 bg-card p-0.5 ${className}`} data-testid="depth-dial">
      {DEPTH_LEVELS.map((d, i) => (
        <button
          key={d.id}
          type="button"
          role="radio"
          aria-checked={value === d.id}
          title={d.hint}
          onClick={() => onChange(d.id)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              const next = DEPTH_LEVELS[(i + (e.key === 'ArrowRight' ? 1 : DEPTH_LEVELS.length - 1)) % DEPTH_LEVELS.length];
              onChange(next.id);
            }
          }}
          data-depth={d.id}
          className={`rounded px-2.5 py-1 font-sans text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary sm:px-3 ${
            value === d.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}
