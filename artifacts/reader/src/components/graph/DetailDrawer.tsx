import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Link, useSearch } from 'wouter';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CertaintyBadge } from '@/components/graph/CertaintyBadge';
import { DepthDial } from '@/components/graph/DepthDial';
import { EvidenceList } from '@/components/graph/EvidenceList';
import { NODE_CLASS, type Selection } from '@/components/graph/GraphCanvas';
import { NoteLinks } from '@/components/graph/NoteLinks';
import { loadExplanations } from '@/lib/lecture-data';
import { edgesOf, graph, nodeById, ROMAN, STANCE_DASH, STANCE_HINTS, STANCE_LABELS, STANCE_PASSIVE, TRADITION_LABELS, type DepthLevel, type GraphEdge, type GraphNode } from '@/lib/graph';
import { wayBack } from '@/lib/way-back';

interface Props {
  selection: Selection;
  depth: DepthLevel;
  onDepthChange: (d: DepthLevel) => void;
  onSelect: (s: Selection) => void;
  onClose: () => void;
}

export function StanceSwatch({ stance }: { stance: GraphEdge['stance'] }) {
  return (
    <svg width="26" height="8" aria-hidden="true" className="inline-block shrink-0 align-middle">
      <line x1="1" y1="4" x2="25" y2="4" className="stroke-foreground/70" strokeWidth="2" strokeDasharray={STANCE_DASH[stance]} strokeLinecap="round" />
    </svg>
  );
}

function kindLabel(n: GraphNode) {
  if (n.type === 'lecture') return 'Lecture';
  if (n.type === 'concept') return 'Core Concept';
  return `${TRADITION_LABELS[n.tradition as 'islamic' | 'western']} interlocutor`;
}

function Badge({ n }: { n: GraphNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">
      <svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" className={NODE_CLASS[n.type === 'lecture' ? 'lecture' : n.tradition]} /></svg>
      {kindLabel(n)}
    </span>
  );
}

/** The reader's existing tap-to-open notes (explanations.json) for this node, shown at the depth called Deeper. */
function ReaderNotes({ keys }: { keys: string[] }) {
  const [entries, setEntries] = useState<{ key: string; term: string; text: string }[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadExplanations().then((ex) => {
      if (cancelled) return;
      const seen = new Set<string>();
      const list: { key: string; term: string; text: string }[] = [];
      for (const k of keys) {
        const entry = ex[k];
        if (!entry) continue;
        // The first paragraph says who or what it is, the second how Iqbal uses it.
        // A name with notes in several lectures is introduced only once.
        const name = k.slice(0, k.lastIndexOf('|'));
        const [, ...use] = entry.explanation.split('\n\n');
        list.push({ key: k, term: entry.term, text: seen.has(name) && use.length ? use.join('\n\n') : entry.explanation });
        seen.add(name);
      }
      setEntries(list);
    });
    return () => {
      cancelled = true;
    };
  }, [keys]);
  if (!entries.length) return null;
  return (
    <div className="space-y-3" data-testid="reader-notes">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">Reader note{entries.length > 1 ? 's' : ''}</p>
      {entries.map(({ key, term, text }) => {
        const scope = key.split('|')[1];
        return (
          <div key={key} className="rounded-md border border-border/60 bg-background/60 p-3">
            <p className="mb-1 font-sans text-xs text-muted-foreground">
              {term}
              {scope !== 'generic' && ` · as used in Lecture ${ROMAN[Number(scope)]}`}
            </p>
            <div className="prose prose-sm prose-stone max-w-none dark:prose-invert font-serif">
              <ReactMarkdown>{text}</ReactMarkdown>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** A node's own evidence, or for an interlocutor the passages behind its links, in book order. */
function nodeEvidence(n: GraphNode) {
  if (n.evidence.length) return n.evidence;
  const seen = new Set<string>();
  return edgesOf(n.id)
    .flatMap((e) => e.evidence)
    .filter((ev) => !seen.has(`${ev.lecture}:${ev.paragraph}`) && !!seen.add(`${ev.lecture}:${ev.paragraph}`))
    .sort((x, y) => x.lecture - y.lecture || x.paragraph - y.paragraph);
}

function NodeDetail({ n, depth, onSelect }: { n: GraphNode; depth: DepthLevel; onSelect: (s: Selection) => void }) {
  const search = useSearch();
  const links = edgesOf(n.id);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge n={n} />
        {n.dates && <span className="text-xs text-muted-foreground">{n.dates}</span>}
      </div>
      <p className="font-serif text-[1.02rem] leading-relaxed text-foreground/90" data-testid="drawer-depth-text">{n.depths[depth]}</p>
      <NoteLinks ids={[n.id]} />
      <div className="flex flex-wrap items-baseline gap-1.5 text-xs">
        <span className="text-muted-foreground">{n.type === 'lecture' ? 'Read:' : 'Appears in:'}</span>
        {n.lectures.map((l) => (
          <Link key={l} href={`/lecture/${l}?map=${encodeURIComponent(search)}`} className="rounded border border-border px-1.5 py-0.5 font-medium text-primary hover:bg-primary/10">
            Lecture {ROMAN[l]}
          </Link>
        ))}
      </div>
      {depth === 'scholarlyAudit' && (
        <>
          <ReaderNotes keys={n.explanationKeys} />
          <EvidenceList evidence={nodeEvidence(n)} />
        </>
      )}
      {links.length > 0 && (
        <div>
          <p className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-primary">Links</p>
          <ul className="space-y-1">
            {links.map((e) => {
              const other = nodeById.get(e.source === n.id ? e.target : e.source)!;
              return (
                <li key={e.id}>
                  <button type="button" onClick={() => onSelect({ kind: 'edge', id: e.id })}
                    className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
                    <StanceSwatch stance={e.stance} />
                    <span className="text-muted-foreground">{(e.source === n.id ? STANCE_LABELS : STANCE_PASSIVE)[e.stance]}</span>
                    <span className="font-medium text-foreground">{other.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function EdgeDetail({ e, depth, onSelect }: { e: GraphEdge; depth: DepthLevel; onSelect: (s: Selection) => void }) {
  const s = nodeById.get(e.source)!, t = nodeById.get(e.target)!;
  return (
    <div className="space-y-5">
      <p className="font-sans text-sm">
        <button type="button" className="font-medium text-primary hover:underline" onClick={() => onSelect({ kind: 'node', id: s.id })}>{s.label}</button>
        <span className="mx-2 inline-flex items-center gap-1.5 text-muted-foreground"><StanceSwatch stance={e.stance} /> {e.stance}</span>
        <button type="button" className="font-medium text-primary hover:underline" onClick={() => onSelect({ kind: 'node', id: t.id })}>{t.label}</button>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <CertaintyBadge certainty={e.certainty} />
        <span className="text-xs text-muted-foreground">{STANCE_LABELS[e.stance]}: {STANCE_HINTS[e.stance]}</span>
      </div>
      <p className="font-serif text-[1.02rem] leading-relaxed text-foreground/90" data-testid="drawer-depth-text">{e.depths[depth]}</p>
      <NoteLinks ids={[s.id, t.id]} />
      {depth === 'scholarlyAudit' ? (
        <EvidenceList evidence={e.evidence} />
      ) : (
        <p className="text-xs text-muted-foreground">
          Lecture {e.lectures.map((l) => ROMAN[l]).join(', ')} · switch to Deeper to see the passages.
        </p>
      )}
    </div>
  );
}

export function DetailDrawer({ selection, depth, onDepthChange, onSelect, onClose }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const node = selection?.kind === 'node' ? nodeById.get(selection.id) : undefined;
  const edge = selection?.kind === 'edge' ? graph.edges.find((e) => e.id === selection.id) : undefined;
  const open = !!(node || edge);
  const title = node ? node.label : edge ? 'Relationship' : '';
  const back = wayBack(useSearch());

  // Move on to the panel when it opens or changes, and back to the map when it closes.
  const shown = selection && `${selection.kind}:${selection.id}`;
  useEffect(() => {
    if (shown) titleRef.current?.focus({ preventScroll: true });
  }, [shown]);
  const onMap = node?.id ?? edge?.source;
  const close = useCallback(() => {
    onClose();
    document.querySelector<SVGGElement>(`[data-node="${onMap}"]`)?.focus({ preventScroll: true });
  }, [onClose, onMap]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="drawer"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 220 }}
          className="fixed top-0 right-0 z-50 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl"
          role="dialog"
          aria-modal="false"
          aria-labelledby="graph-drawer-title"
          data-testid="graph-drawer"
        >
          <div className="flex items-start justify-between gap-3 border-b border-border/50 p-4">
            <div className="min-w-0">
              {/* On a phone the panel covers the page's own way back. */}
              {back && (
                <Link href={back.href} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground sm:hidden">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to {back.to}
                </Link>
              )}
              <h2 id="graph-drawer-title" ref={titleRef} tabIndex={-1} className="outline-none font-serif text-lg font-semibold leading-snug text-primary">{title}</h2>
            </div>
            <Button variant="ghost" size="icon" onClick={close} className="flex-shrink-0 rounded-full" aria-label="Close details" data-testid="graph-drawer-close">
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="border-b border-border/50 px-4 py-2.5">
            <DepthDial value={depth} onChange={onDepthChange} />
          </div>
          <ScrollArea key={shown} className="flex-1 p-5">
            {node && <NodeDetail n={node} depth={depth} onSelect={onSelect} />}
            {edge && <EdgeDetail e={edge} depth={depth} onSelect={onSelect} />}
          </ScrollArea>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
