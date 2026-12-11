import React from 'react';

export function CertaintyBadge({ certainty }: { certainty: 'explicit' | 'interpretive' }) {
  return certainty === 'explicit' ? (
    <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Stated by Iqbal</span>
  ) : (
    <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-300" title="A study link that Iqbal does not make in one place; verify before citing">Interpretive — verify</span>
  );
}
