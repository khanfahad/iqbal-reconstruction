import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { graph, layoutGraph, ROMAN, STANCE_DASH, type FilteredGraph, type GraphNode, type Point } from '@/lib/graph';

export const VIEW_W = 1200;
export const VIEW_H = 860;

const RADIUS: Record<GraphNode['type'], number> = { lecture: 21, concept: 13, interlocutor: 10 };

/** Fill and stroke per node kind, matching the reader's note categories (amber people, emerald Islamic, sky ideas). */
export const NODE_CLASS: Record<string, string> = {
  lecture: 'fill-primary stroke-primary',
  core: 'fill-sky-600 stroke-sky-700 dark:fill-sky-400 dark:stroke-sky-300',
  islamic: 'fill-emerald-600 stroke-emerald-700 dark:fill-emerald-400 dark:stroke-emerald-300',
  western: 'fill-amber-600 stroke-amber-700 dark:fill-amber-400 dark:stroke-amber-300',
};

export type Selection = { kind: 'node'; id: string } | { kind: 'edge'; id: string } | null;

interface Props {
  view: FilteredGraph;
  selection: Selection;
  onSelect: (s: Selection) => void;
}

interface Transform {
  k: number;
  x: number;
  y: number;
}

const BASE_LAYOUT = layoutGraph(graph, VIEW_W, VIEW_H);
const clampK = (k: number) => Math.min(4, Math.max(0.4, k));

export function GraphCanvas({ view, selection, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [overrides, setOverrides] = useState<Map<string, Point>>(new Map());
  // On a phone the whole map is tiny, so start zoomed in on the middle (concepts); zoom out to see it all.
  const initial = (): Transform => {
    if (typeof window === 'undefined' || window.innerWidth >= 640) return { k: 1, x: 0, y: 0 };
    const k = 1.7;
    return { k, x: VIEW_W / 2 - (VIEW_W / 2) * k, y: VIEW_H / 2 - (VIEW_H * 0.52) * k };
  };
  const [t, setT] = useState<Transform>(initial);
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ mode: 'pan' | 'node'; id?: string; startX: number; startY: number; origin: Point; moved: boolean } | null>(null);

  const pos = useCallback((id: string) => overrides.get(id) ?? BASE_LAYOUT.get(id)!, [overrides]);

  /** Converts a pointer position to graph coordinates. */
  const toGraph = useCallback(
    (clientX: number, clientY: number): Point => {
      const svg = svgRef.current!;
      const r = svg.getBoundingClientRect();
      const scale = Math.max(VIEW_W / r.width, VIEW_H / r.height);
      const ox = (r.width * scale - VIEW_W) / 2, oy = (r.height * scale - VIEW_H) / 2;
      const vx = (clientX - r.left) * scale - ox, vy = (clientY - r.top) * scale - oy;
      return { x: (vx - t.x) / t.k, y: (vy - t.y) / t.k };
    },
    [t],
  );

  const neighbours = useMemo(() => {
    const m = new Map<string, Set<string>>();
    const add = (a: string, b: string) => {
      if (!m.has(a)) m.set(a, new Set());
      m.get(a)!.add(b);
    };
    for (const e of view.edges) { add(e.source, e.target); add(e.target, e.source); }
    for (const l of view.lectureLinks) { add(l.source, l.target); add(l.target, l.source); }
    return m;
  }, [view]);

  const focusId = hover ?? (selection?.kind === 'node' ? selection.id : null);
  const lit = (id: string) => !focusId || id === focusId || !!neighbours.get(focusId)?.has(id);
  const selectedEdge = selection?.kind === 'edge' ? selection.id : null;

  // Wheel zoom around the cursor (non-passive so the page does not scroll).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const scale = Math.max(VIEW_W / r.width, VIEW_H / r.height);
      const vx = (e.clientX - r.left) * scale - (r.width * scale - VIEW_W) / 2;
      const vy = (e.clientY - r.top) * scale - (r.height * scale - VIEW_H) / 2;
      setT((prev) => {
        const k = clampK(prev.k * Math.exp(-e.deltaY * 0.0015));
        return { k, x: vx - ((vx - prev.x) * k) / prev.k, y: vy - ((vy - prev.y) * k) / prev.k };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const zoomBy = (f: number) =>
    setT((p) => {
      const k = clampK(p.k * f);
      const cx = VIEW_W / 2, cy = VIEW_H / 2;
      return { k, x: cx - ((cx - p.x) * k) / p.k, y: cy - ((cy - p.y) * k) / p.k };
    });

  const onPointerDown = (e: React.PointerEvent, id?: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { mode: id ? 'node' : 'pan', id, startX: e.clientX, startY: e.clientY, origin: id ? pos(id) : { x: t.x, y: t.y }, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    if (d.mode === 'pan') {
      const r = svgRef.current!.getBoundingClientRect();
      const scale = Math.max(VIEW_W / r.width, VIEW_H / r.height);
      setT((p) => ({ ...p, x: d.origin.x + dx * scale, y: d.origin.y + dy * scale }));
    } else if (d.id) {
      const g = toGraph(e.clientX, e.clientY);
      setOverrides((m) => new Map(m).set(d.id!, g));
    }
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    if (d.mode === 'node' && d.id) onSelect({ kind: 'node', id: d.id });
    else onSelect(null);
  };

  const reset = () => {
    setT(initial());
    setOverrides(new Map());
  };

  const visible = new Set(view.nodes.map((n) => n.id));

  return (
    <div className="relative h-full w-full" data-testid="graph-canvas">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
        role="img"
        aria-label="Concept graph of Iqbal's lectures, core concepts and interlocutors"
        onPointerDown={(e) => onPointerDown(e)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <defs>
          {(['synthesizes', 'critiques', 'reframes'] as const).map((s) => (
            <marker key={s} id={`arrow-${s}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="fill-muted-foreground" />
            </marker>
          ))}
        </defs>
        <g transform={`translate(${t.x},${t.y}) scale(${t.k})`}>
          {view.lectureLinks.map((l) => {
            const a = pos(l.source), b = pos(l.target);
            const on = lit(l.source) && lit(l.target);
            return (
              <line key={`${l.source}>${l.target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                className="stroke-border" strokeWidth={1} opacity={on ? 0.9 : 0.15} />
            );
          })}
          {view.edges.map((e) => {
            const a = pos(e.source), b = pos(e.target);
            const tr = RADIUS[graph.nodes.find((n) => n.id === e.target)!.type] + 3;
            const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
            const bx = b.x - ((b.x - a.x) * tr) / len, by = b.y - ((b.y - a.y) * tr) / len;
            const on = focusId ? e.source === focusId || e.target === focusId : true;
            const sel = selectedEdge === e.id;
            return (
              <g key={e.id} data-edge={e.id} data-stance={e.stance}>
                <line x1={a.x} y1={a.y} x2={bx} y2={by}
                  className={sel ? 'stroke-primary' : 'stroke-muted-foreground'}
                  strokeWidth={sel ? 3 : on && focusId ? 2 : 1.4}
                  strokeDasharray={STANCE_DASH[e.stance]}
                  strokeLinecap="round"
                  opacity={on ? 0.95 : 0.12}
                  markerEnd={`url(#arrow-${e.stance})`} />
                {/* wide invisible hit area so thin edges are easy to click */}
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} className="cursor-pointer"
                  onPointerDown={(ev) => ev.stopPropagation()}
                  onClick={(ev) => { ev.stopPropagation(); onSelect({ kind: 'edge', id: e.id }); }}>
                  <title>{e.stance}</title>
                </line>
              </g>
            );
          })}
          {view.nodes.map((n) => {
            const p = pos(n.id);
            const r = RADIUS[n.type];
            const on = lit(n.id);
            const sel = selection?.kind === 'node' && selection.id === n.id;
            const label = n.type === 'lecture' ? ROMAN[n.lecture ?? 0] : n.shortLabel ?? n.label;
            return (
              <g
                key={n.id}
                data-node={n.id}
                transform={`translate(${p.x},${p.y})`}
                opacity={on ? 1 : 0.18}
                className="cursor-pointer outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${n.label}${n.type === 'interlocutor' ? `, ${n.tradition} interlocutor` : ''}`}
                aria-pressed={sel}
                onPointerDown={(e) => onPointerDown(e, n.id)}
                onPointerEnter={() => setHover(n.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(n.id)}
                onBlur={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect({ kind: 'node', id: n.id }); }
                }}
              >
                <circle r={r + (sel ? 4 : 0)} className={`${NODE_CLASS[n.type === 'lecture' ? 'lecture' : n.tradition]} ${sel ? 'stroke-[3px]' : 'stroke-[1.5px]'}`} fillOpacity={n.type === 'lecture' ? 1 : 0.9} />
                {n.type === 'lecture' && (
                  <text textAnchor="middle" dy="0.35em" className="fill-primary-foreground font-serif text-[13px] font-semibold pointer-events-none">{label}</text>
                )}
                <text
                  textAnchor="middle"
                  y={r + 14}
                  className={`fill-foreground pointer-events-none ${n.type === 'concept' ? 'font-sans text-[12px] font-medium' : n.type === 'lecture' ? 'font-serif text-[11px] italic' : 'font-serif text-[12px]'}`}
                  paintOrder="stroke"
                  stroke="hsl(var(--background))"
                  strokeWidth={3}
                >
                  {n.type === 'lecture' ? `Lecture ${label}` : label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      {visible.size === 0 && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center font-serif italic text-muted-foreground" role="status">
          Nothing matches these filters.
        </p>
      )}
      <div className="absolute bottom-3 left-3 flex gap-1 rounded-md border border-border/60 bg-card/90 p-1 shadow-sm">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(1.25)} aria-label="Zoom in" title="Zoom in"><Plus className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(0.8)} aria-label="Zoom out" title="Zoom out"><Minus className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={reset} aria-label="Reset view" title="Reset zoom and layout"><RotateCcw className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
