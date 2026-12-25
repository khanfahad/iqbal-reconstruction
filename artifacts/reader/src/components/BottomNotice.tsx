import React from 'react';
import { X } from 'lucide-react';

export interface Notice {
  /** Said before the action, when the action needs explaining. */
  text?: string;
  action: string;
  run: () => void;
  /** How many screens the reader can scroll before the offer lapses. */
  lasts: number;
}

/** A way on, or back, offered at the foot of the reading area until the reader takes or dismisses it. */
export function BottomNotice({ notice, onDismiss }: { notice: Notice | null; onDismiss: () => void }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4 font-sans">
      {notice && (
        <div
          className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-2xl border border-border bg-card py-1.5 pl-4 pr-1.5 text-sm shadow-lg"
          data-testid="bottom-notice"
        >
          <p className="py-1 leading-snug text-foreground/80">
            {notice.text && `${notice.text} `}
            <button
              type="button"
              onClick={notice.run}
              className="cursor-pointer rounded-sm font-semibold text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {notice.action}
            </button>
          </p>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            className="flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
