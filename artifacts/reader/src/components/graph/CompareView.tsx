import React from 'react';
import { CertaintyBadge } from '@/components/graph/CertaintyBadge';
import { StanceSwatch } from '@/components/graph/DetailDrawer';
import { EvidenceList } from '@/components/graph/EvidenceList';
import { NODE_CLASS } from '@/components/graph/GraphCanvas';
import { NoteLinks } from '@/components/graph/NoteLinks';
import { edgesOf, graph, nodeById, ROMAN, STANCE_LABELS, TRADITION_LABELS, type DepthLevel, type GraphNode } from '@/lib/graph';

const INTERLOCUTORS = graph.nodes.filter((n) => n.type === 'interlocutor');

function Card({ n, depth }: { n: GraphNode; depth: DepthLevel }) {
  const links = edgesOf(n.id);
  return (
    <article className="rounded-2xl border border-border/60 bg-card p-5" data-testid="compare-card">
      <header className="mb-3 flex items-start gap-3">
        <svg width="14" height="14" className="mt-1.5 shrink-0" aria-hidden="true"><circle cx="7" cy="7" r="6" className={NODE_CLASS[n.tradition]} /></svg>
        <div>
          <h2 className="font-serif text-xl font-semibold text-foreground">{n.label}</h2>
          <p className="text-xs text-muted-foreground">
            {TRADITION_LABELS[n.tradition as 'islamic' | 'western']} · {n.dates} · Lectures {n.lectures.map((l) => ROMAN[l]).join(', ')}
          </p>
        </div>
      </header>
      <p className="font-serif leading-relaxed text-foreground/90">{n.depths[depth]}</p>
      {links.length > 0 && (
        <ul className="mt-4 space-y-1.5 border-t border-border/50 pt-3 text-sm">
          {links.map((e) => {
            const other = nodeById.get(e.source === n.id ? e.target : e.source)!;
            return (
              <li key={e.id} className="flex items-start gap-2">
                <StanceSwatch stance={e.stance} />
                <span>
                  Iqbal’s <span className="font-medium">{other.label}</span>{' '}
                  <span className="text-muted-foreground">{STANCE_LABELS[e.stance].toLowerCase()}</span> {n.label}
                  <span className="text-muted-foreground"> (Lecture {e.lectures.map((l) => ROMAN[l]).join(', ')})</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

interface Props {
  a: string;
  b: string;
  depth: DepthLevel;
  onChange: (a: string, b: string) => void;
}

export function CompareView({ a, b, depth, onChange }: Props) {
  const na = nodeById.get(a), nb = nodeById.get(b);
  const preset = graph.comparisons.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
  const flipped = preset && preset.a !== a;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6" data-testid="compare-view">
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Iconic pairings">
        {graph.comparisons.map((c) => {
          const active = preset?.id === c.id;
          return (
            <button key={c.id} type="button" onClick={() => onChange(c.a, c.b)} aria-pressed={active}
              className={`rounded-full border px-3 py-1 font-serif text-sm transition-colors ${active ? 'border-primary bg-primary/10 text-primary dark:text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>
              {nodeById.get(c.a)!.label} vs. {nodeById.get(c.b)!.label}
            </button>
          );
        })}
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <label className="sr-only" htmlFor="cmp-a">First interlocutor</label>
        <select id="cmp-a" value={a} onChange={(e) => onChange(e.target.value, b)} className="rounded-md border border-border bg-card px-2 py-1.5 font-serif">
          {INTERLOCUTORS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
        </select>
        <span className="font-serif italic text-muted-foreground">compared with</span>
        <label className="sr-only" htmlFor="cmp-b">Second interlocutor</label>
        <select id="cmp-b" value={b} onChange={(e) => onChange(a, e.target.value)} className="rounded-md border border-border bg-card px-2 py-1.5 font-serif">
          {INTERLOCUTORS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
        </select>
      </div>

      {preset && na && nb && (
        <section className="mb-6 rounded-2xl border border-primary/20 bg-primary/[0.04] p-5" data-testid="compare-summary">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">The pairing</p>
            <CertaintyBadge certainty={preset.certainty} />
          </div>
          <p className="mb-4 font-serif leading-relaxed text-foreground/90">{preset.depths[depth]}</p>
          <dl className="space-y-3 sm:hidden" data-testid="compare-aspects-stacked">
            {preset.aspects.map((x) => (
              <div key={x.label} className="border-b border-border/50 pb-3">
                <dt className="mb-1 font-sans text-xs font-semibold text-foreground/70">{x.label}</dt>
                <dd className="font-serif text-sm"><span className="font-semibold">{na.label}:</span> {flipped ? x.b : x.a}</dd>
                <dd className="mt-1 font-serif text-sm"><span className="font-semibold">{nb.label}:</span> {flipped ? x.a : x.b}</dd>
              </div>
            ))}
          </dl>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground"><span className="sr-only">Aspect</span></th>
                  <th className="py-2 pr-3 font-serif font-semibold">{na.label}</th>
                  <th className="py-2 font-serif font-semibold">{nb.label}</th>
                </tr>
              </thead>
              <tbody>
                {preset.aspects.map((x) => (
                  <tr key={x.label} className="border-b border-border/50 align-top">
                    <th scope="row" className="py-2 pr-3 font-sans text-xs font-semibold text-foreground/70">{x.label}</th>
                    <td className="py-2 pr-3 font-serif">{flipped ? x.b : x.a}</td>
                    <td className="py-2 font-serif">{flipped ? x.a : x.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-5 max-w-md empty:hidden"><NoteLinks ids={[a, b]} /></div>
          {depth === 'scholarlyAudit' && <div className="mt-5"><EvidenceList evidence={preset.evidence} /></div>}
        </section>
      )}
      {!preset && a !== b && (
        <p className="mb-6 font-serif text-sm italic text-muted-foreground">
          This pairing is not one of the four curated comparisons, so it shows each thinker side by side without a joint summary.
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {na && <Card n={na} depth={depth} />}
        {nb && a !== b && <Card n={nb} depth={depth} />}
      </div>
    </div>
  );
}
